import struct
from src.protocol.crc import calculate_crc
from src.server.connection import ConnectionHandler


def _build_main_packet(payload: bytes) -> bytes:
    header = b"\x01"
    length = len(payload).to_bytes(2, "little")
    without_crc = header + length + payload
    crc = calculate_crc(without_crc).to_bytes(2, "little")
    return without_crc + crc


def test_buffer_accumulation():
    """Data should accumulate in the buffer."""
    handler = ConnectionHandler("192.168.1.1:5000")
    handler.feed_data(b"\x01\x06")
    handler.feed_data(b"\x00\x03")
    assert len(handler._buffer) == 4


def test_extract_complete_packet():
    """Complete packet should be extractable from buffer."""
    imei = b"867959035419043"
    payload = b"\x03" + imei
    packet = _build_main_packet(payload)

    handler = ConnectionHandler("192.168.1.1:5000")
    handler.feed_data(packet)
    packets = handler.extract_packets()
    assert len(packets) == 1
    assert packets[0] == packet


def test_extract_no_complete_packet():
    """Incomplete data should return no packets."""
    handler = ConnectionHandler("192.168.1.1:5000")
    handler.feed_data(b"\x01\x20\x00")  # header + length says 32 bytes, but only 3 received
    packets = handler.extract_packets()
    assert len(packets) == 0
    assert len(handler._buffer) == 3  # Data preserved


def test_unknown_header_dropped():
    """Unknown header byte should be dropped and parsing should continue."""
    handler = ConnectionHandler("192.168.1.1:5000")
    imei = b"867959035419043"
    good_packet = _build_main_packet(b"\x03" + imei)
    # Prepend a garbage byte
    handler.feed_data(b"\xFF" + good_packet)
    packets = handler.extract_packets()
    assert len(packets) == 1
    assert packets[0] == good_packet


def test_oversized_packet_dropped():
    """Packet claiming more than MAX_PACKET_SIZE should be dropped."""
    handler = ConnectionHandler("192.168.1.1:5000")
    # header=0x01, length=0x7FFF (32767 payload) → total > MAX_PACKET_SIZE
    handler.feed_data(b"\x01\xFF\x7F" + b"\x00" * 100)
    packets = handler.extract_packets()
    assert len(packets) == 0


def test_crc_failure_counter():
    """CRC failures should increment the crc_failures counter."""
    handler = ConnectionHandler("192.168.1.1:5000")
    # Build a packet with bad CRC: header + length(1) + 1 byte payload + bad crc
    bad_packet = b"\x01\x01\x00\xAA\x00\x00"
    handler.feed_data(bad_packet)
    packets = handler.extract_packets()
    assert len(packets) == 0
    assert handler.crc_failures == 1


def test_packets_received_counter():
    """packets_received should increment for each valid packet."""
    handler = ConnectionHandler("192.168.1.1:5000")
    p1 = _build_main_packet(b"\x03" + b"867959035419043")
    p2 = _build_main_packet(b"\x03" + b"867959035419044")
    handler.feed_data(p1 + p2)
    handler.extract_packets()
    assert handler.packets_received == 2


def test_extract_fragmented_packets():
    """Two packets arriving in fragments should both be extracted."""
    imei1 = b"867959035419043"
    imei2 = b"867959035419044"
    p1 = _build_main_packet(b"\x03" + imei1)
    p2 = _build_main_packet(b"\x03" + imei2)
    combined = p1 + p2

    handler = ConnectionHandler("192.168.1.1:5000")
    # Feed in two fragments
    handler.feed_data(combined[:10])
    handler.feed_data(combined[10:])
    packets = handler.extract_packets()
    assert len(packets) == 2
