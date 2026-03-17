#!/usr/bin/env python3
"""Compare our parser output with Flespi's parser for a raw packet.

Sends a raw hex packet to the Flespi Galileosky channel via TCP,
polls their REST API for the parsed result, and compares field-by-field
against our local parser output.

Usage:
    cd ingestor
    .venv/bin/python scripts/compare_with_flespi.py <hex_string>
    .venv/bin/python scripts/compare_with_flespi.py --file <path_to_hex_file>

Examples:
    .venv/bin/python scripts/compare_with_flespi.py 0849044788c50f...a97c
    echo "0849044788c5..." > /tmp/packet.hex && .venv/bin/python scripts/compare_with_flespi.py --file /tmp/packet.hex

Environment variables (or .env file):
    FLESPI_TOKEN          - Flespi API token
    FLESPI_CHANNEL_ID     - Channel ID (default: 1360359)
    FLESPI_CHANNEL_HOST   - Channel TCP host (default: ch1360359.flespi.gw)
    FLESPI_CHANNEL_PORT   - Channel TCP port (default: 36876)
"""
import argparse
import asyncio
import json
import os
import socket
import sys
import time
from datetime import datetime, timezone
from typing import Any

# Add parent dir to path so we can import src.*
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Load .env if present
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

from src.protocol.packet_parser import parse_packet, PacketType
from src.validation.field_mapping import (
    FIELD_MAPPING,
    convert_value,
    extract_flespi_value,
    extract_local_value,
    values_match,
)

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
FLESPI_TOKEN = os.getenv("FLESPI_TOKEN", "")
FLESPI_CHANNEL_ID = int(os.getenv("FLESPI_CHANNEL_ID", "1360359"))
FLESPI_CHANNEL_HOST = os.getenv("FLESPI_CHANNEL_HOST", "ch1360359.flespi.gw")
FLESPI_CHANNEL_PORT = int(os.getenv("FLESPI_CHANNEL_PORT", "36876"))
FLESPI_API_BASE = "https://flespi.io"

# ANSI colors
GREEN = "\033[92m"
RED = "\033[91m"
YELLOW = "\033[93m"
CYAN = "\033[96m"
BOLD = "\033[1m"
RESET = "\033[0m"


# ---------------------------------------------------------------------------
# Flespi interaction
# ---------------------------------------------------------------------------

def send_packet_to_flespi(raw_packet: bytes) -> None:
    """Send raw bytes to Flespi channel via TCP (synchronous)."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.settimeout(5)
    try:
        sock.connect((FLESPI_CHANNEL_HOST, FLESPI_CHANNEL_PORT))
        sock.sendall(raw_packet)
        # Read ACK (Flespi sends back 0x02 + CRC)
        try:
            ack = sock.recv(64)
        except socket.timeout:
            pass
    finally:
        sock.close()


def fetch_flespi_messages(count: int = 5, retries: int = 4, delay: float = 1.5) -> list[dict]:
    """Poll Flespi REST API for recent channel messages."""
    import urllib.request
    import urllib.error

    url = f"{FLESPI_API_BASE}/gw/channels/{FLESPI_CHANNEL_ID}/messages"
    headers = {"Authorization": f"FlespiToken {FLESPI_TOKEN}"}

    for attempt in range(retries):
        time.sleep(delay)
        req = urllib.request.Request(url, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                data = json.loads(resp.read())
                messages = data.get("result", [])
                if messages:
                    return messages[-count:]
        except Exception as e:
            print(f"  Poll attempt {attempt + 1}/{retries}: {e}")

    return []


def find_matching_flespi_message(
    local_record: dict, flespi_messages: list[dict]
) -> dict | None:
    """Find the Flespi message that matches a local record by IMEI + timestamp."""
    local_imei = local_record.get("imei", "")
    local_dt = local_record.get("dateTime")

    if local_dt and hasattr(local_dt, "timestamp"):
        local_ts = local_dt.timestamp()
    elif isinstance(local_dt, (int, float)):
        local_ts = local_dt
    else:
        local_ts = None

    for msg in flespi_messages:
        flespi_ident = str(msg.get("ident", ""))
        flespi_ts = msg.get("timestamp")

        if local_imei and flespi_ident and local_imei != flespi_ident:
            continue

        if local_ts and flespi_ts and abs(local_ts - flespi_ts) > 5:
            continue

        return msg

    # Fallback: return most recent
    return flespi_messages[-1] if flespi_messages else None


# ---------------------------------------------------------------------------
# Comparison
# ---------------------------------------------------------------------------

def compare_record(local_record: dict, flespi_msg: dict) -> dict:
    """Compare a local record against Flespi message. Returns comparison results."""
    results = {
        "matches": [],
        "mismatches": [],
        "missing_in_local": [],
        "missing_in_flespi": [],
    }

    for entry in FIELD_MAPPING:
        local_field = entry["local"]
        flespi_field = entry["flespi"]
        tolerance = entry["tolerance"]

        local_val = extract_local_value(local_record, local_field)
        flespi_val = extract_flespi_value(flespi_msg, flespi_field)

        if local_val is None and flespi_val is None:
            continue

        if local_val is None and flespi_val is not None:
            results["missing_in_local"].append({
                "local_field": local_field,
                "flespi_field": flespi_field,
                "flespi_value": flespi_val,
            })
            continue

        if local_val is not None and flespi_val is None:
            results["missing_in_flespi"].append({
                "local_field": local_field,
                "flespi_field": flespi_field,
                "local_value": local_val,
            })
            continue

        converted = convert_value(local_val, entry.get("conversion"))
        if values_match(converted, flespi_val, tolerance):
            results["matches"].append({
                "local_field": local_field,
                "flespi_field": flespi_field,
                "value": converted,
            })
        else:
            results["mismatches"].append({
                "local_field": local_field,
                "flespi_field": flespi_field,
                "local_value": converted,
                "flespi_value": flespi_val,
                "tolerance": tolerance,
            })

    # Discover unmapped Flespi fields
    mapped_flespi = {e["flespi"] for e in FIELD_MAPPING}
    system_fields = {
        "ident", "timestamp", "server.timestamp", "channel.id",
        "protocol.id", "device.id", "device.name", "device.type.id", "peer",
    }
    results["unmapped_flespi"] = {
        k: v for k, v in flespi_msg.items()
        if k not in mapped_flespi and k not in system_fields
    }

    return results


def format_value(val: Any) -> str:
    """Format a value for display."""
    if isinstance(val, datetime):
        return val.isoformat()
    if isinstance(val, float):
        return f"{val:.6f}" if abs(val) < 1000 else f"{val:.2f}"
    return str(val)


# ---------------------------------------------------------------------------
# Display
# ---------------------------------------------------------------------------

def print_local_record(record: dict, index: int) -> None:
    """Print a local parsed record."""
    print(f"\n{BOLD}{CYAN}{'='*70}{RESET}")
    print(f"{BOLD}{CYAN}LOCAL PARSER — Record {index}{RESET}")
    print(f"{CYAN}{'='*70}{RESET}")

    important_fields = [
        ("imei", "IMEI"),
        ("dateTime", "DateTime"),
        ("gps_valid", "GPS Valid"),
        ("latitude", "Latitude"),
        ("longitude", "Longitude"),
        ("speed", "Speed"),
        ("direction", "Direction"),
        ("elevation", "Elevation"),
        ("satellites", "Satellites"),
        ("hdop", "HDOP"),
    ]

    for key, label in important_fields:
        val = record.get(key)
        if val is not None:
            print(f"  {label:20s}: {format_value(val)}")

    # Print remaining fields
    shown = {k for k, _ in important_fields}
    others = {k: v for k, v in record.items() if k not in shown and k != "extended_data_raw"}
    if others:
        print(f"  {'--- other fields ---':20s}")
        for k, v in sorted(others.items()):
            print(f"  {k:20s}: {format_value(v)}")


def print_flespi_message(msg: dict) -> None:
    """Print a Flespi parsed message."""
    print(f"\n{BOLD}{CYAN}{'='*70}{RESET}")
    print(f"{BOLD}{CYAN}FLESPI PARSER — Message{RESET}")
    print(f"{CYAN}{'='*70}{RESET}")

    system_fields = {
        "ident", "timestamp", "server.timestamp", "channel.id",
        "protocol.id", "device.id", "device.name", "device.type.id", "peer",
    }

    # Important fields first
    important = ["ident", "timestamp", "position.latitude", "position.longitude",
                 "position.speed", "position.direction", "position.altitude",
                 "position.satellites", "position.hdop", "position.valid"]

    for key in important:
        val = msg.get(key)
        if val is not None:
            print(f"  {key:35s}: {format_value(val)}")

    # Remaining non-system fields
    shown = set(important)
    others = {k: v for k, v in msg.items() if k not in shown and k not in system_fields}
    if others:
        print(f"  {'--- other fields ---':35s}")
        for k, v in sorted(others.items()):
            s = format_value(v)
            if len(s) > 60:
                s = s[:60] + "..."
            print(f"  {k:35s}: {s}")


def print_comparison(results: dict) -> None:
    """Print the comparison results."""
    matches = results["matches"]
    mismatches = results["mismatches"]
    missing_local = results["missing_in_local"]
    missing_flespi = results["missing_in_flespi"]
    unmapped = results["unmapped_flespi"]

    print(f"\n{BOLD}{'='*70}{RESET}")
    print(f"{BOLD}COMPARISON RESULTS{RESET}")
    print(f"{'='*70}")

    total = len(matches) + len(mismatches) + len(missing_local)
    print(f"\n  {GREEN}Matches:          {len(matches)}{RESET}")
    print(f"  {RED}Mismatches:       {len(mismatches)}{RESET}")
    print(f"  {YELLOW}Missing in local: {len(missing_local)}{RESET}")
    print(f"  Missing in Flespi: {len(missing_flespi)}")
    print(f"  Unmapped Flespi:   {len(unmapped)}")

    if mismatches:
        print(f"\n  {RED}{BOLD}--- MISMATCHES (fields that differ) ---{RESET}")
        for m in mismatches:
            print(f"  {RED}✗{RESET} {m['local_field']:25s} | local={format_value(m['local_value']):>20s} | flespi={format_value(m['flespi_value']):>20s} | tol={m['tolerance']}")

    if missing_local:
        print(f"\n  {YELLOW}{BOLD}--- MISSING IN LOCAL (Flespi has, we don't) ---{RESET}")
        for m in missing_local:
            print(f"  {YELLOW}?{RESET} {m['flespi_field']:25s} = {format_value(m['flespi_value'])}")

    if matches:
        print(f"\n  {GREEN}{BOLD}--- MATCHES ({len(matches)} fields agree) ---{RESET}")
        for m in matches:
            print(f"  {GREEN}✓{RESET} {m['local_field']:25s} = {format_value(m['value'])}")

    if unmapped:
        print(f"\n  {CYAN}--- UNMAPPED FLESPI FIELDS (not in our mapping) ---{RESET}")
        for k, v in sorted(unmapped.items()):
            s = format_value(v)
            if len(s) > 50:
                s = s[:50] + "..."
            print(f"  {CYAN}~{RESET} {k:35s} = {s}")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(
        description="Compare local parser vs Flespi for a raw Galileosky packet"
    )
    parser.add_argument("hex", nargs="?", help="Raw packet as hex string")
    parser.add_argument("--file", "-f", help="Read hex from file")
    parser.add_argument("--local-only", "-l", action="store_true",
                        help="Only run local parser (skip Flespi)")
    parser.add_argument("--flespi-only", action="store_true",
                        help="Only show Flespi result (skip local comparison)")
    parser.add_argument("--json", "-j", action="store_true",
                        help="Output as JSON")
    args = parser.parse_args()

    # Get hex input
    if args.file:
        with open(args.file) as f:
            hex_str = f.read().strip()
    elif args.hex:
        hex_str = args.hex.strip()
    else:
        print("Reading hex from stdin...")
        hex_str = sys.stdin.read().strip()

    # Clean hex string
    hex_str = hex_str.replace(" ", "").replace("\n", "").replace("0x", "")

    try:
        raw_packet = bytes.fromhex(hex_str)
    except ValueError as e:
        print(f"Invalid hex: {e}", file=sys.stderr)
        sys.exit(1)

    print(f"Packet: {len(raw_packet)} bytes, header=0x{raw_packet[0]:02X}")

    # --- Local parse ---
    local_records = []
    local_error = None
    try:
        result = parse_packet(raw_packet)
        local_records = result.records
        print(f"Local parser: {result.packet_type.name}, {len(local_records)} record(s)")
    except Exception as e:
        local_error = str(e)
        print(f"{RED}Local parser FAILED: {e}{RESET}")

    if not args.flespi_only:
        if local_records:
            for i, rec in enumerate(local_records):
                print_local_record(rec, i)
        elif local_error:
            print(f"\n  Parse error: {local_error}")

    if args.local_only:
        return

    # --- Flespi ---
    if not FLESPI_TOKEN:
        print(f"\n{RED}FLESPI_TOKEN not set. Set it in .env or environment.{RESET}")
        sys.exit(1)

    print(f"\nSending packet to Flespi channel {FLESPI_CHANNEL_HOST}:{FLESPI_CHANNEL_PORT}...")
    try:
        send_packet_to_flespi(raw_packet)
        print("  Sent. Polling API for parsed result...")
    except Exception as e:
        print(f"{RED}Failed to send to Flespi: {e}{RESET}")
        sys.exit(1)

    flespi_messages = fetch_flespi_messages(count=len(local_records) or 1)

    if not flespi_messages:
        print(f"{RED}No messages returned from Flespi API.{RESET}")
        sys.exit(1)

    print(f"Flespi returned {len(flespi_messages)} message(s)")

    if args.flespi_only or args.json:
        for msg in flespi_messages:
            if args.json:
                print(json.dumps(msg, indent=2, default=str))
            else:
                print_flespi_message(msg)
        return

    # --- Compare ---
    for i, local_rec in enumerate(local_records):
        flespi_msg = find_matching_flespi_message(local_rec, flespi_messages)
        if not flespi_msg:
            print(f"\n{RED}No Flespi match for Record {i}{RESET}")
            continue

        print_flespi_message(flespi_msg)
        comparison = compare_record(local_rec, flespi_msg)
        print_comparison(comparison)

    # If local parse failed but Flespi succeeded
    if local_error and flespi_messages:
        print(f"\n{YELLOW}{BOLD}LOCAL PARSE FAILED — Flespi reference:{RESET}")
        for msg in flespi_messages:
            print_flespi_message(msg)


if __name__ == "__main__":
    main()
