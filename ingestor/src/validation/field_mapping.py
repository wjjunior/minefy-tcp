"""Field mapping between local Galileosky parser and Flespi parameter names."""

from __future__ import annotations

from typing import Any


FIELD_MAPPING: list[dict[str, Any]] = [
    # Identity & time
    {"tag": 0x03, "local": "imei", "flespi": "ident", "conversion": None, "tolerance": "exact"},
    {"tag": 0x20, "local": "dateTime", "flespi": "timestamp", "conversion": "datetime_to_epoch", "tolerance": 1},
    # GPS
    {"tag": 0x30, "local": "latitude", "flespi": "position.latitude", "conversion": None, "tolerance": 0.00001},
    {"tag": 0x30, "local": "longitude", "flespi": "position.longitude", "conversion": None, "tolerance": 0.00001},
    {"tag": 0x30, "local": "satellites", "flespi": "position.satellites", "conversion": None, "tolerance": "exact"},
    {"tag": 0x30, "local": "gps_valid", "flespi": "position.valid", "conversion": None, "tolerance": "exact"},
    {"tag": 0x33, "local": "speed", "flespi": "position.speed", "conversion": None, "tolerance": 0.1},
    {"tag": 0x33, "local": "direction", "flespi": "position.direction", "conversion": None, "tolerance": 0.1},
    {"tag": 0x34, "local": "elevation", "flespi": "position.altitude", "conversion": None, "tolerance": 1},
    {"tag": 0x35, "local": "hdop", "flespi": "position.hdop", "conversion": None, "tolerance": 0.1},
    # Power (default_le tags)
    {"tag": 0x42, "local": "value", "flespi": "external.powersource.voltage", "conversion": "mv_to_v", "tolerance": 0.01},
    {"tag": 0x43, "local": "value", "flespi": "battery.voltage", "conversion": "mv_to_v", "tolerance": 0.01},
    {"tag": 0x44, "local": "value", "flespi": "device.temperature", "conversion": None, "tolerance": 0.1},
    # Acceleration (nested)
    {"tag": 0x45, "local": "accelerometer.x", "flespi": "x.acceleration", "conversion": None, "tolerance": 0.01},
    {"tag": 0x45, "local": "accelerometer.y", "flespi": "y.acceleration", "conversion": None, "tolerance": 0.01},
    {"tag": 0x45, "local": "accelerometer.z", "flespi": "z.acceleration", "conversion": None, "tolerance": 0.01},
    # CAN bus
    {"tag": 0xC0, "local": "fuelUsed", "flespi": "can.fuel.consumed", "conversion": None, "tolerance": 0.1},
    {"tag": 0xC1, "local": "fuelLevel", "flespi": "can.fuel.level", "conversion": None, "tolerance": 0.1},
    {"tag": 0xC1, "local": "coolantTemperature", "flespi": "can.engine.temperature", "conversion": None, "tolerance": 0.1},
    {"tag": 0xC1, "local": "engineSpeed", "flespi": "can.engine.rpm", "conversion": None, "tolerance": 1},
    {"tag": 0xD4, "local": "engine_time_hours", "flespi": "can.engine.motorhours", "conversion": None, "tolerance": 0.01},
    {"tag": 0xD5, "local": "fuel_level_liters", "flespi": "can.fuel.level", "conversion": None, "tolerance": 0.1},
    {"tag": 0xD6, "local": "mileage", "flespi": "can.vehicle.mileage", "conversion": None, "tolerance": 0.1},
    {"tag": 0xB3, "local": "gpsMileage", "flespi": "vehicle.mileage", "conversion": None, "tolerance": 0.1},
    # Digital I/O
    {"tag": 0x40, "local": "value", "flespi": "dout", "conversion": "binary_to_int", "tolerance": "exact"},
    {"tag": 0x41, "local": "value", "flespi": "din", "conversion": "binary_to_int", "tolerance": "exact"},
    # Analog inputs
    {"tag": 0x50, "local": "voltage_mV", "flespi": "ain1", "conversion": "mv_to_v", "tolerance": 0.01},
    {"tag": 0x51, "local": "voltage_mV", "flespi": "ain2", "conversion": "mv_to_v", "tolerance": 0.01},
    {"tag": 0x52, "local": "voltage_mV", "flespi": "ain3", "conversion": "mv_to_v", "tolerance": 0.01},
    {"tag": 0x53, "local": "voltage_mV", "flespi": "ain4", "conversion": "mv_to_v", "tolerance": 0.01},
    {"tag": 0x54, "local": "voltage_mV", "flespi": "ain5", "conversion": "mv_to_v", "tolerance": 0.01},
    {"tag": 0x55, "local": "voltage_mV", "flespi": "ain6", "conversion": "mv_to_v", "tolerance": 0.01},
    # Satellite info
    {"tag": 0x90, "local": "numberOfVisible", "flespi": "gps.visible.satellites", "conversion": None, "tolerance": "exact"},
    {"tag": 0x90, "local": "snrSignalNoiseAverage", "flespi": "gps.average.snr", "conversion": None, "tolerance": 0.1},
    # User data
    {"tag": 0xEA, "local": "user_array_raw", "flespi": "user.data.hex", "conversion": "list_int_to_hex", "tolerance": "exact"},
]


def extract_local_value(record: dict, field_path: str) -> Any | None:
    """Extract a value from a local parsed record, supporting dotted paths."""
    parts = field_path.split(".")
    current = record
    for part in parts:
        if not isinstance(current, dict) or part not in current:
            return None
        current = current[part]
    return current


def extract_flespi_value(msg: dict, field_name: str) -> Any | None:
    """Extract a value from a Flespi message (flat dotted keys)."""
    return msg.get(field_name)


def convert_value(value: Any, conversion: str | None) -> Any:
    """Apply a conversion function to a local value before comparison."""
    if conversion is None or value is None:
        return value
    if conversion == "mv_to_v":
        return value / 1000
    if conversion == "binary_to_int":
        return int(value, 2)
    if conversion == "datetime_to_epoch":
        if hasattr(value, "timestamp"):
            return value.timestamp()
        return value
    if conversion == "list_int_to_hex":
        import struct
        raw = b"".join(struct.pack("<I", v) for v in value)
        return raw.hex()
    return value


def values_match(local: Any, flespi: Any, tolerance: Any) -> bool:
    """Compare two values with the given tolerance."""
    if local is None or flespi is None:
        return local is None and flespi is None
    if tolerance == "exact":
        return local == flespi
    try:
        return abs(float(local) - float(flespi)) <= float(tolerance)
    except (TypeError, ValueError):
        return local == flespi
