import struct
from datetime import datetime, timezone

from src.protocol.tag_parsers import (
    parse_coordinates,
    parse_datetime,
    parse_elevation,
    parse_hdop,
    parse_imei,
    parse_speed_direction,
    parse_hardware_version,
    parse_firmware_version,
    parse_device_identifier,
    parse_archive_record_number,
    parse_can_a0,
    parse_can_a1,
    parse_can_b0,
    parse_can_8bit_speed_reverse,
    parse_can_8bit_pto,
    parse_can_16bit,
    parse_engine_operation_time,
    parse_fuel_level_can_log,
    parse_eco_drive,
    dispatch_tag,
)


def test_parse_imei():
    """IMEI '867959035419043' encoded as ASCII hex."""
    imei_ascii = "867959035419043"
    data = imei_ascii.encode("ascii")
    assert len(data) == 15
    result = parse_imei(data)
    assert result["imei"] == "867959035419043"


def test_parse_datetime():
    """Unix timestamp 1704067200 = 2024-01-01 00:00:00 UTC."""
    ts = 1704067200
    data = struct.pack("<I", ts)
    result = parse_datetime(data)
    assert result["dateTime"] == datetime(2024, 1, 1, 0, 0, 0, tzinfo=timezone.utc)


def test_parse_coordinates():
    """Known GPS coordinates: lat=-23.550520, lon=-46.633308."""
    lat_raw = int(-23.550520 * 1_000_000)
    lon_raw = int(-46.633308 * 1_000_000)
    # byte0: satellites=8, correctness=0 (valid) => 0x08
    byte0 = (0 << 4) | 8
    data = bytes([byte0]) + struct.pack("<i", lat_raw) + struct.pack("<i", lon_raw)
    result = parse_coordinates(data)
    assert result["satellites"] == 8
    assert result["gps_valid"] is True
    assert abs(result["latitude"] - (-23.550520)) < 0.000001
    assert abs(result["longitude"] - (-46.633308)) < 0.000001


def test_parse_speed_direction():
    """Speed 85.5 km/h, direction 180.0 degrees."""
    speed_raw = int(85.5 * 10)  # 855
    direction_raw = int(180.0 * 10)  # 1800
    data = struct.pack("<HH", speed_raw, direction_raw)
    result = parse_speed_direction(data)
    assert result["speed"] == 85.5
    assert result["direction"] == 180.0


def test_parse_elevation():
    """Elevation 523 meters."""
    data = struct.pack("<H", 523)
    result = parse_elevation(data)
    assert result["elevation"] == 523


def test_parse_hdop():
    """HDOP 1.2 (value 12, divided by 10)."""
    data = bytes([12])
    result = parse_hdop(data)
    assert result["hdop"] == 1.2


def test_parse_can_a1():
    """CAN_A1: spec example FA 72 50 25 → fuel=100%, coolant=74C, rpm=1194."""
    # Per protocol spec: "FA 72 50 25. Fuel level: 100%. Temperature 74C. Engine speed: 1194 rpm"
    # byte 0: fuel = 0xFA = 250 × 0.4 = 100%
    # byte 1: coolant = 0x72 = 114 - 40 = 74°C
    # bytes 2-3: rpm = LE uint16(50 25) = 0x2550 = 9552 × 0.125 = 1194
    data = bytes([0xFA, 0x72, 0x50, 0x25])
    result = parse_can_a1(data)
    assert abs(result["fuelLevel"] - 100.0) < 0.1
    assert result["coolantTemperature"] == 74
    assert result["engineSpeed"] == 1194


def test_parse_eco_drive():
    """EcoDrive: accel=0.15g, brake=0.08g, corner=0.12g."""
    data = bytes([15, 8, 12, 5])
    result = parse_eco_drive(data)
    assert result["eco_accel"] == 0.15
    assert result["eco_brake"] == 0.08
    assert result["eco_cornering"] == 0.12


def test_parse_coordinates_invalid_gps():
    """When correctness != 0, gps_valid should be False."""
    lat_raw = int(-23.550520 * 1_000_000)
    lon_raw = int(-46.633308 * 1_000_000)
    # correctness=1 (invalid), satellites=5
    byte0 = (1 << 4) | 5
    data = bytes([byte0]) + struct.pack("<i", lat_raw) + struct.pack("<i", lon_raw)
    result = parse_coordinates(data)
    assert result["gps_valid"] is False
    assert result["satellites"] == 5


def test_parse_elevation_zero():
    """Elevation of 0 meters."""
    data = struct.pack("<H", 0)
    result = parse_elevation(data)
    assert result["elevation"] == 0


def test_parse_elevation_max():
    """Elevation at max uint16 value."""
    data = struct.pack("<H", 65535)
    result = parse_elevation(data)
    assert result["elevation"] == 65535


def test_parse_hdop_zero():
    """HDOP of 0."""
    data = bytes([0])
    result = parse_hdop(data)
    assert result["hdop"] == 0.0


def test_parse_can_8bit_speed_reverse_forward():
    """CAN8BITR0: speed=60 km/h, reverse=False."""
    data = bytes([60])  # 0x3C — bit 7 clear, speed=60
    result = parse_can_8bit_speed_reverse(data)
    assert result["reverse_gear"] is False
    assert result["can_speed"] == 60.0


def test_parse_can_8bit_speed_reverse_engaged():
    """CAN8BITR0: speed=5 km/h, reverse=True."""
    data = bytes([0x85])  # bit 7 set (reverse), speed = 0x05 = 5
    result = parse_can_8bit_speed_reverse(data)
    assert result["reverse_gear"] is True
    assert result["can_speed"] == 5.0


def test_parse_can_8bit_pto_active():
    """CAN8BITR1: PTO active."""
    data = bytes([1])
    result = parse_can_8bit_pto(data)
    assert result["pto_active"] is True


def test_parse_can_8bit_pto_inactive():
    """CAN8BITR1: PTO inactive."""
    data = bytes([0])
    result = parse_can_8bit_pto(data)
    assert result["pto_active"] is False


def test_parse_can_16bit():
    """CAN16BITRx: generic 16-bit LE value."""
    data = struct.pack("<H", 4500)
    result = parse_can_16bit(data)
    assert result["value"] == 4500


def test_parse_can_16bit_zero():
    """CAN16BITRx: zero value."""
    data = struct.pack("<H", 0)
    result = parse_can_16bit(data)
    assert result["value"] == 0


def test_parse_engine_operation_time():
    """CAN32BITR0: engine time 36000 seconds = 10 hours."""
    data = struct.pack("<I", 36000)
    result = parse_engine_operation_time(data)
    assert result["engine_time_seconds"] == 36000
    assert result["engine_time_hours"] == 10.0


def test_parse_engine_operation_time_large():
    """CAN32BITR0: engine time 360000 seconds = 100 hours."""
    data = struct.pack("<I", 360000)
    result = parse_engine_operation_time(data)
    assert result["engine_time_seconds"] == 360000
    assert result["engine_time_hours"] == 100.0


def test_parse_fuel_level_can_log():
    """CAN32BITR1: fuel level 150 raw = 75.0 liters."""
    data = struct.pack("<I", 150)
    result = parse_fuel_level_can_log(data)
    assert result["fuel_level_liters"] == 75.0


def test_parse_fuel_level_can_log_zero():
    """CAN32BITR1: empty tank."""
    data = struct.pack("<I", 0)
    result = parse_fuel_level_can_log(data)
    assert result["fuel_level_liters"] == 0.0


def test_dispatch_can_parsers():
    """dispatch_tag routes to new CAN parsers correctly."""
    # Test speed/reverse dispatch
    result = dispatch_tag("can_8bit_speed_reverse", bytes([60]), {})
    assert result["can_speed"] == 60.0

    # Test engine time dispatch
    data = struct.pack("<I", 7200)
    result = dispatch_tag("engine_operation_time", data, {})
    assert result["engine_time_seconds"] == 7200


def test_dispatch_tag_by_parser_name():
    """dispatch_tag routes to the correct parser function by name."""
    imei_data = "867959035419043".encode("ascii")
    result = dispatch_tag("imei", imei_data, {})
    assert result["imei"] == "867959035419043"
