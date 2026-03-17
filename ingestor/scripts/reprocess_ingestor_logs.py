#!/usr/bin/env python3
"""Re-process raw packets from ingestor_logs into telemetry records.

Reads ingestor_logs entries with "Valid packet extracted" messages,
parses the hex payload using the current parser (supports both 0x01
Main and 0x08 Compressed packets), resolves devices by IMEI, and
inserts new telemetry records — skipping any that already exist.

IMPORTANT: The script aborts on ANY parse failure. All packets in the
database must be parseable. If a packet fails, fix the parser first,
then re-run. Inserts only happen inside a single transaction — either
ALL records are inserted or NONE.

Usage:
    cd ingestor && .venv/bin/python scripts/reprocess_ingestor_logs.py
    cd ingestor && .venv/bin/python scripts/reprocess_ingestor_logs.py --dry-run
    cd ingestor && .venv/bin/python scripts/reprocess_ingestor_logs.py --since "2025-01-01"
    cd ingestor && .venv/bin/python scripts/reprocess_ingestor_logs.py --limit 100
"""
import argparse
import os
import re
import sys
import traceback
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import psycopg2
from psycopg2.extras import execute_values, Json

from src.protocol.packet_parser import parse_packet

# Regex to extract hex from log message:
# "[IP:port] Valid packet extracted: N bytes (payload=M), header=0xNN, hex=AABB..."
HEX_RE = re.compile(r"hex=([0-9a-fA-F]+)\s*$")


def build_telemetry_row(record: dict, device_id: int, raw_packet: bytes) -> dict | None:
    """Map a parsed record dict to a telemetry INSERT dict."""
    recorded_at = record.get("dateTime")
    if not recorded_at:
        return None

    lat = record.get("latitude")
    lon = record.get("longitude")

    return {
        "device_id": device_id,
        "recorded_at": recorded_at,
        "latitude": lat,
        "longitude": lon,
        "satellites": record.get("satellites"),
        "gps_valid": record.get("gps_valid"),
        "speed": record.get("speed"),
        "direction": record.get("direction"),
        "elevation": record.get("elevation"),
        "hdop": record.get("hdop"),
        "fuel_level": record.get("fuelLevel"),
        "coolant_temp": record.get("coolantTemperature"),
        "engine_rpm": record.get("engineSpeed"),
        "fuel_used": record.get("fuelUsed"),
        "mileage": record.get("mileage"),
        "eco_accel": record.get("eco_accel"),
        "eco_brake": record.get("eco_brake"),
        "eco_cornering": record.get("eco_cornering"),
        "geofence_id": record.get("geofence_id"),
        "cycle_start_at": record.get("cycle_start_at"),
        "queue_time_secs": record.get("stopped_time_secs"),
        "loading_time_secs": record.get("moving_time_secs"),
        "cycle_end_at": record.get("cycle_end_at"),
        "extended_data": record.get("extended_data", {}),
        "raw_packet": raw_packet,
    }


def main():
    parser = argparse.ArgumentParser(
        description="Re-process ingestor_logs packets into telemetry"
    )
    parser.add_argument(
        "--dry-run", action="store_true",
        help="Parse all packets and show results without inserting"
    )
    parser.add_argument(
        "--since", type=str, default=None,
        help="Only process logs created after this date (YYYY-MM-DD)"
    )
    parser.add_argument(
        "--limit", type=int, default=None,
        help="Max number of log entries to process"
    )
    parser.add_argument(
        "--batch-size", type=int, default=500,
        help="Insert batch size (default: 500)"
    )
    args = parser.parse_args()

    conn = psycopg2.connect(
        host=os.getenv("DB_HOST", "localhost"),
        port=int(os.getenv("DB_PORT", "5433")),
        dbname=os.getenv("DB_NAME", "minefy_tcp"),
        user=os.getenv("DB_USER", "minefy"),
        password=os.getenv("DB_PASSWORD", "minefy_secret"),
    )

    cur = conn.cursor()

    # 1. Load device IMEI → id mapping
    cur.execute("SELECT imei, id FROM devices")
    device_map: dict[str, int] = {row[0]: row[1] for row in cur.fetchall()}
    print(f"Loaded {len(device_map)} devices")

    # 2. Query ingestor_logs for valid packet logs
    where_clauses = ["message LIKE '%Valid packet extracted%' AND message LIKE '%hex=%'"]
    params: list = []

    if args.since:
        where_clauses.append("created_at >= %s")
        params.append(args.since)

    query = f"""
        SELECT id, created_at, message
        FROM ingestor_logs
        WHERE {' AND '.join(where_clauses)}
        ORDER BY id
    """
    if args.limit:
        query += f" LIMIT {args.limit}"

    cur.execute(query, params if params else None)
    log_rows = cur.fetchall()
    print(f"Found {len(log_rows)} log entries with packet hex\n")

    # ---------------------------------------------------------------
    # Phase 1: Parse ALL packets first — abort on any failure
    # ---------------------------------------------------------------
    print("=" * 60)
    print("Phase 1: Parsing all packets (abort on failure)")
    print("=" * 60)

    total_logs = len(log_rows)
    total_records = 0
    skipped_no_imei = 0
    skipped_no_device = 0
    skipped_no_datetime = 0
    pending_inserts: list[dict] = []

    for log_idx, (log_id, log_created_at, message) in enumerate(log_rows):
        match = HEX_RE.search(message)
        if not match:
            continue

        hex_str = match.group(1)

        try:
            raw_bytes = bytes.fromhex(hex_str)
        except ValueError as e:
            print(f"\n{'!' * 60}")
            print(f"ABORT: Log {log_id} — invalid hex string")
            print(f"  hex (first 200 chars): {hex_str[:200]}")
            print(f"  error: {e}")
            print(f"{'!' * 60}")
            cur.close()
            conn.close()
            sys.exit(1)

        try:
            result = parse_packet(raw_bytes)
        except Exception as e:
            print(f"\n{'!' * 60}")
            print(f"ABORT: Log {log_id} — parser failed")
            print(f"  log_created_at: {log_created_at}")
            print(f"  header: 0x{raw_bytes[0]:02X}")
            print(f"  packet_size: {len(raw_bytes)} bytes")
            print(f"  hex: {hex_str}")
            print(f"  error: {e}")
            print(f"  traceback:")
            traceback.print_exc()
            print(f"{'!' * 60}")
            print(f"\nFix the parser to handle this packet, then re-run.")
            cur.close()
            conn.close()
            sys.exit(1)

        if not result.records:
            continue

        for record in result.records:
            total_records += 1
            imei = record.get("imei")

            if not imei:
                skipped_no_imei += 1
                continue

            device_id = device_map.get(imei)
            if device_id is None:
                skipped_no_device += 1
                continue

            row = build_telemetry_row(record, device_id, raw_bytes)
            if row is None:
                skipped_no_datetime += 1
                continue

            pending_inserts.append(row)

        if (log_idx + 1) % 1000 == 0:
            print(f"  Parsed {log_idx + 1}/{total_logs} logs, {total_records} records so far...")

    print(f"\nAll {total_logs} packets parsed successfully!")
    print(f"  Total records: {total_records}")
    print(f"  Pending insert: {len(pending_inserts)}")
    print(f"  Skipped (no IMEI): {skipped_no_imei}")
    print(f"  Skipped (unknown device): {skipped_no_device}")
    print(f"  Skipped (no dateTime): {skipped_no_datetime}")

    if not pending_inserts:
        print("\nNothing to insert.")
        cur.close()
        conn.close()
        return

    # ---------------------------------------------------------------
    # Phase 2: Deduplicate against existing telemetry
    # ---------------------------------------------------------------
    print(f"\n{'=' * 60}")
    print("Phase 2: Deduplication")
    print("=" * 60)

    device_ids = list({r["device_id"] for r in pending_inserts})
    min_dt = min(r["recorded_at"] for r in pending_inserts)
    max_dt = max(r["recorded_at"] for r in pending_inserts)

    cur.execute(
        """
        SELECT device_id, recorded_at
        FROM telemetry
        WHERE device_id = ANY(%s)
          AND recorded_at BETWEEN %s AND %s
        """,
        (device_ids, min_dt, max_dt),
    )
    existing = {(row[0], row[1]) for row in cur.fetchall()}
    print(f"  Found {len(existing)} existing telemetry records in date range")

    skipped_duplicate = 0
    new_inserts = []
    for row in pending_inserts:
        key = (row["device_id"], row["recorded_at"])
        if key in existing:
            skipped_duplicate += 1
        else:
            new_inserts.append(row)

    print(f"  Skipped (duplicate): {skipped_duplicate}")
    print(f"  New records to insert: {len(new_inserts)}")

    if not new_inserts:
        print("\nAll records already exist. Nothing to insert.")
        cur.close()
        conn.close()
        return

    if args.dry_run:
        print(f"\n[DRY RUN] Would insert {len(new_inserts)} records.")
        for row in new_inserts[:10]:
            print(
                f"  device_id={row['device_id']}, "
                f"recorded_at={row['recorded_at']}, "
                f"lat={row['latitude']}, lon={row['longitude']}, "
                f"speed={row['speed']}, geofence_id={row['geofence_id']}"
            )
        if len(new_inserts) > 10:
            print(f"  ... and {len(new_inserts) - 10} more")
        cur.close()
        conn.close()
        return

    # ---------------------------------------------------------------
    # Phase 3: Insert in a single transaction (all or nothing)
    # ---------------------------------------------------------------
    print(f"\n{'=' * 60}")
    print("Phase 3: Inserting (single transaction — all or nothing)")
    print("=" * 60)

    columns = [
        "device_id", "recorded_at", "latitude", "longitude", "satellites",
        "gps_valid", "speed", "direction", "elevation", "hdop",
        "fuel_level", "coolant_temp", "engine_rpm", "fuel_used", "mileage",
        "eco_accel", "eco_brake", "eco_cornering",
        "geofence_id", "cycle_start_at", "queue_time_secs",
        "loading_time_secs", "cycle_end_at", "extended_data", "raw_packet",
    ]

    insert_sql = f"""
        INSERT INTO telemetry ({', '.join(columns)})
        VALUES %s
    """

    try:
        inserted = 0
        batch_num = 0
        for batch_start in range(0, len(new_inserts), args.batch_size):
            batch = new_inserts[batch_start:batch_start + args.batch_size]
            values = []
            for row in batch:
                row_tuple = []
                for col in columns:
                    val = row.get(col)
                    if col == "extended_data":
                        val = Json(val) if val else Json({})
                    row_tuple.append(val)
                values.append(tuple(row_tuple))

            execute_values(
                cur, insert_sql, values,
                template=f"({', '.join(['%s'] * len(columns))})",
            )
            batch_num += 1
            inserted += len(batch)
            print(f"  Batch {batch_num}: {len(batch)} records (total: {inserted})")

        # Commit the entire transaction
        conn.commit()
        print(f"\nTransaction committed successfully!")
        print(f"Inserted {inserted} new telemetry records from ingestor_logs.")

    except Exception as e:
        conn.rollback()
        print(f"\n{'!' * 60}")
        print(f"TRANSACTION ROLLED BACK — no records were inserted")
        print(f"  error: {e}")
        traceback.print_exc()
        print(f"{'!' * 60}")
        sys.exit(1)

    finally:
        cur.close()
        conn.close()


if __name__ == "__main__":
    main()
