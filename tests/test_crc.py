from src.protocol.crc import calculate_crc, validate_packet_crc


def test_crc16_modbus_known_value():
    """CRC-16 Modbus of empty data should be 0xFFFF."""
    assert calculate_crc(b"") == 0xFFFF


def test_crc16_modbus_known_string():
    """CRC-16 Modbus of '123456789' should be 0x4B37."""
    assert calculate_crc(b"123456789") == 0x4B37


def test_validate_packet_crc_from_hex():
    """Validate CRC from a hex packet string (without the CRC bytes).
    The CRC is appended as 2 bytes LE at the end of the packet.
    """
    # A minimal packet: header(01) + length(0600) + some payload
    # We compute the CRC of the packet-without-CRC, then check it matches
    packet_without_crc = bytes.fromhex("01060003")
    crc = calculate_crc(packet_without_crc)
    # Build full packet: packet_without_crc + crc_le
    crc_le = crc.to_bytes(2, "little")
    full_packet = packet_without_crc + crc_le
    assert validate_packet_crc(full_packet) is True


def test_validate_packet_crc_bad():
    """Invalid CRC should return False."""
    bad_packet = bytes.fromhex("010600030000")
    assert validate_packet_crc(bad_packet) is False
