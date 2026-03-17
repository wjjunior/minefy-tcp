#!/usr/bin/env python3
"""Truncate the ingestor_logs table.

Usage:
    cd ingestor && .venv/bin/python scripts/truncate_ingestor_logs.py
    cd ingestor && .venv/bin/python scripts/truncate_ingestor_logs.py --before "2026-03-01"
    cd ingestor && .venv/bin/python scripts/truncate_ingestor_logs.py --keep-days 7

Environment variables (or .env):
    DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
"""
import argparse
import os
import sys
from datetime import datetime, timedelta, timezone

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
    parser = argparse.ArgumentParser(description="Truncate ingestor_logs table")
    parser.add_argument(
        "--before", "-b",
        help="Delete logs before this date (YYYY-MM-DD). If omitted, deletes ALL."
    )
    parser.add_argument(
        "--keep-days", "-k", type=int,
        help="Keep only the last N days of logs, delete everything older."
    )
    parser.add_argument(
        "--dry-run", "-n", action="store_true",
        help="Show what would be deleted without actually deleting."
    )
    parser.add_argument(
        "--yes", "-y", action="store_true",
        help="Skip confirmation prompt."
    )
    args = parser.parse_args()

    conn = get_connection()
    cur = conn.cursor()

    # Count current rows
    cur.execute("SELECT COUNT(*) FROM ingestor_logs")
    total = cur.fetchone()[0]
    print(f"Current rows in ingestor_logs: {total:,}")

    if total == 0:
        print("Table is already empty.")
        conn.close()
        return

    # Build query
    if args.keep_days is not None:
        cutoff = datetime.now(timezone.utc) - timedelta(days=args.keep_days)
        cur.execute("SELECT COUNT(*) FROM ingestor_logs WHERE created_at < %s", (cutoff,))
        to_delete = cur.fetchone()[0]
        action = f"DELETE rows older than {args.keep_days} days (before {cutoff.strftime('%Y-%m-%d %H:%M UTC')})"
        delete_sql = "DELETE FROM ingestor_logs WHERE created_at < %s"
        delete_params = (cutoff,)
    elif args.before:
        cutoff = datetime.strptime(args.before, "%Y-%m-%d").replace(tzinfo=timezone.utc)
        cur.execute("SELECT COUNT(*) FROM ingestor_logs WHERE created_at < %s", (cutoff,))
        to_delete = cur.fetchone()[0]
        action = f"DELETE rows before {args.before}"
        delete_sql = "DELETE FROM ingestor_logs WHERE created_at < %s"
        delete_params = (cutoff,)
    else:
        to_delete = total
        action = "TRUNCATE all rows"
        delete_sql = None
        delete_params = None

    print(f"Action: {action}")
    print(f"Rows to delete: {to_delete:,} of {total:,}")

    if to_delete == 0:
        print("Nothing to delete.")
        conn.close()
        return

    if args.dry_run:
        print("(dry-run — no changes made)")
        conn.close()
        return

    # Confirm
    if not args.yes:
        answer = input(f"Delete {to_delete:,} rows? [y/N] ")
        if answer.lower() != "y":
            print("Aborted.")
            conn.close()
            return

    # Execute
    if delete_sql is None:
        cur.execute("TRUNCATE ingestor_logs")
    else:
        cur.execute(delete_sql, delete_params)

    conn.commit()

    cur.execute("SELECT COUNT(*) FROM ingestor_logs")
    remaining = cur.fetchone()[0]
    print(f"Done. Deleted {to_delete:,} rows. Remaining: {remaining:,}")

    conn.close()


if __name__ == "__main__":
    main()
