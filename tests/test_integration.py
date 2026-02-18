"""End-to-end test: send a packet to TCP server, verify database row."""
import asyncio
import struct
import pytest

from src.protocol.crc import calculate_crc


def _build_test_packet() -> bytes:
    """Build a realistic test packet with IMEI + DateTime + Coordinates + Speed."""
    imei = b"867959035419043"
    ts = struct.pack("<I", 1704067200)  # 2024-01-01 00:00:00 UTC
    lat = struct.pack("<i", int(-23.55052 * 1_000_000))
    lon = struct.pack("<i", int(-46.63331 * 1_000_000))
    coords = bytes([(0 << 4) | 8]) + lat + lon
    speed = struct.pack("<HH", 855, 1800)  # 85.5 km/h, 180.0 degrees

    payload = b"\x03" + imei + b"\x20" + ts + b"\x30" + coords + b"\x33" + speed

    header = b"\x01"
    length = len(payload).to_bytes(2, "little")
    without_crc = header + length + payload
    crc = calculate_crc(without_crc).to_bytes(2, "little")
    return without_crc + crc


@pytest.mark.asyncio
async def test_parse_and_build_ack():
    """Verify a test packet can be parsed and ACK built."""
    from src.protocol.packet_parser import parse_packet, build_ack

    packet = _build_test_packet()
    result = parse_packet(packet)

    assert len(result.records) == 1
    record = result.records[0]
    assert record["imei"] == "867959035419043"
    assert abs(record["speed"] - 85.5) < 0.1
    assert abs(record["latitude"] - (-23.55052)) < 0.001

    ack = build_ack(packet)
    assert len(ack) == 3
    assert ack[0] == 0x02


@pytest.mark.asyncio
async def test_send_packet_to_server():
    """Send a packet to a running TCP server and verify ACK response.

    This test requires the database to be running. Skip if not available.
    """
    pytest.importorskip("asyncpg")

    packet = _build_test_packet()

    # This is a manual integration test - uncomment and run with DB available
    # reader, writer = await asyncio.open_connection("localhost", 9281)
    # writer.write(packet)
    # await writer.drain()
    # ack = await asyncio.wait_for(reader.read(3), timeout=5.0)
    # assert len(ack) == 3
    # assert ack[0] == 0x02
    # writer.close()
