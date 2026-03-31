"""GalileoSky tag definitions (standard 1-byte and extended 2-byte IDs).

Built from official GalileoSky protocol specification.
Reference: docs/galileosky-protocol.md and galileosky-protocol.pdf
"""

from typing import Optional


# ---------------------------------------------------------------------------
# Standard tags (1-byte IDs, used in both Main 0x01 and Compressed 0x08)
# ---------------------------------------------------------------------------

STANDARD_TAGS: dict[int, dict] = {
    # --- Identity & metadata ---
    0x01: {"length": 1, "parser": "hardware_version", "key": "hardwareVersion",
           "description": "Hardware version"},
    0x02: {"length": 1, "parser": "firmware_version", "key": "firmwareVersion",
           "description": "Firmware version"},
    0x03: {"length": 15, "parser": "imei", "key": "imei",
           "description": "IMEI"},
    0x04: {"length": 2, "parser": "device_identifier", "key": "deviceIdentifier",
           "description": "Device identifier"},

    # --- Archive & timing ---
    0x10: {"length": 4, "parser": "archive_record_number", "key": "archiveRecordNumber",
           "description": "Archive record number"},
    0x11: {"length": 4, "parser": "default_le", "key": "currentArchiveRecord",
           "description": "Number of current record in archive"},
    0x20: {"length": 4, "parser": "datetime", "key": "dateTime",
           "description": "Date and time (Unix epoch)"},
    0x21: {"length": 2, "parser": "milliseconds", "key": "milliseconds",
           "description": "Milliseconds (complements date/time)"},

    # --- GPS / navigation ---
    0x30: {"length": 9, "parser": "coordinates", "key": "geodata",
           "description": "Coordinates, satellites, correctness"},
    0x33: {"length": 4, "parser": "speed_direction", "key": "speed",
           "description": "Speed (km/h) and direction (degrees)"},
    0x34: {"length": 2, "parser": "elevation", "key": "elevation",
           "description": "Elevation in meters"},
    0x35: {"length": 1, "parser": "hdop", "key": "hdop",
           "description": "HDOP or error in meters"},
    0x36: {"length": 1, "parser": "default_le", "key": "pdop",
           "description": "PDOP (Position Dilution of Precision)"},

    # --- Device status & power ---
    0x40: {"length": 2, "parser": "main_status", "key": "output",
           "description": "Status of device"},
    0x41: {"length": 2, "parser": "main_status", "key": "input",
           "description": "Supply voltage, mV"},
    0x42: {"length": 2, "parser": "default_le", "key": "powerSupplyVoltage",
           "description": "Battery voltage, mV"},
    0x43: {"length": 2, "parser": "default_le", "key": "batteryVoltage",
           "description": "Inside temperature, C"},
    0x44: {"length": 2, "parser": "default_le", "key": "deviceTemperature",
           "description": "Acceleration (legacy devices <=5.1)"},
    0x45: {"length": 4, "parser": "acceleration", "key": "accelerometer",
           "description": "Status of outputs"},
    0x46: {"length": 2, "parser": "default_le", "key": "outputAnalog0",
           "description": "Status of inputs"},
    0x47: {"length": 4, "parser": "eco_drive", "key": "ecoDrive",
           "description": "EcoDrive and driving style determination"},
    0x48: {"length": 2, "parser": "default_le", "key": "statusExtended",
           "description": "Expanded status of device"},
    0x49: {"length": 2, "parser": "default_le", "key": "statusExtended2",
           "description": "Transmission channel / Extended status 2"},

    # --- Analog inputs (0x50-0x57) ---
    0x50: {"length": 2, "parser": "input_voltage", "key": "inputVoltage",
           "description": "Input 0 (voltage/pulses/freq)", "nth": 0},
    0x51: {"length": 2, "parser": "input_voltage", "key": "inputVoltage",
           "description": "Input 1 (voltage/pulses/freq)", "nth": 1},
    0x52: {"length": 2, "parser": "input_voltage", "key": "inputVoltage",
           "description": "Input 2 (voltage/pulses/freq)", "nth": 2},
    0x53: {"length": 2, "parser": "input_voltage", "key": "inputVoltage",
           "description": "Input 3 (voltage/pulses/freq)", "nth": 3},
    0x54: {"length": 2, "parser": "input_voltage", "key": "inputVoltage",
           "description": "Input 4 (voltage/pulses/freq)", "nth": 4},
    0x55: {"length": 2, "parser": "input_voltage", "key": "inputVoltage",
           "description": "Input 5 (voltage/pulses/freq)", "nth": 5},
    0x56: {"length": 2, "parser": "input_voltage", "key": "inputVoltage",
           "description": "Input 6 (voltage/pulses/freq)", "nth": 6},
    0x57: {"length": 2, "parser": "input_voltage", "key": "inputVoltage",
           "description": "Input 7 (voltage/pulses/freq)", "nth": 7},

    # --- RS232 ports ---
    0x58: {"length": 2, "parser": "default_le", "key": "rs232port0",
           "description": "RS232 port 0"},
    0x59: {"length": 2, "parser": "default_le", "key": "rs232port1",
           "description": "RS232 port 1"},

    # --- Special data tags ---
    0x5A: {"length": 3, "parser": "rs485_fuel", "key": "rs485",
           "description": "RS485 fuel level sensor / REP-500", "bit": 2, "tag_type": "rs485", "nth": 2},
    0x5B: {"length": 68, "parser": "refrigeration", "key": "refrigeration",
           "description": "Refrigeration unit data"},
    0x5C: {"length": 68, "parser": "user_data", "key": "userData",
           "description": "PressurePro tires pressure monitoring"},
    0x5D: {"length": 3, "parser": "default_le", "key": "dosimeter",
           "description": "DBG-S11D dosimeter data"},

    # --- RS485 fuel level sensors (0x60-0x6F) ---
    0x60: {"length": 2, "parser": "default_le", "key": "rs485fuel",
           "description": "RS485 fuel level 0", "nth": 0},
    0x61: {"length": 2, "parser": "default_le", "key": "rs485fuel",
           "description": "RS485 fuel level 1", "nth": 1},
    0x62: {"length": 2, "parser": "default_le", "key": "rs485fuel",
           "description": "RS485 fuel level 2", "nth": 2},
    0x63: {"length": 3, "parser": "rs485_fuel", "key": "rs485fuelTemp",
           "description": "RS485 fuel level+temp 3", "nth": 3},
    0x64: {"length": 3, "parser": "rs485_fuel", "key": "rs485fuelTemp",
           "description": "RS485 fuel level+temp 4", "nth": 4},
    0x65: {"length": 3, "parser": "rs485_fuel", "key": "rs485fuelTemp",
           "description": "RS485 fuel level+temp 5", "nth": 5},
    0x66: {"length": 3, "parser": "rs485_fuel", "key": "rs485fuelTemp",
           "description": "RS485 fuel level+temp 6", "nth": 6},
    0x67: {"length": 3, "parser": "rs485_fuel", "key": "rs485fuelTemp",
           "description": "RS485 fuel level+temp 7", "nth": 7},
    0x68: {"length": 3, "parser": "rs485_fuel", "key": "rs485fuelTemp",
           "description": "RS485 fuel level+temp 8", "nth": 8},
    0x69: {"length": 3, "parser": "rs485_fuel", "key": "rs485fuelTemp",
           "description": "RS485 fuel level+temp 9", "nth": 9},
    0x6A: {"length": 3, "parser": "rs485_fuel", "key": "rs485fuelTemp",
           "description": "RS485 fuel level+temp 10", "nth": 10},
    0x6B: {"length": 3, "parser": "rs485_fuel", "key": "rs485fuelTemp",
           "description": "RS485 fuel level+temp 11", "nth": 11},
    0x6C: {"length": 3, "parser": "rs485_fuel", "key": "rs485fuelTemp",
           "description": "RS485 fuel level+temp 12", "nth": 12},
    0x6D: {"length": 3, "parser": "rs485_fuel", "key": "rs485fuelTemp",
           "description": "RS485 fuel level+temp 13", "nth": 13},
    0x6E: {"length": 3, "parser": "rs485_fuel", "key": "rs485fuelTemp",
           "description": "RS485 fuel level+temp 14", "nth": 14},
    0x6F: {"length": 3, "parser": "rs485_fuel", "key": "rs485fuelTemp",
           "description": "RS485 fuel level+temp 15", "nth": 15},

    # --- Thermometers (0x70-0x77) ---
    0x70: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 0", "nth": 0, "bit": 0},
    0x71: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 1", "nth": 1, "bit": 1},
    0x72: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 2", "nth": 2, "bit": 2},
    0x73: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 3", "nth": 3, "bit": 3},
    0x74: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 4", "nth": 4, "bit": 4},
    0x75: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 5", "nth": 5, "bit": 5},
    0x76: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 6", "nth": 6, "bit": 6},
    0x77: {"length": 2, "parser": "thermometer", "key": "temperature",
           "description": "Thermometer 7", "nth": 7, "bit": 7},

    # --- Additional inputs (0x78-0x7D) ---
    0x78: {"length": 2, "parser": "default_le", "key": "input8",
           "description": "Input 8 (voltage/pulses/freq)"},
    0x79: {"length": 2, "parser": "default_le", "key": "input9",
           "description": "Input 9 (voltage/pulses/freq)"},
    0x7A: {"length": 2, "parser": "default_le", "key": "input10",
           "description": "Input 10 (voltage/pulses/freq)"},
    0x7B: {"length": 2, "parser": "default_le", "key": "input11",
           "description": "Input 11 (voltage/pulses/freq)"},
    0x7C: {"length": 2, "parser": "default_le", "key": "input12",
           "description": "Input 12 (voltage/pulses/freq)"},
    0x7D: {"length": 2, "parser": "default_le", "key": "input13",
           "description": "Input 13 (voltage/pulses/freq)"},

    # --- DS1923 humidity/temperature sensors (0x80-0x87) ---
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

    # --- RS232/RS485 extended data (0x88-0x8C) ---
    0x88: {"length": 1, "parser": "default_le", "key": "rs232ext0",
           "description": "RS232 extended data 0"},
    0x89: {"length": 1, "parser": "default_le", "key": "rs232ext1",
           "description": "RS232 extended data 1"},
    0x8A: {"length": 1, "parser": "default_le", "key": "rs485fuelTemp0",
           "description": "RS485 fuel temp 0"},
    0x8B: {"length": 1, "parser": "default_le", "key": "rs485fuelTemp1",
           "description": "RS485 fuel temp 1"},
    0x8C: {"length": 1, "parser": "default_le", "key": "rs485fuelTemp2",
           "description": "RS485 fuel temp 2"},

    # --- iButton / satellite info (0x90-0x91) ---
    0x90: {"length": 4, "parser": "gps_satellite_info", "key": "GPS",
           "description": "iButton key ID / GPS satellite info"},
    0x91: {"length": 4, "parser": "gps_satellite_info", "key": "GLONASS",
           "description": "GLONASS satellite information"},

    # --- CAN8BIT registers (0xA0-0xAF) ---
    0xA0: {"length": 1, "parser": "default_le", "key": "can8bitR15",
           "description": "CAN8BITR15"},
    0xA1: {"length": 1, "parser": "default_le", "key": "can8bitR16",
           "description": "CAN8BITR16"},
    0xA2: {"length": 1, "parser": "default_le", "key": "can8bitR17",
           "description": "CAN8BITR17"},
    0xA3: {"length": 1, "parser": "default_le", "key": "can8bitR18",
           "description": "CAN8BITR18"},
    0xA4: {"length": 1, "parser": "default_le", "key": "can8bitR19",
           "description": "CAN8BITR19"},
    0xA5: {"length": 1, "parser": "default_le", "key": "can8bitR20",
           "description": "CAN8BITR20"},
    0xA6: {"length": 1, "parser": "default_le", "key": "can8bitR21",
           "description": "CAN8BITR21"},
    0xA7: {"length": 1, "parser": "default_le", "key": "can8bitR22",
           "description": "CAN8BITR22"},
    0xA8: {"length": 1, "parser": "default_le", "key": "can8bitR23",
           "description": "CAN8BITR23"},
    0xA9: {"length": 1, "parser": "default_le", "key": "can8bitR24",
           "description": "CAN8BITR24"},
    0xAA: {"length": 1, "parser": "default_le", "key": "can8bitR25",
           "description": "CAN8BITR25"},
    0xAB: {"length": 1, "parser": "default_le", "key": "can8bitR26",
           "description": "CAN8BITR26"},
    0xAC: {"length": 1, "parser": "default_le", "key": "can8bitR27",
           "description": "CAN8BITR27"},
    0xAD: {"length": 1, "parser": "default_le", "key": "can8bitR28",
           "description": "CAN8BITR28"},
    0xAE: {"length": 1, "parser": "default_le", "key": "can8bitR29",
           "description": "CAN8BITR29"},
    0xAF: {"length": 1, "parser": "default_le", "key": "can8bitR30",
           "description": "CAN8BITR30"},

    # --- CAN16BIT registers (0xB0-0xB9) ---
    0xB0: {"length": 2, "parser": "default_le", "key": "can16bitR5",
           "description": "CAN16BITR5"},
    0xB1: {"length": 2, "parser": "default_le", "key": "can16bitR6",
           "description": "CAN16BITR6"},
    0xB2: {"length": 2, "parser": "default_le", "key": "can16bitR7",
           "description": "CAN16BITR7"},
    0xB3: {"length": 2, "parser": "default_le", "key": "can16bitR8",
           "description": "CAN16BITR8"},
    0xB4: {"length": 2, "parser": "default_le", "key": "can16bitR9",
           "description": "CAN16BITR9"},
    0xB5: {"length": 2, "parser": "default_le", "key": "can16bitR10",
           "description": "CAN16BITR10"},
    0xB6: {"length": 2, "parser": "default_le", "key": "can16bitR11",
           "description": "CAN16BITR11"},
    0xB7: {"length": 2, "parser": "default_le", "key": "can16bitR12",
           "description": "CAN16BITR12"},
    0xB8: {"length": 2, "parser": "default_le", "key": "can16bitR13",
           "description": "CAN16BITR13"},
    0xB9: {"length": 2, "parser": "default_le", "key": "can16bitR14",
           "description": "CAN16BITR14"},

    # --- CAN bus data (0xC0-0xCB) ---
    0xC0: {"length": 4, "parser": "can_a0", "key": "fuelUsed",
           "description": "CAN_A0: Fuel used since manufacturing", "bit": 0, "tag_type": "can"},
    0xC1: {"length": 4, "parser": "can_a1", "key": "canA1",
           "description": "CAN_A1: Fuel level, coolant temp, RPM", "bit": 1, "tag_type": "can"},
    0xC2: {"length": 4, "parser": "can_default", "key": "canA2",
           "description": "CAN_B0: Vehicle mileage", "bit": 2, "tag_type": "can"},
    0xC3: {"length": 4, "parser": "can_default", "key": "canA3",
           "description": "CAN_B1", "bit": 3, "tag_type": "can"},
    0xC4: {"length": 1, "parser": "can_8bit_speed_reverse", "key": "can8bit",
           "description": "CAN8BITR0: Speed or reverse gear", "bit": 4, "tag_type": "can8"},
    0xC5: {"length": 1, "parser": "can_8bit_pto", "key": "can8bit",
           "description": "CAN8BITR1: PTO active", "bit": 5, "tag_type": "can8"},
    0xC6: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR2", "bit": 6, "tag_type": "can8"},
    0xC7: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR3", "bit": 7, "tag_type": "can8"},
    0xC8: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR4", "bit": 4, "tag_type": "can8"},
    0xC9: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR5", "bit": 5, "tag_type": "can8"},
    0xCA: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR6", "bit": 6, "tag_type": "can8"},
    0xCB: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR7", "bit": 7, "tag_type": "can8"},
    0xCC: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR8", "bit": 8, "tag_type": "can8"},

    # --- CAN8BIT registers (0xCD-0xD3) ---
    0xCD: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR9", "bit": 9, "tag_type": "can8"},
    0xCE: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR10", "bit": 10, "tag_type": "can8"},
    0xCF: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR11", "bit": 11, "tag_type": "can8"},
    0xD0: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR12", "bit": 12, "tag_type": "can8"},
    0xD1: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR13", "bit": 13, "tag_type": "can8"},
    0xD2: {"length": 1, "parser": "can_default", "key": "can8bit",
           "description": "CAN8BITR14", "bit": 14, "tag_type": "can8"},
    0xD3: {"length": 4, "parser": "can_default", "key": "iButton2",
           "description": "Second iButton key ID"},

    # --- CAN32BIT / engine / mileage (0xD4-0xDF) ---
    0xD4: {"length": 4, "parser": "engine_operation_time", "key": "engineTime",
           "description": "CAN32BITR0: Engine operation time", "bit": 0, "tag_type": "can32"},
    0xD5: {"length": 1, "parser": "default_le", "key": "iButtonState",
           "description": "iButton keys state"},
    0xD6: {"length": 2, "parser": "default_le", "key": "can16bitR0",
           "description": "CAN16BITR0 / axle load 1"},
    0xD7: {"length": 2, "parser": "default_le", "key": "can16bitR1",
           "description": "CAN16BITR1 / axle load 2"},
    0xD8: {"length": 2, "parser": "default_le", "key": "can16bitR2",
           "description": "CAN16BITR2 / axle load 3"},
    0xD9: {"length": 2, "parser": "default_le", "key": "can16bitR3",
           "description": "CAN16BITR3 / axle load 4"},
    0xDA: {"length": 2, "parser": "default_le", "key": "can16bitR4",
           "description": "CAN16BITR4 / axle load 5"},
    0xDB: {"length": 4, "parser": "can_default", "key": "can32bitR9",
           "description": "CAN32BITR1: Engine operation time"},
    0xDC: {"length": 4, "parser": "can_default", "key": "can32bitR10",
           "description": "CAN32BITR2: CAN-LOG fuel level"},
    0xDD: {"length": 4, "parser": "can_default", "key": "can32bitR11",
           "description": "CAN32BITR3: CAN-LOG user prefix"},
    0xDE: {"length": 4, "parser": "can_default", "key": "can32bitR12",
           "description": "CAN32BITR4: CAN-LOG user prefix"},
    0xDF: {"length": 4, "parser": "can_default", "key": "can32bitR13",
           "description": "CAN32BITR5: CAN-LOG user prefix"},

    # --- Device status / EcoDrive / user data (0xE0-0xE9) ---
    0xE0: {"length": 1, "parser": "device_status", "key": "deviceStatus",
           "description": "Status of device"},
    0xE1: {"length": 4, "parser": "eco_drive", "key": "geoforces",
           "description": "EcoDrive: acceleration, braking, cornering"},
    0xE2: {"length": 2, "parser": "milliseconds", "key": "milliseconds",
           "description": "Milliseconds (also User data 0 on some devices)"},
    0xE3: {"length": 4, "parser": "default_le", "key": "userData1",
           "description": "User data 1"},
    0xE4: {"length": 4, "parser": "default_le", "key": "userData2",
           "description": "User data 2"},
    0xE5: {"length": 4, "parser": "default_le", "key": "userData3",
           "description": "User data 3"},
    0xE6: {"length": 4, "parser": "default_le", "key": "userData4",
           "description": "User data 4"},
    0xE7: {"length": 4, "parser": "default_le", "key": "userData5",
           "description": "User data 5"},
    0xE8: {"length": 4, "parser": "default_le", "key": "userData6",
           "description": "User data 6"},
    0xE9: {"length": 4, "parser": "default_le", "key": "userData7",
           "description": "User data 7"},

    # --- UserArray & extended indicator ---
    0xEA: {"length": 68, "parser": "user_array", "key": "userArrayData",
           "description": "User tag array data", "variable": True},

    # --- CAN32BIT registers (0xF0-0xF9) ---
    0xF0: {"length": 4, "parser": "default_le", "key": "can32bitR5",
           "description": "CAN32BITR5"},
    0xF1: {"length": 4, "parser": "default_le", "key": "can32bitR6",
           "description": "CAN32BITR6"},
    0xF2: {"length": 4, "parser": "default_le", "key": "can32bitR7",
           "description": "CAN32BITR7"},
    0xF3: {"length": 4, "parser": "default_le", "key": "can32bitR8",
           "description": "CAN32BITR8"},
    0xF4: {"length": 4, "parser": "default_le", "key": "can32bitR9b",
           "description": "CAN32BITR9"},
    0xF5: {"length": 4, "parser": "default_le", "key": "can32bitR10b",
           "description": "CAN32BITR10"},
    0xF6: {"length": 4, "parser": "default_le", "key": "can32bitR11b",
           "description": "CAN32BITR11"},
    0xF7: {"length": 4, "parser": "default_le", "key": "can32bitR12b",
           "description": "CAN32BITR12"},
    0xF8: {"length": 4, "parser": "default_le", "key": "can32bitR13b",
           "description": "CAN32BITR13"},
    0xF9: {"length": 4, "parser": "default_le", "key": "can32bitR14",
           "description": "CAN32BITR14"},

    # --- Extended tags indicator (must be last in tag order) ---
    0xFE: {"length": 2, "parser": None, "key": "extended_indicator",
           "description": "Extended tags indicator (section start)"},
}


# ---------------------------------------------------------------------------
# Extended tags (2-byte IDs, appear inside 0xFE section)
# ---------------------------------------------------------------------------

EXTENDED_TAGS: dict[int, dict] = {}

# Modbus tags 0-31 (0x0001-0x0020), 4 bytes each
for _i in range(32):
    EXTENDED_TAGS[0x0001 + _i] = {
        "length": 4, "parser": "default_le",
        "key": f"modbus{_i}", "description": f"Modbus {_i}",
    }

# Bluetooth tags 0-63 (0x0021-0x0060), 4 bytes each
for _i in range(64):
    EXTENDED_TAGS[0x0021 + _i] = {
        "length": 4, "parser": "default_le",
        "key": f"bluetooth{_i}", "description": f"Bluetooth {_i}",
    }

# Modbus tags 32-63 (0x0061-0x0080), 4 bytes each
for _i in range(32):
    EXTENDED_TAGS[0x0061 + _i] = {
        "length": 4, "parser": "default_le",
        "key": f"modbus{32 + _i}", "description": f"Modbus {32 + _i}",
    }

# Cellular info
EXTENDED_TAGS[0x0081] = {"length": 2, "parser": "default_le",
                         "key": "cellCID", "description": "Cell identifier (CID)"}
EXTENDED_TAGS[0x0082] = {"length": 2, "parser": "default_le",
                         "key": "cellLAC", "description": "Local area code (LAC)"}
EXTENDED_TAGS[0x0083] = {"length": 2, "parser": "default_le",
                         "key": "cellMCC", "description": "Country code (MCC)"}
EXTENDED_TAGS[0x0084] = {"length": 2, "parser": "default_le",
                         "key": "cellMNC", "description": "Operator code (MNC)"}
EXTENDED_TAGS[0x0085] = {"length": 1, "parser": "default_le",
                         "key": "rssi", "description": "RSSI"}

# Temperature sensor extended values 0-7 (0x0086-0x008D), 4 bytes each
for _i in range(8):
    EXTENDED_TAGS[0x0086 + _i] = {
        "length": 4, "parser": "default_le",
        "key": f"tempSensorExt{_i}", "description": f"Temperature sensor extended {_i}",
    }

# Satellite info (extended)
EXTENDED_TAGS[0x008E] = {"length": 4, "parser": "gps_satellite_info",
                         "key": "extGPS", "description": "GPS satellite info (extended)"}
EXTENDED_TAGS[0x008F] = {"length": 4, "parser": "default_le",
                         "key": "extGLONASS", "description": "GLONASS satellite info (extended)"}
EXTENDED_TAGS[0x0090] = {"length": 4, "parser": "default_le",
                         "key": "extBAIDOU", "description": "BAIDOU satellite info (extended)"}
EXTENDED_TAGS[0x0091] = {"length": 4, "parser": "default_le",
                         "key": "extGALILEO", "description": "GALILEO satellite info (extended)"}

# SIM info
EXTENDED_TAGS[0x0092] = {"length": 15, "parser": "default_le",
                         "key": "simIMSI", "description": "Active SIM IMSI"}
EXTENDED_TAGS[0x0093] = {"length": 1, "parser": "default_le",
                         "key": "simSlot", "description": "Currently used SIM card slot"}
EXTENDED_TAGS[0x0094] = {"length": 20, "parser": "default_le",
                         "key": "simCCID", "description": "Active SIM CCID"}

# WiFi / GSM / Network status
EXTENDED_TAGS[0x00A4] = {"length": 1, "parser": "default_le",
                         "key": "wifiStatus", "description": "Modem WiFi status"}
EXTENDED_TAGS[0x00A5] = {"length": 1, "parser": "default_le",
                         "key": "wifiErrorCode", "description": "Current WiFi error code"}
EXTENDED_TAGS[0x00A6] = {"length": 1, "parser": "default_le",
                         "key": "gsmModemStatus", "description": "GSM modem status"}
EXTENDED_TAGS[0x00A7] = {"length": 1, "parser": "default_le",
                         "key": "networkRegStatus", "description": "Network registration status"}
EXTENDED_TAGS[0x00A8] = {"length": 1, "parser": "default_le",
                         "key": "gprsStatus", "description": "GPRS status"}
EXTENDED_TAGS[0x00A9] = {"length": 4, "parser": "default_le",
                         "key": "freeRAM", "description": "Amount of free RAM (bytes)"}

# Archive status
EXTENDED_TAGS[0x00AB] = {"length": 12, "parser": "default_le",
                         "key": "archiveStatus", "description": "Status of records in archive"}
EXTENDED_TAGS[0x00AC] = {"length": 4, "parser": "default_le",
                         "key": "lastArchiveRecord", "description": "Last record number in archive"}

# MAC addresses
EXTENDED_TAGS[0x00AD] = {"length": 6, "parser": "default_le",
                         "key": "macWiFi", "description": "MAC address WiFi"}
EXTENDED_TAGS[0x00AE] = {"length": 6, "parser": "default_le",
                         "key": "macBLE", "description": "MAC address BLE"}
EXTENDED_TAGS[0x00AF] = {"length": 14, "parser": "default_le",
                         "key": "selfDiagnostics", "description": "Self-troubleshooting"}

# Signal / SD card
EXTENDED_TAGS[0x00B0] = {"length": 1, "parser": "default_le",
                         "key": "totalMeanSNR", "description": "Total mean SNR"}
EXTENDED_TAGS[0x00B1] = {"length": 1, "parser": "default_le",
                         "key": "sdCardStatus", "description": "SD card status"}
EXTENDED_TAGS[0x00B2] = {"length": 1, "parser": "default_le",
                         "key": "sdCardErrors", "description": "SD card errors"}
EXTENDED_TAGS[0x00B3] = {"length": 12, "parser": "default_le",
                         "key": "collectorArchiveStatus", "description": "Collector archive status"}

# Client MAC addresses
EXTENDED_TAGS[0x00B4] = {"length": 6, "parser": "default_le",
                         "key": "clientMAC1", "description": "Client MAC address 1"}
EXTENDED_TAGS[0x00B5] = {"length": 6, "parser": "default_le",
                         "key": "clientMAC2", "description": "Client MAC address 2"}
EXTENDED_TAGS[0x00B6] = {"length": 6, "parser": "default_le",
                         "key": "clientMAC3", "description": "Client MAC address 3"}

# TPMS wheel tags 0-33 (0x00D9-0x00FA), 3 bytes each
for _i in range(34):
    EXTENDED_TAGS[0x00D9 + _i] = {
        "length": 3, "parser": "default_le",
        "key": f"tpmsWheel{_i}", "description": f"TPMS wheel tag {_i}",
    }

# Misc extended tags
EXTENDED_TAGS[0x00FC] = {"length": 1, "parser": "default_le",
                         "key": "recordingReason", "description": "Reason for recording archive point"}
EXTENDED_TAGS[0x00FD] = {"length": 8, "parser": "default_le",
                         "key": "iButton64", "description": "iButton64 tag"}
EXTENDED_TAGS[0x00FE] = {"length": 8, "parser": "default_le",
                         "key": "iButton64_2", "description": "iButton64 2 tag"}

# Clean up loop variable
del _i


# ---------------------------------------------------------------------------
# Compressed packet size overrides
# ---------------------------------------------------------------------------

# Tag sizes that differ in compressed (0x08) packets vs TLV mode.
COMPRESSED_TAG_SIZES: dict[int, int] = {
    0x10: 2,   # Archive record number: 4 in TLV, 2 in compressed
    0x45: 2,   # Acceleration/inputs: 4 in TLV, 2 in compressed
    0x5B: 7,   # Refrigeration: 68 in TLV, 7 in compressed (auto-calibrated to 6 on some devices)
    0x5C: 7,   # User data array: 68 in TLV, 7 in compressed
    0xEA: 16,  # User tag array: 68 in TLV, 16 in compressed
}


# ---------------------------------------------------------------------------
# Lookup functions
# ---------------------------------------------------------------------------

def get_tag(tag_id: int) -> Optional[dict]:
    """Look up a standard tag by its 1-byte ID."""
    return STANDARD_TAGS.get(tag_id)


def get_extended_tag(tag_id: int) -> Optional[dict]:
    """Look up an extended tag by its 2-byte ID."""
    return EXTENDED_TAGS.get(tag_id)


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
