#!/usr/bin/env python3
"""Re-parse raw_packet data and backfill telemetry columns.

Reads all telemetry rows with raw_packet, re-parses each packet using
the current parser, and updates columns that were previously null.

Usage:
    cd ingestor && .venv/bin/python scripts/reparse_telemetry.py
    cd ingestor && .venv/bin/python scripts/reparse_telemetry.py --dry-run
"""
import argparse
import os
import struct
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import psycopg2
from src.protocol.tags import get_tag
from src.protocol.tag_parsers import dispatch_tag


def decode_payload(payload: bytes) -> dict:
    """Decode TLV tags from payload, returning merged parsed fields."""
    result = {}
    i = 0

    while i < len(payload):
        tag_id = payload[i]
        tag_meta = get_tag(tag_id)
        if tag_meta is None:
            break

        i += 1

        if tag_id == 0xFE:
            ext_len = tag_meta["length"]
            if i + ext_len > len(payload):
                break
            ext_section_length = struct.unpack_from("<H", payload, i)[0]
            i += ext_len + ext_section_length
            break

        tag_length = tag_meta["length"]

        if tag_meta.get("variable"):
            remaining = len(payload) - i
            actual_length = min(tag_length, remaining)
            if actual_length < 4:
                break
            tag_data = payload[i:i + actual_length]
            i += actual_length
        else:
            if i + tag_length > len(payload):
                break
            tag_data = payload[i:i + tag_length]
            i += tag_length

        parser_name = tag_meta.get("parser")
        if parser_name:
            parsed = dispatch_tag(parser_name, tag_data, tag_meta)
            result.update(parsed)

    return result


def decode_packet(raw: bytes) -> dict:
    """Decode a full packet and return parsed fields."""
    if len(raw) < 6:
        return {}
    header = raw[0]
    if header not in (0x01, 0x08):
        return {}
    payload = raw[3:-2]
    return decode_payload(payload)


# Columns to backfill: (db_column, parsed_key, converter)
COLUMN_MAP = [
    ("latitude", "latitude", None),
    ("longitude", "longitude", None),
    ("satellites", "satellites", None),
    ("gps_valid", "gps_valid", None),
    ("speed", "speed", None),
    ("direction", "direction", None),
    ("elevation", "elevation", None),
    ("hdop", "hdop", None),
    ("fuel_level", "fuelLevel", None),
    ("coolant_temp", "coolantTemperature", None),
    ("engine_rpm", "engineSpeed", None),
    ("fuel_used", "fuelUsed", None),
    ("mileage", "mileage", None),
    ("eco_accel", "eco_accel", None),
    ("eco_brake", "eco_brake", None),
    ("eco_cornering", "eco_cornering", None),
    ("geofence_id", "geofence_id", None),
    ("cycle_start_at", "cycle_start_at", None),
    ("queue_time_secs", "queue_time_secs", None),
    ("loading_time_secs", "loading_time_secs", None),
    ("cycle_end_at", "cycle_end_at", None),
]


def main():
    parser = argparse.ArgumentParser(description="Re-parse raw_packet and backfill telemetry columns")
    parser.add_argument("--dry-run", action="store_true", help="Show what would be updated without writing")
    args = parser.parse_args()

    conn = psycopg2.connect(
        host=os.getenv("DB_HOST", "localhost"),
        port=int(os.getenv("DB_PORT", "5433")),
        dbname=os.getenv("DB_NAME", "minefy_tcp"),
        user=os.getenv("DB_USER", "minefy"),
        password=os.getenv("DB_PASSWORD", "minefy_secret"),
    )

    cur = conn.cursor()
    cur.execute("""
        SELECT id, device_id, raw_packet
        FROM telemetry
        WHERE raw_packet IS NOT NULL
        ORDER BY id
    """)

    rows = cur.fetchall()
    print(f"Found {len(rows)} telemetry rows with raw_packet\n")

    updated = 0
    skipped = 0
    errors = 0

    for tel_id, device_id, raw_packet in rows:
        raw_bytes = bytes(raw_packet)

        try:
            parsed = decode_packet(raw_bytes)
        except Exception as e:
            print(f"  [ERROR] ID {tel_id}: parse failed: {e}")
            errors += 1
            continue

        if not parsed:
            print(f"  [SKIP] ID {tel_id}: no data parsed from {len(raw_bytes)}b packet")
            skipped += 1
            continue

        # Build SET clause only for fields that have values
        updates = {}
        for db_col, parsed_key, converter in COLUMN_MAP:
            value = parsed.get(parsed_key)
            if value is not None:
                if converter:
                    value = converter(value)
                updates[db_col] = value

        if not updates:
            print(f"  [SKIP] ID {tel_id}: parsed but no mappable fields (keys: {list(parsed.keys())})")
            skipped += 1
            continue

        # Show what we'd update
        summary = ", ".join(f"{k}={v}" for k, v in updates.items())
        print(f"  [{'DRY' if args.dry_run else 'UPD'}] ID {tel_id} (device {device_id}): {summary}")

        if not args.dry_run:
            set_clause = ", ".join(f"{col} = %s" for col in updates.keys())
            values = list(updates.values())
            values.append(tel_id)
            cur.execute(
                f"UPDATE telemetry SET {set_clause} WHERE id = %s",
                values,
            )

        updated += 1

    if not args.dry_run:
        conn.commit()

    cur.close()
    conn.close()

    print(f"\nDone: {updated} updated, {skipped} skipped, {errors} errors")
    if args.dry_run:
        print("(dry run — no changes written)")


if __name__ == "__main__":
    main()
