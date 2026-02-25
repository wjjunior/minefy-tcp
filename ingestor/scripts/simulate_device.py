#!/usr/bin/env python3
"""Simulate a GalileoSky device sending telemetry packets to the TCP server.

Usage:
    python scripts/simulate_device.py                      # 5 packets, 1 per second
    python scripts/simulate_device.py --count 20           # 20 packets
    python scripts/simulate_device.py --interval 0.5       # faster
    python scripts/simulate_device.py --host 192.168.1.10  # remote server
    python scripts/simulate_device.py --imei 867959035419043
"""
import argparse
import random
import socket
import struct
import time
from datetime import datetime, timezone

def calculate_crc(data: bytes) -> int:
    """CRC-16 Modbus (no external dependencies)."""
    crc = 0xFFFF
    for byte in data:
        crc ^= byte
        for _ in range(8):
            if crc & 0x0001:
                crc = (crc >> 1) ^ 0xA001
            else:
                crc >>= 1
    return crc & 0xFFFF


def build_main_packet(payload: bytes) -> bytes:
    """Build a valid GalileoSky Main Packet: [0x01][len_le16][payload][crc_le16]."""
    header = b"\x01"
    length = len(payload).to_bytes(2, "little")
    packet_without_crc = header + length + payload
    crc = calculate_crc(packet_without_crc).to_bytes(2, "little")
    return packet_without_crc + crc


def build_telemetry_payload(
    imei: str,
    lat: float,
    lon: float,
    speed_kmh: float,
    direction_deg: float,
    elevation_m: int,
    satellites: int,
    fuel_level_pct: float,
    coolant_temp_c: int,
    engine_rpm: int,
    timestamp: int | None = None,
) -> bytes:
    """Build a TLV payload with common GalileoSky tags."""
    payload = bytearray()

    # Tag 0x01 - Hardware version
    payload += b"\x01" + bytes([0x3A])

    # Tag 0x02 - Firmware version
    payload += b"\x02" + bytes([0x19])

    # Tag 0x03 - IMEI (15 bytes ASCII)
    payload += b"\x03" + imei.encode("ascii").ljust(15, b"\x00")

    # Tag 0x04 - Device identifier
    payload += b"\x04" + struct.pack("<H", 1001)

    # Tag 0x20 - DateTime (unix epoch)
    ts = timestamp or int(datetime.now(timezone.utc).timestamp())
    payload += b"\x20" + struct.pack("<I", ts)

    # Tag 0x30 - Coordinates (9 bytes)
    sat_byte = (0 << 4) | (satellites & 0x0F)  # correctness=0 means valid
    lat_raw = struct.pack("<i", int(lat * 1_000_000))
    lon_raw = struct.pack("<i", int(lon * 1_000_000))
    payload += b"\x30" + bytes([sat_byte]) + lat_raw + lon_raw

    # Tag 0x33 - Speed and direction
    speed_raw = int(speed_kmh * 10)
    dir_raw = int(direction_deg * 10)
    payload += b"\x33" + struct.pack("<HH", speed_raw, dir_raw)

    # Tag 0x34 - Elevation
    payload += b"\x34" + struct.pack("<H", elevation_m)

    # Tag 0x35 - HDOP
    payload += b"\x35" + bytes([int(1.2 * 10)])

    # Tag 0xC1 - CAN_A1: fuel level, coolant temp, engine RPM (Big Endian)
    fuel_byte = int(fuel_level_pct * 250 / 100)
    coolant_byte = coolant_temp_c + 40
    rpm_raw = engine_rpm * 4
    payload += b"\xC1" + bytes([
        fuel_byte,
        coolant_byte,
        (rpm_raw >> 8) & 0xFF,
        rpm_raw & 0xFF,
    ])

    # Tag 0xE1 - EcoDrive (accel, brake, cornering as byte/100 = g)
    accel = random.randint(0, 30)
    brake = random.randint(0, 25)
    corner = random.randint(0, 20)
    payload += b"\xE1" + bytes([accel, brake, corner, 0x00])

    return bytes(payload)


def simulate_movement(step: int, base_lat: float, base_lon: float):
    """Simulate a vehicle moving with slight variations each step."""
    lat = base_lat + step * random.uniform(0.0001, 0.0005)
    lon = base_lon + step * random.uniform(0.0001, 0.0005)
    speed = random.uniform(20, 80)
    direction = random.uniform(0, 360)
    elevation = random.randint(700, 900)
    satellites = random.randint(6, 12)
    fuel = max(10, 85 - step * random.uniform(0.1, 0.5))
    coolant = random.randint(80, 100)
    rpm = random.randint(800, 3500)
    return lat, lon, speed, direction, elevation, satellites, fuel, coolant, rpm


def main():
    parser = argparse.ArgumentParser(description="Simulate a GalileoSky device")
    parser.add_argument("--host", default="localhost", help="Server host (default: localhost)")
    parser.add_argument("--port", type=int, default=9281, help="Server port (default: 9281)")
    parser.add_argument("--imei", default="867959035419043", help="Device IMEI (15 digits)")
    parser.add_argument("--count", type=int, default=5, help="Number of packets to send")
    parser.add_argument("--interval", type=float, default=1.0, help="Seconds between packets")
    parser.add_argument("--lat", type=float, default=-23.55052, help="Starting latitude")
    parser.add_argument("--lon", type=float, default=-46.63331, help="Starting longitude")
    args = parser.parse_args()

    print(f"Connecting to {args.host}:{args.port}...")
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.settimeout(10)

    try:
        sock.connect((args.host, args.port))
        print(f"Connected! Simulating IMEI {args.imei}\n")

        for i in range(args.count):
            lat, lon, speed, direction, elev, sats, fuel, coolant, rpm = simulate_movement(
                i, args.lat, args.lon
            )

            payload = build_telemetry_payload(
                imei=args.imei,
                lat=lat,
                lon=lon,
                speed_kmh=speed,
                direction_deg=direction,
                elevation_m=elev,
                satellites=sats,
                fuel_level_pct=fuel,
                coolant_temp_c=coolant,
                engine_rpm=rpm,
            )
            packet = build_main_packet(payload)

            sock.sendall(packet)
            print(
                f"[{i + 1}/{args.count}] Sent {len(packet)} bytes | "
                f"lat={lat:.5f} lon={lon:.5f} speed={speed:.1f}km/h "
                f"fuel={fuel:.1f}% rpm={rpm}"
            )

            # Wait for ACK (3 bytes: 0x02 + CRC_lo + CRC_hi)
            try:
                ack = sock.recv(3)
                if ack and ack[0] == 0x02:
                    ack_crc = int.from_bytes(ack[1:3], "little")
                    print(f"         ACK received (CRC=0x{ack_crc:04X})")
                else:
                    print(f"         Unexpected response: {ack.hex()}")
            except socket.timeout:
                print("         No ACK (timeout)")

            if i < args.count - 1:
                time.sleep(args.interval)

        print(f"\nDone. Sent {args.count} packets.")

    except ConnectionRefusedError:
        print(f"Error: Connection refused. Is the server running on {args.host}:{args.port}?")
    except Exception as e:
        print(f"Error: {e}")
    finally:
        sock.close()


if __name__ == "__main__":
    main()
