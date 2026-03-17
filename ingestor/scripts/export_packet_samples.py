#!/usr/bin/env python3
"""Export raw_packet_samples to a JSON fixtures file for tests.

Usage:
    cd ingestor && python scripts/export_packet_samples.py
    cd ingestor && python scripts/export_packet_samples.py -o tests/fixtures/packets.json
    cd ingestor && python scripts/export_packet_samples.py --type COMPRESSED
    cd ingestor && python scripts/export_packet_samples.py --limit 50

Environment variables (or .env):
    DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
"""
import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

import psycopg2


def get_connection():
    return psycopg2.connect(
        host=os.getenv("DB_HOST", "localhost"),
        port=int(os.getenv("DB_PORT", "5433")),
        dbname=os.getenv("DB_NAME", "minefy_tcp"),
        user=os.getenv("DB_USER", "minefy"),
        password=os.getenv("DB_PASSWORD", "minefy_secret"),
    )


def main():
    parser = argparse.ArgumentParser(description="Export raw packet samples as test fixtures")
    parser.add_argument(
        "-o", "--output",
        default="tests/fixtures/packets.json",
        help="Output file path (default: tests/fixtures/packets.json)"
    )
    parser.add_argument(
        "--type", "-t",
        choices=["MAIN", "COMPRESSED"],
        help="Filter by packet type"
    )
    parser.add_argument(
        "--limit", "-l", type=int, default=0,
        help="Limit number of samples exported (0 = all)"
    )
    parser.add_argument(
        "--errors-only", action="store_true",
        help="Export only packets that had parse errors"
    )
    parser.add_argument(
        "--success-only", action="store_true",
        help="Export only packets that parsed successfully"
    )
    args = parser.parse_args()

    conn = get_connection()
    cur = conn.cursor()

    query = """
        SELECT packet_hex, packet_type, packet_size, device_imei,
               record_count, parse_error, parsed_preview, collected_at
        FROM raw_packet_samples
        WHERE 1=1
    """
    params: list = []

    if args.type:
        query += " AND packet_type = %s"
        params.append(args.type)
    if args.errors_only:
        query += " AND parse_error IS NOT NULL"
    if args.success_only:
        query += " AND parse_error IS NULL"

    query += " ORDER BY collected_at"

    if args.limit > 0:
        query += " LIMIT %s"
        params.append(args.limit)

    cur.execute(query, params)
    rows = cur.fetchall()

    samples = []
    for row in rows:
        samples.append({
            "hex": row[0],
            "type": row[1],
            "size": row[2],
            "imei": row[3],
            "record_count": row[4],
            "parse_error": row[5],
            "parsed_preview": row[6],
            "collected_at": row[7].isoformat() if row[7] else None,
        })

    # Ensure output directory exists
    os.makedirs(os.path.dirname(args.output) or ".", exist_ok=True)

    with open(args.output, "w") as f:
        json.dump(samples, f, indent=2, default=str)

    print(f"Exported {len(samples)} packet samples to {args.output}")

    # Summary
    types = {}
    errors = 0
    for s in samples:
        types[s["type"]] = types.get(s["type"], 0) + 1
        if s["parse_error"]:
            errors += 1

    print(f"  Types: {types}")
    print(f"  With parse errors: {errors}")
    print(f"  Successful: {len(samples) - errors}")

    conn.close()


if __name__ == "__main__":
    main()
