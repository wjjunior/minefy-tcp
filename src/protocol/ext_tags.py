"""GalileoSky extended tag definitions (2-byte tag IDs, accessed via 0xFE prefix).

Built incrementally from official GalileoSky documentation.
Unknown tags use generic fallback (log raw hex).
"""
from typing import Optional


EXTENDED_TAGS: dict[int, dict] = {
    # TPMS wheel sensors (0x0100-0x0121)
    0x0100: {"length": 3, "parser": "tpms_wheel", "key": "tpmsWheel", "nth": 0},
    0x0101: {"length": 3, "parser": "tpms_wheel", "key": "tpmsWheel", "nth": 1},
    # ... add more as needed from documentation

    # Temperature sensor extended values
    0x0180: {"length": 4, "parser": "temp_sensor_ext", "key": "tempSensorExt", "nth": 0},
    0x0181: {"length": 4, "parser": "temp_sensor_ext", "key": "tempSensorExt", "nth": 1},

    # Bluetooth sensors
    0x0300: {"length": 4, "parser": "bluetooth_sensor", "key": "bluetoothSensor", "nth": 0},
}


def get_ext_tag(tag_id: int) -> Optional[dict]:
    """Look up an extended tag by its 2-byte ID."""
    return EXTENDED_TAGS.get(tag_id)
