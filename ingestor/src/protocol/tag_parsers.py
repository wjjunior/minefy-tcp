"""GalileoSky tag value parsers.

Each function takes raw bytes and returns a dict of parsed values.
These are pure functions with no I/O.
"""
import logging
import struct
from datetime import datetime, timezone
from typing import Any, Callable, Optional

logger = logging.getLogger(__name__)


# --- Limits for value validation ---
LIMITS = {
    "coolant_temp": (-30, 150),
    "engine_speed": (0, 6999),
    "fuel_level": (-5, 105),
    "speed": (0, 250),
}


def _clamp(value: float, limits: tuple[float, float]) -> float:
    return max(limits[0], min(limits[1], value))


# --- Device info parsers ---

def parse_hardware_version(data: bytes) -> dict:
    return {"hardwareVersion": data[0]}


def parse_firmware_version(data: bytes) -> dict:
    return {"firmwareVersion": data[0]}


def parse_imei(data: bytes) -> dict:
    # Keep only ASCII digits — IMEI is always exactly 15 decimal digits
    imei = "".join(chr(b) for b in data if 0x30 <= b <= 0x39)
    if len(imei) != 15:
        return {"imei": None}
    return {"imei": imei}


def parse_device_identifier(data: bytes) -> dict:
    return {"deviceIdentifier": struct.unpack_from("<H", data)[0]}


def parse_archive_record_number(data: bytes) -> dict:
    if len(data) == 2:
        return {"archiveRecordNumber": struct.unpack_from("<H", data)[0]}
    return {"archiveRecordNumber": struct.unpack_from("<I", data)[0]}


# --- Core telemetry parsers ---

def parse_datetime(data: bytes) -> dict:
    seconds = struct.unpack_from("<I", data)[0]
    # Reject timestamps before 2020 or after 2030 (garbage/padding data)
    if seconds < 1577836800 or seconds > 1893456000:
        return {}
    dt = datetime.fromtimestamp(seconds, tz=timezone.utc)
    return {"dateTime": dt}


def parse_coordinates(data: bytes) -> dict:
    satellites = data[0] & 0x0F
    correctness = (data[0] >> 4) & 0x0F
    latitude = struct.unpack_from("<i", data, 1)[0] / 1_000_000
    longitude = struct.unpack_from("<i", data, 5)[0] / 1_000_000
    return {
        "satellites": satellites,
        "gps_valid": correctness == 0,
        "latitude": latitude,
        "longitude": longitude,
    }


def parse_speed_direction(data: bytes) -> dict:
    speed_raw, direction_raw = struct.unpack_from("<HH", data)
    return {
        "speed": round(speed_raw / 10, 1),
        "direction": round(direction_raw / 10, 1),
    }


def parse_elevation(data: bytes) -> dict:
    return {"elevation": struct.unpack_from("<H", data)[0]}


def parse_hdop(data: bytes) -> dict:
    return {"hdop": round(data[0] / 10, 1)}


# --- CAN bus parsers ---

def parse_can_a0(data: bytes) -> dict:
    """CAN_A0: Fuel used since manufacturing (liters, divide by 2)."""
    value = struct.unpack_from("<I", data)[0]
    return {"fuelUsed": round(value / 2, 1)}


def parse_can_a1(data: bytes) -> dict:
    """CAN_A1: Fuel level %, coolant temp C, engine RPM.

    Per protocol spec (little-endian):
      byte 0: fuel level, multiply by 0.4
      byte 1: coolant temperature, subtract 40
      bytes 2-3: engine speed (LE uint16), multiply by 0.125
    """
    fuel_level = round(data[0] * 0.4, 1)
    coolant_temp = data[1] - 40
    engine_rpm = round(struct.unpack_from("<H", data, 2)[0] * 0.125)
    return {
        "fuelLevel": fuel_level,
        "coolantTemperature": coolant_temp,
        "engineSpeed": engine_rpm,
    }


def parse_can_b0(data: bytes) -> dict:
    """CAN_B0: Vehicle mileage (multiply by 5, then /1000 for km)."""
    value = struct.unpack_from("<I", data)[0]
    mileage_km = round(value * 5 / 1000, 2)
    return {"mileage": mileage_km}


def parse_can_8bit_speed_reverse(data: bytes) -> dict:
    """CAN8BITR0: Speed or reverse gear (1 byte).

    Bit 7: reverse gear indicator (1 = engaged).
    Bits 0-6: speed in km/h (0-127).
    """
    raw = data[0]
    reverse = bool(raw & 0x80)
    speed = raw & 0x7F
    return {
        "reverse_gear": reverse,
        "can_speed": _clamp(float(speed), LIMITS["speed"]),
    }


def parse_can_8bit_pto(data: bytes) -> dict:
    """CAN8BITR1: PTO (Power Take-Off) status (1 byte).

    0 = inactive, non-zero = active.
    """
    return {"pto_active": data[0] != 0}


def parse_can_16bit(data: bytes) -> dict:
    """CAN16BITRx: Generic 16-bit CAN register (2 bytes LE unsigned)."""
    value = struct.unpack_from("<H", data)[0]
    return {"value": value}


def parse_engine_operation_time(data: bytes) -> dict:
    """CAN32BITR0: Engine operation time (4 bytes LE unsigned).

    Value in seconds. Also returns hours for convenience.
    """
    seconds = struct.unpack_from("<I", data)[0]
    return {
        "engine_time_seconds": seconds,
        "engine_time_hours": round(seconds / 3600, 2),
    }


def parse_fuel_level_can_log(data: bytes) -> dict:
    """CAN32BITR1: Fuel level from CAN-LOG (4 bytes LE unsigned).

    Value in 0.5L increments — divide by 2 for liters.
    """
    raw = struct.unpack_from("<I", data)[0]
    return {"fuel_level_liters": round(raw / 2, 1)}


# --- Sensor parsers ---

def parse_eco_drive(data: bytes) -> dict:
    """EcoDrive: acceleration, braking, cornering (each byte / 100 = g)."""
    return {
        "eco_accel": round(data[0] / 100, 2),
        "eco_brake": round(data[1] / 100, 2),
        "eco_cornering": round(data[2] / 100, 2),
    }


def parse_acceleration(data: bytes) -> dict:
    """Acceleration X/Y/Z from 4 bytes (30 bits: 3 groups of 10 bits).

    In compressed mode, may receive 2 bytes (input statuses bitfield).
    """
    if len(data) == 2:
        value = struct.unpack_from("<H", data)[0]
        return {"inputStatuses": format(value, "016b")}
    value = struct.unpack_from("<I", data)[0]
    # Remove top 2 bits, split remaining 30 bits into 3 groups of 10
    z_raw = (value >> 20) & 0x3FF
    y_raw = (value >> 10) & 0x3FF
    x_raw = value & 0x3FF
    scale = 186
    zero = 512
    return {
        "accelerometer": {
            "x": round((x_raw - zero) / scale, 2),
            "y": round((y_raw - zero) / scale, 2),
            "z": round((z_raw - zero) / scale, 2),
        }
    }


def parse_default_le(data: bytes) -> dict:
    """Generic LE unsigned int parser. Returns raw int value."""
    if len(data) == 1:
        return {"value": data[0]}
    elif len(data) == 2:
        return {"value": struct.unpack_from("<H", data)[0]}
    elif len(data) == 4:
        return {"value": struct.unpack_from("<I", data)[0]}
    return {"value": int.from_bytes(data, "little")}


def parse_main_status(data: bytes) -> dict:
    """Digital I/O status as binary string."""
    value = struct.unpack_from("<H", data)[0]
    return {"value": format(value, "016b")}


def parse_gps_total_mileage(data: bytes) -> dict:
    value = struct.unpack_from("<I", data)[0]
    return {"gpsMileage": round(value / 1000, 2)}


def parse_gps_satellite_info(data: bytes) -> dict:
    return {
        "numberOfVisible": data[0],
        "numberOfUsed": data[1],
        "snrSignalNoiseAverage": data[2],
        "snrMax": data[3],
    }


def parse_device_status(data: bytes) -> dict:
    return {"deviceStatus": format(data[0], "08b")}


def parse_milliseconds(data: bytes) -> dict:
    return {"milliseconds": struct.unpack_from("<H", data)[0]}


def parse_input_voltage(data: bytes) -> dict:
    return {"voltage_mV": struct.unpack_from("<H", data)[0]}


def parse_thermometer(data: bytes) -> dict:
    identifier = data[0]
    temp_raw = data[1]
    temperature = temp_raw if temp_raw < 128 else temp_raw - 256
    disconnected = identifier == 127 and temperature == -128
    return {
        "identifier": identifier,
        "temperature": None if disconnected else temperature,
    }


# Validation limits for UserArray fields
_GEOFENCE_ID_MAX = 255  # device geofence IDs are small integers (spec: 0-6)
_UNIX_TS_MIN = 1577836800  # 2020-01-01
_UNIX_TS_MAX = 1893456000  # 2030-01-01
_DURATION_MAX = 604800  # 7 days in seconds — generous upper bound for cycle times


def _is_valid_user_array(values: list[int]) -> bool:
    """Check if raw uint32 values look like real mining cycle data.

    Returns False when the device sends garbage (e.g. a debug string like
    "Variaveis: %d." encoded as uint32 LE) instead of actual values.
    """
    if not values:
        return False
    # Position 0: geofence_id must be a small integer
    if values[0] > _GEOFENCE_ID_MAX:
        return False
    # Position 1: cycle_start must be a valid unix timestamp (if non-zero)
    if len(values) >= 2 and values[1] > 0:
        if values[1] < _UNIX_TS_MIN or values[1] > _UNIX_TS_MAX:
            return False
    # Position 2: stopped_time must be a reasonable duration
    if len(values) >= 3 and values[2] > _DURATION_MAX:
        return False
    # Position 3: moving_time must be a reasonable duration
    if len(values) >= 4 and values[3] > _DURATION_MAX:
        return False
    return True


def parse_user_array(data: bytes) -> dict:
    """Parse UserArray (tag 0xEA) — mining cycle data.

    Up to 17 uint32 LE values (68 bytes max, 16 bytes in compressed mode).
    First 5 positions per client spec:
      [0] geofence_id    — 0 = outside any geofence, 1+ = specific geofence
      [1] cycle_start    — Unix time when truck entered the geofence
      [2] stopped_time   — seconds stopped (waiting/queue)
      [3] moving_time    — seconds moving (driving within geofence)
      [4] cycle_end      — Unix time when truck left the geofence

    Note: compressed packets (0x08) only carry 16 bytes = 4 values (positions 0-3).
    Position 4 (cycle_end) is only available in main packets (0x01).
    """
    result: dict[str, Any] = {}
    num_values = len(data) // 4
    values = [struct.unpack_from("<I", data, i * 4)[0] for i in range(num_values)]

    # --- DEBUG: temporary logging for userArray investigation ---
    logger.info(
        "parse_user_array raw: hex=%s values=%s valid=%s",
        data.hex(), values, _is_valid_user_array(values),
    )

    result["user_array_raw"] = values

    if not _is_valid_user_array(values):
        logger.warning(
            "UserArray rejected (garbage data): values=%s hex=%s",
            values, data.hex(),
        )
        return result

    if len(values) >= 1:
        result["geofence_id"] = values[0]
    if len(values) >= 2 and values[1] > 0:
        result["cycle_start_at"] = datetime.fromtimestamp(values[1], tz=timezone.utc)
    if len(values) >= 3:
        result["stopped_time_secs"] = values[2]
    if len(values) >= 4:
        result["moving_time_secs"] = values[3]
    if len(values) >= 5 and values[4] > 0:
        result["cycle_end_at"] = datetime.fromtimestamp(values[4], tz=timezone.utc)

    return result


def parse_generic_fallback(data: bytes) -> dict:
    """Fallback for unknown tags: return raw hex."""
    return {"raw_hex": data.hex()}


# --- Dispatcher ---

_PARSER_MAP: dict[str, Callable[[bytes], dict]] = {
    "hardware_version": parse_hardware_version,
    "firmware_version": parse_firmware_version,
    "imei": parse_imei,
    "device_identifier": parse_device_identifier,
    "archive_record_number": parse_archive_record_number,
    "datetime": parse_datetime,
    "coordinates": parse_coordinates,
    "speed_direction": parse_speed_direction,
    "elevation": parse_elevation,
    "hdop": parse_hdop,
    "can_a0": parse_can_a0,
    "can_a1": parse_can_a1,
    "can_b0": parse_can_b0,
    "can_8bit_speed_reverse": parse_can_8bit_speed_reverse,
    "can_8bit_pto": parse_can_8bit_pto,
    "can_16bit": parse_can_16bit,
    "can_default": parse_default_le,
    "engine_operation_time": parse_engine_operation_time,
    "fuel_level_can_log": parse_fuel_level_can_log,
    "eco_drive": parse_eco_drive,
    "acceleration": parse_acceleration,
    "default_le": parse_default_le,
    "main_status": parse_main_status,
    "gps_total_mileage": parse_gps_total_mileage,
    "gps_satellite_info": parse_gps_satellite_info,
    "device_status": parse_device_status,
    "milliseconds": parse_milliseconds,
    "input_voltage": parse_input_voltage,
    "thermometer": parse_thermometer,
    "user_array": parse_user_array,
}


def dispatch_tag(parser_name: str, data: bytes, tag_meta: dict) -> dict:
    """Dispatch to the appropriate parser function by name.

    When a generic parser returns {"value": X} and tag_meta has a "key",
    the result is remapped to {key: X} so tags with the same parser
    don't overwrite each other in the record dict.
    """
    parser = _PARSER_MAP.get(parser_name, parse_generic_fallback)
    result = parser(data)

    key = tag_meta.get("key")
    if key and "value" in result and len(result) == 1:
        return {key: result["value"]}

    return result
