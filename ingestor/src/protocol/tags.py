"""GalileoSky standard tag definitions (1-byte tag IDs).

Built from official GalileoSky documentation:
https://base.galileosky.com/articles/#!en-documentation/user-manuals
"""

from typing import Optional


STANDARD_TAGS: dict[int, dict] = {
    0x01: {"length": 1, "parser": "hardware_version", "key": "hardwareVersion",
           "description": "Hardware version"},
    0x02: {"length": 1, "parser": "firmware_version", "key": "firmwareVersion",
           "description": "Firmware version"},
    0x03: {"length": 15, "parser": "imei", "key": "imei",
           "description": "IMEI"},
    0x04: {"length": 2, "parser": "device_identifier", "key": "deviceIdentifier",
           "description": "Device identifier"},
    0x10: {"length": 4, "parser": "archive_record_number", "key": "archiveRecordNumber",
           "description": "Archive record number"},
    0x20: {"length": 4, "parser": "datetime", "key": "dateTime",
           "description": "Date and time (Unix epoch)"},
    0x30: {"length": 9, "parser": "coordinates", "key": "geodata",
           "description": "Coordinates, satellites, correctness"},
    0x33: {"length": 4, "parser": "speed_direction", "key": "speed",
           "description": "Speed (km/h) and direction (degrees)"},
    0x34: {"length": 2, "parser": "elevation", "key": "elevation",
           "description": "Elevation in meters"},
    0x35: {"length": 1, "parser": "hdop", "key": "hdop",
           "description": "HDOP or error in meters"},
    0x40: {"length": 2, "parser": "main_status", "key": "output",
           "description": "Status of digital outputs"},
    0x41: {"length": 2, "parser": "main_status", "key": "input",
           "description": "Status of digital inputs"},
    0x42: {"length": 2, "parser": "default_le", "key": "powerSupplyVoltage",
           "description": "Power supply voltage (mV)"},
    0x43: {"length": 2, "parser": "default_le", "key": "batteryVoltage",
           "description": "Battery voltage (mV)"},
    0x44: {"length": 2, "parser": "default_le", "key": "deviceTemperature",
           "description": "Device temperature"},
    0x45: {"length": 4, "parser": "acceleration", "key": "accelerometer",
           "description": "Acceleration X/Y/Z"},
    0x46: {"length": 2, "parser": "default_le", "key": "outputAnalog0",
           "description": "Analog output 0"},
    0x47: {"length": 4, "parser": "eco_drive", "key": "ecoDrive",
           "description": "EcoDrive data"},
    0x48: {"length": 2, "parser": "default_le", "key": "statusExtended",
           "description": "Extended status"},
    0x50: {"length": 2, "parser": "input_voltage", "key": "inputVoltage",
           "description": "Analog input 0", "nth": 0},
    0x51: {"length": 2, "parser": "input_voltage", "key": "inputVoltage",
           "description": "Analog input 1", "nth": 1},
    0x52: {"length": 2, "parser": "input_voltage", "key": "inputVoltage",
           "description": "Analog input 2", "nth": 2},
    0x53: {"length": 2, "parser": "input_voltage", "key": "inputVoltage",
           "description": "Analog input 3", "nth": 3},
    0x54: {"length": 2, "parser": "input_voltage", "key": "inputVoltage",
           "description": "Analog input 4", "nth": 4},
    0x55: {"length": 2, "parser": "input_voltage", "key": "inputVoltage",
           "description": "Analog input 5", "nth": 5},
    0x58: {"length": 3, "parser": "rs485_fuel", "key": "rs485",
           "description": "RS485 fuel level sensor 0", "bit": 0, "tag_type": "rs485", "nth": 0},
    0x59: {"length": 3, "parser": "rs485_fuel", "key": "rs485",
           "description": "RS485 fuel level sensor 1", "bit": 1, "tag_type": "rs485", "nth": 1},
    0x5A: {"length": 3, "parser": "rs485_fuel", "key": "rs485",
           "description": "RS485 fuel level sensor 2", "bit": 2, "tag_type": "rs485", "nth": 2},
    0x5B: {"length": 68, "parser": "refrigeration", "key": "refrigeration",
           "description": "Refrigeration unit data"},
    0x5C: {"length": 68, "parser": "user_data", "key": "userData",
           "description": "User data array"},
    0x60: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 0", "nth": 0, "bit": 0},
    0x61: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 1", "nth": 1, "bit": 1},
    0x62: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 2", "nth": 2, "bit": 2},
    0x63: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 3", "nth": 3, "bit": 3},
    0x64: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 4", "nth": 4, "bit": 4},
    0x65: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 5", "nth": 5, "bit": 5},
    0x66: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 6", "nth": 6, "bit": 6},
    0x67: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 7", "nth": 7, "bit": 7},
    0x70: {"length": 4, "parser": "ibutton_key", "key": "iButton",
           "description": "iButton key 0", "bit": 0, "tag_type": "iButton"},
    0x71: {"length": 4, "parser": "ibutton_key", "key": "iButton",
           "description": "iButton key 1", "bit": 1, "tag_type": "iButton"},
    0x80: {"length": 3, "parser": "ds1923_sensor", "key": "ds1923",
           "description": "DS1923 sensor 0", "nth": 0},
    0x81: {"length": 3, "parser": "ds1923_sensor", "key": "ds1923",
           "description": "DS1923 sensor 1", "nth": 1},
    0x82: {"length": 3, "parser": "ds1923_sensor", "key": "ds1923",
           "description": "DS1923 sensor 2", "nth": 2},
    0x83: {"length": 3, "parser": "ds1923_sensor", "key": "ds1923",
           "description": "DS1923 sensor 3", "nth": 3},
    0x84: {"length": 3, "parser": "ds1923_sensor", "key": "ds1923",
           "description": "DS1923 sensor 4", "nth": 4},
    0x85: {"length": 3, "parser": "ds1923_sensor", "key": "ds1923",
           "description": "DS1923 sensor 5", "nth": 5},
    0x86: {"length": 3, "parser": "ds1923_sensor", "key": "ds1923",
           "description": "DS1923 sensor 6", "nth": 6},
    0x87: {"length": 3, "parser": "ds1923_sensor", "key": "ds1923",
           "description": "DS1923 sensor 7", "nth": 7},
    0x90: {"length": 4, "parser": "gps_satellite_info", "key": "GPS",
           "description": "GPS satellite information"},
    0x91: {"length": 4, "parser": "gps_satellite_info", "key": "GLONASS",
           "description": "GLONASS satellite information"},
    0xA0: {"length": 1, "parser": "reason_for_recording", "key": "reasonForRecording",
           "description": "Reason for recording archive point"},
    0xA1: {"length": 1, "parser": "expanded_device_status", "key": "expandedDeviceStatus",
           "description": "Expanded status of device"},
    0xB0: {"length": 2, "parser": "default_le", "key": "gpsMileage",
           "description": "GPS mileage (total)"},
    0xB3: {"length": 4, "parser": "gps_total_mileage", "key": "gpsMileage",
           "description": "GPS total mileage (meters)"},
    0xC0: {"length": 4, "parser": "can_a0", "key": "fuelUsed",
           "description": "CAN_A0: Fuel used since manufacturing", "bit": 0, "tag_type": "can"},
    0xC1: {"length": 4, "parser": "can_a1", "key": "canA1",
           "description": "CAN_A1: Fuel level, coolant temp, RPM", "bit": 1, "tag_type": "can"},
    0xC2: {"length": 4, "parser": "can_default", "key": "canA2",
           "description": "CAN_A2", "bit": 2, "tag_type": "can"},
    0xC3: {"length": 4, "parser": "can_default", "key": "canA3",
           "description": "CAN_A3", "bit": 3, "tag_type": "can"},
    0xC4: {"length": 1, "parser": "can_8bit_speed_reverse", "key": "can8bit",
           "description": "CAN8BITR0: Speed or reverse gear", "bit": 4, "tag_type": "can8"},
    0xC5: {"length": 1, "parser": "can_8bit_pto", "key": "can8bit",
           "description": "CAN8BITR1: PTO active", "bit": 5, "tag_type": "can8"},
    0xC6: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR2", "bit": 6, "tag_type": "can8"},
    0xC7: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR3", "bit": 7, "tag_type": "can8"},
    0xC8: {"length": 2, "parser": "can_16bit", "key": "can16bit",
           "description": "CAN16BITR0", "bit": 0, "tag_type": "can16"},
    0xC9: {"length": 2, "parser": "can_16bit", "key": "can16bit",
           "description": "CAN16BITR1", "bit": 1, "tag_type": "can16"},
    0xCA: {"length": 2, "parser": "can_16bit", "key": "can16bit",
           "description": "CAN16BITR2", "bit": 2, "tag_type": "can16"},
    0xCB: {"length": 2, "parser": "can_16bit", "key": "can16bit",
           "description": "CAN16BITR3", "bit": 3, "tag_type": "can16"},
    0xCC: {"length": 2, "parser": "can_16bit", "key": "can16bit",
           "description": "CAN16BITR4", "bit": 4, "tag_type": "can16"},
    0xD4: {"length": 4, "parser": "engine_operation_time", "key": "engineTime",
           "description": "CAN32BITR0: Engine operation time", "bit": 0, "tag_type": "can32"},
    0xD5: {"length": 4, "parser": "fuel_level_can_log", "key": "fuelLevel_CAN_LOG",
           "description": "CAN32BITR1: Fuel level from CAN-LOG", "bit": 1, "tag_type": "can32"},
    0xD6: {"length": 4, "parser": "can_b0", "key": "mileage",
           "description": "CAN_B0: Vehicle mileage", "bit": 16, "tag_type": "can"},
    0xD7: {"length": 4, "parser": "can_default", "key": "canB1",
           "description": "CAN_B1", "bit": 17, "tag_type": "can"},
    0xE0: {"length": 1, "parser": "device_status", "key": "deviceStatus",
           "description": "Status of device"},
    0xE1: {"length": 4, "parser": "eco_drive", "key": "geoforces",
           "description": "EcoDrive: acceleration, braking, cornering"},
    0xE2: {"length": 2, "parser": "milliseconds", "key": "milliseconds",
           "description": "Milliseconds"},
    0xE4: {"length": 1, "parser": "transmission_channel", "key": "transmissionChannel",
           "description": "Transmission channel"},
    0xE9: {"length": 4, "parser": "default_le", "key": "userData",
           "description": "User data"},
    0xEA: {"length": 68, "parser": "user_array", "key": "userArrayData",
           "description": "User tag array data", "variable": True},
    0xFE: {"length": 2, "parser": None, "key": "extended_indicator",
           "description": "Extended tags indicator (section start)"},
}


# Tag sizes that differ in compressed (0x08) packets vs TLV mode.
COMPRESSED_TAG_SIZES: dict[int, int] = {
    0x10: 2,   # Archive record number: 4 in TLV, 2 in compressed
    0x43: 1,   # Battery voltage: 2 in TLV, 1 in compressed
    0x45: 2,   # Acceleration/inputs: 4 in TLV, 2 in compressed
    0x5B: 7,   # Refrigeration: 68 in TLV, 7 in compressed
    0x5C: 7,   # User data array: 68 in TLV, 7 in compressed
    0xEA: 16,  # User tag array: 68 in TLV, 16 in compressed
}


def get_tag(tag_id: int) -> Optional[dict]:
    """Look up a standard tag by its 1-byte ID."""
    return STANDARD_TAGS.get(tag_id)


def get_compressed_tag_size(tag_id: int) -> Optional[int]:
    """Get the tag data size for compressed packet mode.

    Some tags have different sizes in compressed vs TLV mode.
    Returns None if tag is unknown.
    """
    if tag_id in COMPRESSED_TAG_SIZES:
        return COMPRESSED_TAG_SIZES[tag_id]
    tag = STANDARD_TAGS.get(tag_id)
    if tag is None:
        return None
    return tag["length"]
