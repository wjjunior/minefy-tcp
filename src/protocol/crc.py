import crcmod

_crc16_modbus = crcmod.predefined.mkCrcFun("modbus")


def calculate_crc(data: bytes) -> int:
    """Calculate CRC-16 Modbus checksum."""
    return _crc16_modbus(data)


def validate_packet_crc(packet: bytes) -> bool:
    """Validate that the last 2 bytes of packet match CRC-16 Modbus of the rest."""
    if len(packet) < 3:
        return False
    payload = packet[:-2]
    expected_crc = int.from_bytes(packet[-2:], "little")
    return calculate_crc(payload) == expected_crc
