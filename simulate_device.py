#!/usr/bin/env python3
"""
─────────────────────────────────────────────────────
simulate_device.py - IoT Device Simulator
MNY-69: TCP device simulation script
─────────────────────────────────────────────────────
Simulates an IoT device sending data to the TCP server.
"""

import socket
import json
import time
import random
import argparse
from datetime import datetime


def generate_telemetry():
    """Generate simulated device telemetry data."""
    return {
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "temperature": round(random.uniform(20.0, 35.0), 2),
        "humidity": round(random.uniform(30.0, 80.0), 2),
        "pressure": round(random.uniform(980.0, 1020.0), 2),
        "battery": round(random.uniform(3.0, 4.2), 2),
        "signal": random.randint(-90, -40),
    }


def generate_location():
    """Generate simulated GPS coordinates (São Paulo area)."""
    return {
        "latitude": round(random.uniform(-23.6, -23.5), 6),
        "longitude": round(random.uniform(-46.7, -46.6), 6),
        "altitude": round(random.uniform(700.0, 800.0), 1),
        "accuracy": round(random.uniform(5.0, 15.0), 1),
    }


def send_message(sock, device_id, message_type="telemetry"):
    """Send a message to the TCP server."""
    payload = {
        "device_id": device_id,
        "type": message_type,
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }

    if message_type == "telemetry":
        payload["data"] = generate_telemetry()
    elif message_type == "location":
        payload["data"] = generate_location()
    elif message_type == "heartbeat":
        payload["data"] = {"status": "online"}

    message = json.dumps(payload) + "\n"
    sock.sendall(message.encode("utf-8"))
    return payload


def main():
    parser = argparse.ArgumentParser(description="Simulate IoT device sending data")
    parser.add_argument(
        "--host", default="localhost", help="TCP server host (default: localhost)"
    )
    parser.add_argument(
        "--port", type=int, default=9281, help="TCP server port (default: 9281)"
    )
    parser.add_argument(
        "--device-id",
        default=f"SIM-{random.randint(1000, 9999)}",
        help="Device ID (default: auto-generated)",
    )
    parser.add_argument(
        "--interval",
        type=int,
        default=5,
        help="Interval between messages in seconds (default: 5)",
    )
    parser.add_argument(
        "--count", type=int, default=0, help="Number of messages to send (0 = infinite)"
    )

    args = parser.parse_args()

    print(f"🚀 Minefy TCP Device Simulator")
    print(f"=" * 50)
    print(f"📡 Connecting to {args.host}:{args.port}")
    print(f"🔧 Device ID: {args.device_id}")
    print(f"⏱️  Interval: {args.interval}s")
    print(f"📊 Messages: {'infinite' if args.count == 0 else args.count}")
    print(f"=" * 50)
    print()

    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.connect((args.host, args.port))
        print(f"✅ Connected to {args.host}:{args.port}")
        print()

        sent_count = 0
        while args.count == 0 or sent_count < args.count:
            # Randomly choose message type
            message_type = random.choices(
                ["telemetry", "location", "heartbeat"], weights=[70, 20, 10]
            )[0]

            try:
                payload = send_message(sock, args.device_id, message_type)
                sent_count += 1

                print(
                    f"[{sent_count:04d}] 📤 {message_type.upper():12} | "
                    f"{payload['timestamp']}"
                )

                if message_type == "telemetry":
                    data = payload["data"]
                    print(
                        f"       🌡️  {data['temperature']}°C | "
                        f"💧 {data['humidity']}% | "
                        f"🔋 {data['battery']}V"
                    )
                elif message_type == "location":
                    data = payload["data"]
                    print(
                        f"       📍 {data['latitude']}, {data['longitude']} | "
                        f"📏 ±{data['accuracy']}m"
                    )

            except BrokenPipeError:
                print("\n❌ Connection lost. Server closed the connection.")
                break
            except Exception as e:
                print(f"\n❌ Error sending message: {e}")
                break

            if args.count == 0 or sent_count < args.count:
                time.sleep(args.interval)

        print()
        print(f"✅ Simulation complete. Sent {sent_count} messages.")

    except ConnectionRefusedError:
        print(f"❌ Could not connect to {args.host}:{args.port}")
        print("   Make sure the server is running: docker-compose up -d")
    except KeyboardInterrupt:
        print("\n\n⏹️  Interrupted by user")
    except Exception as e:
        print(f"❌ Error: {e}")
    finally:
        try:
            sock.close()
        except:
            pass


if __name__ == "__main__":
    main()
