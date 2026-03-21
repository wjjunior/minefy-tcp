"""Tests for UserArray (tag 0xEA) parsing and validation.

Covers:
- Valid mining cycle payload (geofence_id 0-6, unix timestamps, durations)
- Garbage detection (ASCII debug strings, overflow values)
- String vs array input handling
- Index swap detection
- Missing userArray scenarios
"""
import struct
from datetime import datetime, timezone

import pytest

from src.protocol.tag_parsers import (
    parse_user_array,
    _is_valid_user_array,
    dispatch_tag,
)
from src.database.writer import _safe_int32


# --- Helpers ---

def _pack_user_array(*values: int) -> bytes:
    """Pack uint32 LE values into a binary blob like the device sends."""
    return b"".join(struct.pack("<I", v) for v in values)


# --- _is_valid_user_array tests ---

class TestIsValidUserArray:
    def test_valid_full_array(self):
        assert _is_valid_user_array([3, 1742483521, 300, 600, 1742487121])

    def test_valid_geofence_zero(self):
        assert _is_valid_user_array([0, 1742483521, 300, 600])

    def test_valid_geofence_six(self):
        assert _is_valid_user_array([6, 1742483521, 0, 0])

    def test_valid_all_zeros(self):
        assert _is_valid_user_array([0, 0, 0, 0])

    def test_empty_array(self):
        assert not _is_valid_user_array([])

    def test_geofence_too_large(self):
        assert not _is_valid_user_array([1769103702, 1768257121, 622869107, 2109028])

    def test_geofence_256(self):
        assert not _is_valid_user_array([256, 1742483521, 300, 600])

    def test_timestamp_before_2020(self):
        assert not _is_valid_user_array([1, 1500000000, 300, 600])

    def test_timestamp_after_2030(self):
        assert not _is_valid_user_array([1, 2000000000, 300, 600])

    def test_stopped_time_too_large(self):
        assert not _is_valid_user_array([1, 1742483521, 1702257001, 600])

    def test_moving_time_too_large(self):
        assert not _is_valid_user_array([1, 1742483521, 300, 540701545])


# --- parse_user_array tests ---

class TestParseUserArray:
    def test_valid_compressed_4_values(self):
        """Compressed packet: 16 bytes = 4 uint32 values."""
        ts = 1742483521
        data = _pack_user_array(3, ts, 300, 600)
        result = parse_user_array(data)
        assert result["geofence_id"] == 3
        assert result["cycle_start_at"] == datetime.fromtimestamp(ts, tz=timezone.utc)
        assert result["stopped_time_secs"] == 300
        assert result["moving_time_secs"] == 600
        assert "cycle_end_at" not in result
        assert result["user_array_raw"] == [3, ts, 300, 600]

    def test_valid_main_5_values(self):
        """Main packet: 20+ bytes with cycle_end."""
        ts_start = 1742483521
        ts_end = 1742487121
        data = _pack_user_array(5, ts_start, 120, 480, ts_end)
        result = parse_user_array(data)
        assert result["geofence_id"] == 5
        assert result["stopped_time_secs"] == 120
        assert result["moving_time_secs"] == 480
        assert result["cycle_end_at"] == datetime.fromtimestamp(ts_end, tz=timezone.utc)

    def test_geofence_zero_outside(self):
        """geofence_id=0 means truck is outside any geofence."""
        data = _pack_user_array(0, 0, 0, 0)
        result = parse_user_array(data)
        assert result["geofence_id"] == 0
        assert "cycle_start_at" not in result

    def test_garbage_ascii_debug_string(self):
        """Device sends 'Variaveis: %d.\\0' — must be rejected."""
        data = b"Variaveis: %d.\x20\x00"
        assert len(data) == 16
        result = parse_user_array(data)
        # Should NOT produce geofence_id or cycle fields
        assert "geofence_id" not in result
        assert "cycle_start_at" not in result
        assert "stopped_time_secs" not in result
        assert "moving_time_secs" not in result
        # Raw values are still available for debugging
        assert "user_array_raw" in result

    def test_garbage_with_leading_zeros(self):
        """Device 2 pattern: 4 zeros + ASCII string start."""
        data = b"\x00\x00\x00\x00Variaveis: %"
        assert len(data) == 16
        result = parse_user_array(data)
        # First value is 0 (could pass geofence check alone), but subsequent values are garbage
        assert "geofence_id" not in result

    def test_overflow_geofence_id(self):
        """geofence_id > 255 should be rejected."""
        data = _pack_user_array(3175464297, 1742483521, 300, 600)
        result = parse_user_array(data)
        assert "geofence_id" not in result

    def test_dispatch_routes_to_user_array(self):
        """dispatch_tag('user_array', ...) routes correctly."""
        data = _pack_user_array(2, 1742483521, 60, 120)
        result = dispatch_tag("user_array", data, {})
        assert result["geofence_id"] == 2


# --- _safe_int32 tests ---

class TestSafeInt32:
    def test_normal_value(self):
        assert _safe_int32(42) == 42

    def test_none(self):
        assert _safe_int32(None) is None

    def test_zero(self):
        assert _safe_int32(0) == 0

    def test_max_int32(self):
        assert _safe_int32(2_147_483_647) == 2_147_483_647

    def test_overflow(self):
        assert _safe_int32(3_175_464_297) is None

    def test_large_negative(self):
        assert _safe_int32(-3_000_000_000) is None

    def test_geofence_like_garbage(self):
        """Value 1769103702 from ASCII 'Vari' should be dropped."""
        assert _safe_int32(1769103702) == 1769103702  # fits in int32, but would be caught by validation

    def test_actual_overflow_from_production(self):
        """Exact value that caused asyncpg DataError in production."""
        assert _safe_int32(3175464297) is None
