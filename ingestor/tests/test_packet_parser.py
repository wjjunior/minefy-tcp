import struct

from src.protocol.crc import calculate_crc
from src.protocol.packet_parser import parse_packet, PacketType


def _build_main_packet(payload: bytes) -> bytes:
    """Helper: build a valid main packet with header, length, payload, CRC."""
    header = b"\x01"
    length = len(payload).to_bytes(2, "little")
    packet_without_crc = header + length + payload
    crc = calculate_crc(packet_without_crc).to_bytes(2, "little")
    return packet_without_crc + crc


def test_parse_minimal_packet_with_imei():
    """Parse a packet containing just an IMEI tag."""
    # Tag 0x03 (IMEI), length=15, value='867959035419043'
    imei = b"867959035419043"
    payload = b"\x03" + imei
    packet = _build_main_packet(payload)

    result = parse_packet(packet)
    assert result.packet_type == PacketType.MAIN
    assert len(result.records) == 1
    assert result.records[0]["imei"] == "867959035419043"


def test_parse_packet_with_datetime_and_coordinates():
    """Parse a packet with IMEI + DateTime + Coordinates."""
    imei = b"867959035419043"
    ts = struct.pack("<I", 1704067200)
    lat = struct.pack("<i", int(-23.55052 * 1_000_000))
    lon = struct.pack("<i", int(-46.63331 * 1_000_000))
    coords = bytes([(0 << 4) | 8]) + lat + lon

    payload = b"\x03" + imei + b"\x20" + ts + b"\x30" + coords
    packet = _build_main_packet(payload)

    result = parse_packet(packet)
    assert len(result.records) == 1
    record = result.records[0]
    assert record["imei"] == "867959035419043"
    assert record["dateTime"].year == 2024
    assert abs(record["latitude"] - (-23.55052)) < 0.00001


def test_parse_packet_invalid_crc_raises():
    """Packet with bad CRC should raise ValueError."""
    packet = bytes.fromhex("010600030000FFFF")
    import pytest
    with pytest.raises(ValueError, match="CRC"):
        parse_packet(packet)


def test_parse_unknown_header_raises():
    """Unknown header byte should raise ValueError."""
    import pytest
    bad_packet = b"\x99\x04\x00\x03\x00\x00"
    with pytest.raises(ValueError, match="header"):
        parse_packet(bad_packet)


def test_parse_multi_record_two_imeis():
    """Payload with two IMEI tags should produce two records."""
    imei1 = b"867959035419043"
    imei2 = b"867959035419044"
    ts = struct.pack("<I", 1704067200)
    payload = b"\x03" + imei1 + b"\x20" + ts + b"\x03" + imei2 + b"\x20" + ts
    packet = _build_main_packet(payload)
    result = parse_packet(packet)
    assert len(result.records) == 2
    assert result.records[0]["imei"] == "867959035419043"
    assert result.records[1]["imei"] == "867959035419044"


def test_unsent_data_bit_set():
    """When bit 15 of length field is set, has_unsent_data should be True."""
    imei = b"867959035419043"
    payload = b"\x03" + imei
    header = b"\x01"
    length_with_unsent = (len(payload) | 0x8000).to_bytes(2, "little")
    packet_without_crc = header + length_with_unsent + payload
    crc = calculate_crc(packet_without_crc).to_bytes(2, "little")
    packet = packet_without_crc + crc

    result = parse_packet(packet)
    assert result.has_unsent_data is True
    assert len(result.records) == 1


def test_unsent_data_bit_not_set():
    """Normal packet should have has_unsent_data=False."""
    payload = b"\x03" + b"867959035419043"
    packet = _build_main_packet(payload)
    result = parse_packet(packet)
    assert result.has_unsent_data is False


# ---------------------------------------------------------------------------
# Compressed packet (0x08) bitmask catalog tests
# ---------------------------------------------------------------------------

def _build_compressed_packet(payload: bytes) -> bytes:
    """Helper: build a valid compressed packet with header 0x08, length, payload, CRC."""
    header = b"\x08"
    length = len(payload).to_bytes(2, "little")
    packet_without_crc = header + length + payload
    crc = calculate_crc(packet_without_crc).to_bytes(2, "little")
    return packet_without_crc + crc


def _valid_mds() -> bytes:
    """Build a 10-byte MDS with non-zero timestamp and valid coordinates.

    timestamp_raw = 7000000 (~81 days), lat ~ -20.18, lon ~ -43.87
    """
    # Encode bit fields: 1 reserved + 25 timestamp + 1 validity + 22 lon + 21 lat + 1 alarm + 9 user
    ts = 7000000
    gps_valid = 0  # 0 = valid
    lon_raw = int(((-43.87 + 180) / 360) * 4194304)
    lat_raw = int(((-20.18 + 90) / 180) * 2097152)
    alarm = 0

    bits = "0"  # reserved
    bits += format(ts, "025b")
    bits += str(gps_valid)
    bits += format(lon_raw, "022b")
    bits += format(lat_raw, "021b")
    bits += str(alarm)
    bits += "0" * 9  # user tag 0

    mds = bytes(int(bits[j:j+8], 2) for j in range(0, 80, 8))
    return mds


def test_parse_compressed_bitmask_catalog():
    """Compressed packet with bitmask catalog (0xFF header) should parse correctly."""
    # Build a minimal compressed packet with bitmask catalog
    # MDS: 10 bytes of zeros (will parse as epoch start, invalid GPS)
    mds = _valid_mds()

    # Bitmask catalog: 0xFF header + 32 bytes
    # Set only tag 0x03 (IMEI) = byte 0, bit 3 = 0x08
    bitmask = bytearray(32)
    bitmask[0] = 0x08  # tag 0x03 (IMEI)
    catalog = b'\xff' + bytes(bitmask)

    # Tag data: IMEI = 15 bytes ASCII
    imei_data = b"867959035419043"

    payload = mds + catalog + imei_data

    packet = _build_compressed_packet(payload)

    result = parse_packet(packet)
    assert result.packet_type == PacketType.COMPRESSED
    assert len(result.records) >= 1
    assert result.records[0].get("imei") == "867959035419043"


def test_parse_compressed_bitmask_catalog_multiple_tags():
    """Bitmask catalog with multiple tags should parse all tag values."""
    mds = _valid_mds()

    # Bitmask: enable tag 0x03 (IMEI, 15 bytes) and tag 0x42 (power voltage, 2 bytes)
    # Tag 0x03 = byte 0, bit 3 = 0x08
    # Tag 0x42 = byte 8, bit 2 = 0x04
    bitmask = bytearray(32)
    bitmask[0] = 0x08   # tag 0x03
    bitmask[8] = 0x04   # tag 0x42
    catalog = b'\xff' + bytes(bitmask)

    # Tag data in order: IMEI (15 bytes) + power voltage (2 bytes LE)
    imei_data = b"867959035419043"
    voltage_data = struct.pack("<H", 12400)  # 12.4V in mV

    payload = mds + catalog + imei_data + voltage_data

    packet = _build_compressed_packet(payload)

    result = parse_packet(packet)
    assert result.packet_type == PacketType.COMPRESSED
    assert len(result.records) >= 1
    assert result.records[0].get("imei") == "867959035419043"


def test_parse_compressed_tag_list_catalog_still_works():
    """Tag list format catalog (non-0xFF first byte) should still parse correctly."""
    mds = _valid_mds()

    # Tag list: 0x81 = high bit set + count 1, then tag ID 0x03 (IMEI)
    catalog = bytes([0x81, 0x03])

    imei_data = b"867959035419043"

    payload = mds + catalog + imei_data

    packet = _build_compressed_packet(payload)

    result = parse_packet(packet)
    assert result.packet_type == PacketType.COMPRESSED
    assert len(result.records) >= 1
    assert result.records[0].get("imei") == "867959035419043"


def test_parse_compressed_bitmask_truncated():
    """Bitmask catalog with insufficient bytes should return no records."""
    mds = _valid_mds()

    # 0xFF header but only 10 bitmask bytes (need 32)
    catalog = b'\xff' + bytes(10)

    payload = mds + catalog

    packet = _build_compressed_packet(payload)

    result = parse_packet(packet)
    assert result.packet_type == PacketType.COMPRESSED
    # Parsing should fail gracefully (catalog invalid -> break -> 0 records)
    assert len(result.records) == 0
