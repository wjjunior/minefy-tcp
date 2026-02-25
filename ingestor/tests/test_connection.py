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
