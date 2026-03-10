#!/usr/bin/env python3
"""Decode raw_packet bytes from the telemetry table.

Usage:
    cd ingestor && .venv/bin/python scripts/decode_raw_packets.py

Connects to the DB, fetches distinct raw_packet sizes, picks one sample
of each size, and decodes the tags inside.
"""
import struct
import sys
import os

# Add parent dir to path so we can import src.*
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import psycopg2
from src.protocol.tags import STANDARD_TAGS, get_tag
from src.protocol.tag_parsers import dispatch_tag


def decode_payload(payload: bytes) -> list[dict]:
    """Decode TLV tags from a payload, returning info about each tag found."""
    tags = []
    i = 0

    while i < len(payload):
        tag_id = payload[i]
        tag_meta = get_tag(tag_id)

        if tag_meta is None:
            tags.append({
                "offset": i,
                "tag_id": f"0x{tag_id:02X}",
                "status": "UNKNOWN — parse stopped here",
                "remaining_hex": payload[i:].hex(),
            })
            break

        i += 1

        # Extended tags indicator
        if tag_id == 0xFE:
            ext_len_bytes = tag_meta["length"]
            if i + ext_len_bytes > len(payload):
                tags.append({"offset": i - 1, "tag_id": "0xFE", "status": "truncated"})
                break
            ext_section_length = struct.unpack_from("<H", payload, i)[0]
            i += ext_len_bytes
            ext_data = payload[i:i + ext_section_length]
            tags.append({
                "offset": i - 1 - ext_len_bytes,
                "tag_id": "0xFE",
                "description": "Extended tags section",
                "section_length": ext_section_length,
                "hex": ext_data.hex(),
            })
            i += ext_section_length
            break

        tag_length = tag_meta["length"]

        if i + tag_length > len(payload):
            tags.append({
                "offset": i - 1,
                "tag_id": f"0x{tag_id:02X}",
                "description": tag_meta["description"],
                "status": f"truncated — needs {tag_length}b, only {len(payload) - i} remain",
            })
            break

        tag_data = payload[i:i + tag_length]
        i += tag_length

        # Parse the tag value
        parser_name = tag_meta.get("parser")
        parsed = {}
        if parser_name:
            parsed = dispatch_tag(parser_name, tag_data, tag_meta)

        tags.append({
            "offset": i - tag_length - 1,
            "tag_id": f"0x{tag_id:02X}",
            "description": tag_meta["description"],
            "length": tag_length,
            "hex": tag_data.hex(),
            "parsed": parsed,
        })

    return tags


def decode_packet(raw: bytes) -> dict:
    """Decode a full GalileoSky packet (header + length + payload + CRC)."""
    if len(raw) < 5:
        return {"error": f"Too short: {len(raw)} bytes", "hex": raw.hex()}

    header = raw[0]
    length_raw = struct.unpack_from("<H", raw, 1)[0]
    has_unsent = (length_raw & 0x8000) != 0
    payload_length = length_raw & 0x7FFF
    crc = raw[-2:].hex()

    payload = raw[3:-2]

    return {
        "total_bytes": len(raw),
        "header": f"0x{header:02X}",
        "payload_length": payload_length,
        "actual_payload": len(payload),
        "has_unsent_flag": has_unsent,
        "crc": crc,
        "payload_hex": payload.hex(),
        "tags": decode_payload(payload),
    }


def main():
    db_host = os.getenv("DB_HOST", "localhost")
    db_port = int(os.getenv("DB_PORT", "5433"))
    db_name = os.getenv("DB_NAME", "minefy_tcp")
    db_user = os.getenv("DB_USER", "minefy")
    db_password = os.getenv("DB_PASSWORD", "minefy_secret")

    conn = psycopg2.connect(
        host=db_host, port=db_port, dbname=db_name,
        user=db_user, password=db_password,
    )

    cur = conn.cursor()

    # Get one sample of each distinct packet size
    cur.execute("""
        SELECT DISTINCT ON (octet_length(raw_packet))
            id, device_id, recorded_at, octet_length(raw_packet) as pkt_size, raw_packet
        FROM telemetry
        WHERE raw_packet IS NOT NULL
        ORDER BY octet_length(raw_packet), id
    """)

    rows = cur.fetchall()

    if not rows:
        print("No telemetry rows with raw_packet found.")
        return

    print(f"Found {len(rows)} distinct packet sizes\n")
    print("=" * 80)

    for row in rows:
        tel_id, device_id, recorded_at, pkt_size, raw_packet = row
        raw_bytes = bytes(raw_packet)

        print(f"\n{'=' * 80}")
        print(f"Telemetry ID: {tel_id} | Device: {device_id} | Recorded: {recorded_at}")
        print(f"Packet size: {pkt_size} bytes")
        print(f"Raw hex: {raw_bytes.hex()}")
        print("-" * 80)

        result = decode_packet(raw_bytes)

        print(f"Header: {result.get('header')} | Payload: {result.get('payload_length')}b | CRC: {result.get('crc')}")
        print(f"Has unsent flag: {result.get('has_unsent_flag')}")
        print()

        tags = result.get("tags", [])
        if not tags:
            print("  (no tags decoded)")
        for tag in tags:
            tag_id = tag["tag_id"]
            desc = tag.get("description", "?")
            status = tag.get("status", "")

            if status:
                print(f"  [{tag_id}] {desc} — {status}")
                if "remaining_hex" in tag:
                    print(f"         remaining: {tag['remaining_hex']}")
            else:
                parsed = tag.get("parsed", {})
                hex_val = tag.get("hex", "")
                length = tag.get("length", "?")
                print(f"  [{tag_id}] {desc} ({length}b): {hex_val}")
                if parsed:
                    for k, v in parsed.items():
                        print(f"         {k} = {v}")

        # Summary
        all_parsed = {}
        for tag in tags:
            all_parsed.update(tag.get("parsed", {}))

        has_gps = "latitude" in all_parsed and all_parsed.get("latitude") is not None
        has_speed = "speed" in all_parsed
        has_imei = "imei" in all_parsed
        has_datetime = "dateTime" in all_parsed

        print()
        print(f"  Summary: imei={'YES' if has_imei else 'NO'} | "
              f"datetime={'YES' if has_datetime else 'NO'} | "
              f"gps={'YES' if has_gps else 'NO'} | "
              f"speed={'YES' if has_speed else 'NO'}")
        if has_gps:
            print(f"  >>> GPS: lat={all_parsed.get('latitude')}, lon={all_parsed.get('longitude')}, "
                  f"sats={all_parsed.get('satellites')}, valid={all_parsed.get('gps_valid')}")
        if has_speed:
            print(f"  >>> Speed: {all_parsed.get('speed')} km/h, direction={all_parsed.get('direction')}°")

    cur.close()
    conn.close()
    print(f"\n{'=' * 80}")
    print("Done.")


if __name__ == "__main__":
    main()
