#!/usr/bin/env python3
"""
───────────────────────────────────────────────────────────────────────────────
simulate_device.py - IoT Device Simulator
MNY-69: TCP device simulation script
───────────────────────────────────────────────────────────────────────────────
Simulates multiple IoT devices sending telemetry data to the TCP server.
Useful for testing, development, and load testing.

Features:
- Simulate single or multiple devices
- Configurable message interval
- Multiple telemetry types (location, telemetry, heartbeat)
- Concurrent device simulation
- Real-time statistics
"""

import socket
import json
import time
import random
import argparse
import sys
import threading
from datetime import datetime
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Optional, List, Dict, Any

# ANSI color codes for terminal output
class Colors:
    HEADER = '\033[95m'
    BLUE = '\033[94m'
    CYAN = '\033[96m'
    GREEN = '\033[92m'
    YELLOW = '\033[93m'
    RED = '\033[91m'
    ENDC = '\033[0m'
    BOLD = '\033[1m'


def print_colored(text: str, color: str = Colors.ENDC) -> None:
    """Print text with color."""
    print(f"{color}{text}{Colors.ENDC}")


class DeviceSimulator:
    """
    Simulates a single IoT device connecting to the TCP server.
    """
    
    def __init__(
        self,
        host: str,
        port: int,
        device_id: str,
        interval: float,
        count: int,
        message_types: List[str],
        base_location: Optional[Dict[str, float]] = None,
        verbose: bool = False
    ):
        self.host = host
        self.port = port
        self.device_id = device_id
        self.interval = interval
        self.count = count
        self.message_types = message_types
        self.base_location = base_location or {"lat": -23.55, "lng": -46.65}  # São Paulo
        self.verbose = verbose
        self.sent_count = 0
        self.errors = 0
        self.running = False
    
    def generate_telemetry(self) -> Dict[str, Any]:
        """Generate simulated device telemetry data."""
        return {
            "timestamp": datetime.utcnow().isoformat() + "Z",
            "temperature": round(random.uniform(20.0, 45.0), 2),
            "humidity": round(random.uniform(30.0, 90.0), 2),
            "pressure": round(random.uniform(980.0, 1030.0), 2),
            "battery": round(random.uniform(3.0, 4.2), 2),
            "signal": random.randint(-100, -30),
        }
    
    def generate_location(self) -> Dict[str, Any]:
        """Generate simulated GPS coordinates around base location."""
        # Random walk around base location
        lat_offset = random.uniform(-0.01, 0.01)
        lng_offset = random.uniform(-0.01, 0.01)
        
        return {
            "latitude": round(self.base_location["lat"] + lat_offset, 6),
            "longitude": round(self.base_location["lng"] + lng_offset, 6),
            "altitude": round(random.uniform(700.0, 850.0), 1),
            "accuracy": round(random.uniform(3.0, 20.0), 1),
            "speed": round(random.uniform(0.0, 120.0), 1),
            "heading": random.randint(0, 359),
        }
    
    def generate_heartbeat(self) -> Dict[str, Any]:
        """Generate heartbeat/status message."""
        return {
            "status": "online",
            "uptime": random.randint(0, 86400),
            "firmware_version": f"1.{random.randint(0, 9)}.{random.randint(0, 9)}",
        }
    
    def create_message(self, message_type: str) -> Dict[str, Any]:
        """Create a complete message payload."""
        payload = {
            "device_id": self.device_id,
            "type": message_type,
            "timestamp": datetime.utcnow().isoformat() + "Z",
        }
        
        if message_type == "telemetry":
            payload["data"] = self.generate_telemetry()
        elif message_type == "location":
            payload["data"] = self.generate_location()
        elif message_type == "heartbeat":
            payload["data"] = self.generate_heartbeat()
        elif message_type == "alert":
            payload["data"] = {
                "alert_type": random.choice(["overspeed", "geofence", "battery_low"]),
                "severity": random.choice(["low", "medium", "high"]),
                "message": "Simulated alert",
            }
        
        return payload
    
    def send_message(self, sock: socket.socket, message_type: str) -> bool:
        """Send a message to the TCP server."""
        try:
            payload = self.create_message(message_type)
            message = json.dumps(payload) + "\n"
            sock.sendall(message.encode("utf-8"))
            return True
        except Exception as e:
            if self.verbose:
                print_colored(f"[{self.device_id}] Error: {e}", Colors.RED)
            return False
    
    def run(self) -> Dict[str, Any]:
        """Run the device simulation."""
        self.running = True
        start_time = time.time()
        
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.settimeout(30)
            sock.connect((self.host, self.port))
            
            if self.verbose:
                print_colored(f"[{self.device_id}] Connected", Colors.GREEN)
            
            while self.running and (self.count == 0 or self.sent_count < self.count):
                # Randomly choose message type with weights
                message_type = random.choices(
                    self.message_types,
                    weights=[70 if t == "telemetry" else 20 if t == "location" else 8 if t == "heartbeat" else 2 for t in self.message_types]
                )[0]
                
                if self.send_message(sock, message_type):
                    self.sent_count += 1
                else:
                    self.errors += 1
                    if self.errors > 5:
                        break
                
                # Sleep until next message
                if self.running and (self.count == 0 or self.sent_count < self.count):
                    time.sleep(self.interval)
            
            sock.close()
            
        except ConnectionRefusedError:
            print_colored(f"[{self.device_id}] Connection refused to {self.host}:{self.port}", Colors.RED)
        except socket.timeout:
            print_colored(f"[{self.device_id}] Connection timeout", Colors.RED)
        except Exception as e:
            if self.verbose:
                print_colored(f"[{self.device_id}] Error: {e}", Colors.RED)
        
        elapsed = time.time() - start_time
        return {
            "device_id": self.device_id,
            "sent": self.sent_count,
            "errors": self.errors,
            "elapsed": elapsed,
        }
    
    def stop(self):
        """Stop the simulation."""
        self.running = False


def print_stats(results: List[Dict[str, Any]], start_time: float) -> None:
    """Print simulation statistics."""
    elapsed = time.time() - start_time
    total_sent = sum(r["sent"] for r in results)
    total_errors = sum(r["errors"] for r in results)
    
    print()
    print_colored("=" * 60, Colors.CYAN)
    print_colored("📊 SIMULATION STATISTICS", Colors.CYAN)
    print_colored("=" * 60, Colors.CYAN)
    print(f"  ⏱️  Duration:       {elapsed:.2f}s")
    print(f"  📤 Total messages: {total_sent}")
    print(f"  ❌ Total errors:   {total_errors}")
    print(f"  ⚡ Rate:           {total_sent/elapsed:.2f} msg/s")
    print()
    print_colored("Per-device breakdown:", Colors.YELLOW)
    for r in results:
        status = Colors.GREEN if r["errors"] == 0 else Colors.YELLOW if r["errors"] < 5 else Colors.RED
        print_colored(f"  • {r['device_id']}: {r['sent']} sent, {r['errors']} errors", status)
    print_colored("=" * 60, Colors.CYAN)


def main():
    parser = argparse.ArgumentParser(
        description="Simulate IoT devices sending data to the TCP server",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Simulate single device (default)
  %(prog)s

  # Simulate 10 devices with 2-second interval
  %(prog)s --devices 10 --interval 2

  # Send 100 messages from 5 devices, then exit
  %(prog)s --devices 5 --count 100 --interval 0.5

  # Simulate devices at specific location
  %(prog)s --devices 3 --lat -23.5505 --lng -46.6333

  # Enable verbose output for debugging
  %(prog)s --devices 5 --verbose

  # Only send location updates
  %(prog)s --types location --interval 5
        """
    )
    
    # Connection settings
    parser.add_argument(
        "--host",
        default="localhost",
        help="TCP server host (default: localhost)"
    )
    parser.add_argument(
        "--port",
        type=int,
        default=9281,
        help="TCP server port (default: 9281)"
    )
    
    # Device settings
    parser.add_argument(
        "--devices",
        type=int,
        default=1,
        help="Number of devices to simulate (default: 1)"
    )
    parser.add_argument(
        "--device-prefix",
        default="SIM",
        help="Device ID prefix (default: SIM)"
    )
    parser.add_argument(
        "--interval",
        type=float,
        default=5.0,
        help="Interval between messages in seconds (default: 5.0)"
    )
    parser.add_argument(
        "--count",
        type=int,
        default=0,
        help="Number of messages per device (0 = infinite, default: 0)"
    )
    
    # Message types
    parser.add_argument(
        "--types",
        nargs="+",
        choices=["telemetry", "location", "heartbeat", "alert"],
        default=["telemetry", "location", "heartbeat"],
        help="Message types to send (default: telemetry location heartbeat)"
    )
    
    # Location settings
    parser.add_argument(
        "--lat",
        type=float,
        default=-23.55,
        help="Base latitude (default: -23.55, São Paulo)"
    )
    parser.add_argument(
        "--lng",
        type=float,
        default=-46.65,
        help="Base longitude (default: -46.65, São Paulo)"
    )
    
    # Other options
    parser.add_argument(
        "--verbose", "-v",
        action="store_true",
        help="Enable verbose output"
    )
    parser.add_argument(
        "--threads",
        type=int,
        default=10,
        help="Max concurrent threads (default: 10)"
    )
    
    args = parser.parse_args()
    
    # Print header
    print()
    print_colored("=" * 60, Colors.HEADER)
    print_colored("🚀 Minefy TCP Device Simulator", Colors.HEADER)
    print_colored("=" * 60, Colors.HEADER)
    print(f"📡 Server:        {args.host}:{args.port}")
    print(f"🔧 Devices:       {args.devices}")
    print(f"🏷️  Device prefix: {args.device_prefix}")
    print(f"⏱️  Interval:      {args.interval}s")
    print(f"📊 Count:         {'infinite' if args.count == 0 else args.count}")
    print(f"📨 Types:         {', '.join(args.types)}")
    print(f"📍 Base location: ({args.lat}, {args.lng})")
    print_colored("=" * 60, Colors.HEADER)
    print()
    
    # Validate arguments
    if args.devices < 1:
        print_colored("Error: Must simulate at least 1 device", Colors.RED)
        sys.exit(1)
    
    if args.interval < 0.1:
        print_colored("Warning: Very low interval may cause performance issues", Colors.YELLOW)
    
    # Create device simulators
    simulators = []
    for i in range(args.devices):
        device_id = f"{args.device_prefix}-{i+1:04d}"
        simulator = DeviceSimulator(
            host=args.host,
            port=args.port,
            device_id=device_id,
            interval=args.interval,
            count=args.count,
            message_types=args.types,
            base_location={"lat": args.lat, "lng": args.lng},
            verbose=args.verbose
        )
        simulators.append(simulator)
    
    # Run simulations
    results = []
    start_time = time.time()
    
    try:
        print_colored(f"Starting {args.devices} device(s)... (Ctrl+C to stop)", Colors.CYAN)
        print()
        
        with ThreadPoolExecutor(max_workers=args.threads) as executor:
            # Submit all tasks
            futures = {executor.submit(sim.run): sim for sim in simulators}
            
            # Collect results as they complete
            for future in as_completed(futures):
                try:
                    result = future.result()
                    results.append(result)
                    if args.verbose:
                        print_colored(f"✅ {result['device_id']} finished: {result['sent']} messages", Colors.GREEN)
                except Exception as e:
                    if args.verbose:
                        print_colored(f"❌ Device failed: {e}", Colors.RED)
        
        # Print final statistics
        print_stats(results, start_time)
        
    except KeyboardInterrupt:
        print()
        print_colored("\n⏹️  Interrupted by user", Colors.YELLOW)
        
        # Stop all simulators
        for sim in simulators:
            sim.stop()
        
        # Print partial statistics
        print_stats(results, start_time)
        
        sys.exit(0)


if __name__ == "__main__":
    main()
