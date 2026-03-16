# Flespi Parser Validation — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a temporary validation layer that mirrors raw TCP packets to Flespi and compares parsed results field-by-field to identify parser divergences.

**Architecture:** FlespiValidator mirrors raw bytes via TCP to a Flespi Galileosky channel, polls their REST API for parsed messages, compares against local parser output, and stores divergences in a dedicated database table. Feature-flagged via `FLESPI_VALIDATION_ENABLED`.

**Tech Stack:** Python 3.12, asyncio, aiohttp, SQLAlchemy 2.0 (async), PostgreSQL, pytest

**Spec:** `docs/superpowers/specs/2026-03-16-flespi-parser-validation-design.md`

---

## Chunk 1: Configuration, Dependencies, and Database Model

### Task 1: Add aiohttp dependency

**Files:**
- Modify: `ingestor/pyproject.toml`

- [ ] **Step 1: Add aiohttp to dependencies**

In `ingestor/pyproject.toml`, add `"aiohttp>=3.9"` to the `dependencies` list:

```toml
dependencies = [
    "sqlalchemy[asyncio]>=2.0",
    "asyncpg>=0.29",
    "crcmod>=1.7",
    "alembic>=1.13",
    "python-dotenv>=1.0",
    "geoalchemy2>=0.15",
    "redis>=5.0",
    "aiohttp>=3.9",
]
```

- [ ] **Step 2: Install**

Run: `cd /Users/wagnerjunior/Workdir/minefy/minefy-tcp/ingestor && pip install -e ".[dev]"`
Expected: Success, aiohttp installed

- [ ] **Step 3: Commit**

```bash
git add ingestor/pyproject.toml
git commit -m "chore: add aiohttp dependency for Flespi validation"
```

---

### Task 2: Add FLESPI_* config fields

**Files:**
- Modify: `ingestor/src/config.py`

- [ ] **Step 1: Add Flespi config fields to Config dataclass**

Add these fields after the existing `redis_url` field in `ingestor/src/config.py`:

```python
    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")

    # Flespi validation (temporary — remove when parser converges)
    flespi_validation_enabled: bool = os.getenv("FLESPI_VALIDATION_ENABLED", "false").lower() == "true"
    flespi_token: str = os.getenv("FLESPI_TOKEN", "")
    flespi_channel_id: int = int(os.getenv("FLESPI_CHANNEL_ID", "0"))
    flespi_channel_host: str = os.getenv("FLESPI_CHANNEL_HOST", "")
    flespi_channel_port: int = int(os.getenv("FLESPI_CHANNEL_PORT", "0"))
    flespi_poll_delay: float = float(os.getenv("FLESPI_POLL_DELAY", "1.0"))
    flespi_poll_max_retries: int = int(os.getenv("FLESPI_POLL_MAX_RETRIES", "3"))
```

- [ ] **Step 2: Verify import works**

Run: `cd /Users/wagnerjunior/Workdir/minefy/minefy-tcp/ingestor && python -c "from src.config import config; print(config.flespi_validation_enabled)"`
Expected: `False`

- [ ] **Step 3: Commit**

```bash
git add ingestor/src/config.py
git commit -m "feat: add FLESPI_* configuration fields"
```

---

### Task 3: Add ParserDivergence database model

**Files:**
- Modify: `ingestor/src/database/models.py`

- [ ] **Step 1: Add ParserDivergence model**

Add at the end of `ingestor/src/database/models.py`, after the last model class. Note: add `Index` to the existing `sqlalchemy` import block:

```python
from sqlalchemy import (
    # ... existing imports ...
    Index,
)

# ---------------------------------------------------------------------------
# Parser Divergence (temporary — Flespi validation)
# ---------------------------------------------------------------------------

class ParserDivergence(Base):
    """Stores divergences between local parser and Flespi parser output.
    Temporary table — remove when parser converges with Flespi.
    """
    __tablename__ = "parser_divergences"

    __table_args__ = (
        Index("idx_divergences_imei_ts", "device_imei", "detected_at"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    detected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    device_imei: Mapped[str] = mapped_column(String(15), nullable=False, index=True)
    packet_timestamp: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    divergence_type: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    field_local: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    field_flespi: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    value_local: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    value_flespi: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    raw_packet: Mapped[Optional[bytes]] = mapped_column(LargeBinary, nullable=True)
    local_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    flespi_message: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
```

- [ ] **Step 2: Verify model loads**

Run: `cd /Users/wagnerjunior/Workdir/minefy/minefy-tcp/ingestor && python -c "from src.database.models import ParserDivergence; print(ParserDivergence.__tablename__)"`
Expected: `parser_divergences`

- [ ] **Step 3: Commit**

```bash
git add ingestor/src/database/models.py
git commit -m "feat: add ParserDivergence model for Flespi validation"
```

---

## Chunk 2: Field Mapping and Conversion Functions

### Task 4: Create field_mapping module with tests

**Files:**
- Create: `ingestor/src/validation/__init__.py`
- Create: `ingestor/src/validation/field_mapping.py`
- Create: `ingestor/tests/test_field_mapping.py`

- [ ] **Step 1: Create validation package**

Create `ingestor/src/validation/__init__.py` as empty file.

- [ ] **Step 2: Write failing tests for field mapping**

Create `ingestor/tests/test_field_mapping.py`:

```python
from src.config import Config
from src.validation.field_mapping import (
    FIELD_MAPPING,
    extract_local_value,
    extract_flespi_value,
    convert_value,
    values_match,
)


def test_field_mapping_has_entries():
    """Mapping should contain all core fields from the spec."""
    assert len(FIELD_MAPPING) > 20


def test_extract_local_value_flat():
    """Extract a flat field like 'latitude'."""
    record = {"latitude": -23.55, "longitude": -46.63}
    assert extract_local_value(record, "latitude") == -23.55


def test_extract_local_value_nested():
    """Extract nested field like 'accelerometer.x'."""
    record = {"accelerometer": {"x": 0.1, "y": -0.2, "z": 0.98}}
    assert extract_local_value(record, "accelerometer.x") == 0.1


def test_extract_local_value_missing():
    """Missing field returns None."""
    record = {"latitude": -23.55}
    assert extract_local_value(record, "speed") is None


def test_extract_flespi_value_flat():
    """Extract flat Flespi field."""
    msg = {"position.latitude": -23.55, "ident": "867959035419043"}
    assert extract_flespi_value(msg, "ident") == "867959035419043"


def test_extract_flespi_value_dotted():
    """Flespi uses dot-separated keys at the top level."""
    msg = {"position.latitude": -23.55}
    assert extract_flespi_value(msg, "position.latitude") == -23.55


def test_convert_mv_to_v():
    """Convert millivolts to volts."""
    entry = FIELD_MAPPING[0]  # find one with mV conversion
    mv_entry = next(e for e in FIELD_MAPPING if e.get("conversion") == "mv_to_v")
    assert convert_value(12500, mv_entry["conversion"]) == 12.5


def test_convert_binary_string_to_int():
    """Convert 16-char binary string to int."""
    result = convert_value("0000000100000010", "binary_to_int")
    assert result == 258  # 0b0000000100000010


def test_convert_list_int_to_hex():
    """Convert list[int] to hex string."""
    result = convert_value([0, 1711929600, 120, 45], "list_int_to_hex")
    assert isinstance(result, str)


def test_convert_none_passthrough():
    """No conversion returns value unchanged."""
    assert convert_value(42, None) == 42


def test_values_match_exact():
    """Exact comparison for integer fields."""
    assert values_match(5, 5, "exact") is True
    assert values_match(5, 6, "exact") is False


def test_values_match_tolerance():
    """Tolerance comparison for float fields."""
    assert values_match(-23.550001, -23.550002, 0.00001) is True
    assert values_match(-23.55, -23.56, 0.00001) is False


def test_values_match_timestamp_tolerance():
    """Timestamp tolerance ±1s."""
    assert values_match(1711929600, 1711929601, 1) is True
    assert values_match(1711929600, 1711929605, 1) is False
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `cd /Users/wagnerjunior/Workdir/minefy/minefy-tcp/ingestor && python -m pytest tests/test_field_mapping.py -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'src.validation'` or similar

- [ ] **Step 4: Implement field_mapping module**

Create `ingestor/src/validation/field_mapping.py`:

```python
"""Field mapping between local Galileosky parser and Flespi parameter names.

Each entry maps a local parser field to its Flespi equivalent, with optional
conversion function and comparison tolerance. Entries are keyed by tag ID
to handle cases where multiple tags produce the same field name (e.g., default_le).
"""

from __future__ import annotations

from typing import Any


# Each mapping entry:
#   tag: Galileosky tag ID (hex)
#   local: field name in our parsed record (dot-separated for nested)
#   flespi: field name in Flespi message
#   conversion: conversion to apply to local value before comparison (or None)
#   tolerance: "exact" or a numeric tolerance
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
    # Power (default_le tags — note: overwrite bug means only last value survives)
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
    """Extract a value from a local parsed record, supporting dotted paths.

    'latitude' → record['latitude']
    'accelerometer.x' → record['accelerometer']['x']
    """
    parts = field_path.split(".")
    current = record
    for part in parts:
        if not isinstance(current, dict) or part not in current:
            return None
        current = current[part]
    return current


def extract_flespi_value(msg: dict, field_name: str) -> Any | None:
    """Extract a value from a Flespi message.

    Flespi uses dot-separated names as flat top-level keys
    (e.g., {"position.latitude": -23.55}).
    """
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
        # parse_datetime returns a datetime object; Flespi uses Unix timestamp
        if hasattr(value, "timestamp"):
            return value.timestamp()
        return value
    if conversion == "list_int_to_hex":
        # Pack list of unsigned 32-bit ints to bytes, then hex
        import struct
        raw = b"".join(struct.pack("<I", v) for v in value)
        return raw.hex()
    return value


def values_match(local: Any, flespi: Any, tolerance: Any) -> bool:
    """Compare two values with the given tolerance.

    tolerance="exact": strict equality
    tolerance=<number>: abs(local - flespi) <= tolerance
    """
    if local is None or flespi is None:
        return local is None and flespi is None
    if tolerance == "exact":
        return local == flespi
    try:
        return abs(float(local) - float(flespi)) <= float(tolerance)
    except (TypeError, ValueError):
        return local == flespi
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd /Users/wagnerjunior/Workdir/minefy/minefy-tcp/ingestor && python -m pytest tests/test_field_mapping.py -v`
Expected: All PASS

- [ ] **Step 6: Commit**

```bash
git add ingestor/src/validation/ ingestor/tests/test_field_mapping.py
git commit -m "feat: add field mapping module for Flespi validation"
```

---

## Chunk 3: Divergence Writer

### Task 5: Create divergence_writer module with tests

**Files:**
- Create: `ingestor/src/validation/divergence_writer.py`
- Create: `ingestor/tests/test_divergence_writer.py`

- [ ] **Step 1: Write failing tests for divergence_writer**

Create `ingestor/tests/test_divergence_writer.py`:

```python
import time
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from src.validation.divergence_writer import DivergenceWriter


@pytest.fixture
def writer():
    session_factory = AsyncMock()
    return DivergenceWriter(session_factory)


def test_dedup_cache_skips_duplicate(writer):
    """Same divergence within 10 minutes should be skipped."""
    key = ("field_mismatch", "latitude", "position.latitude")
    assert writer.should_write(key) is True
    assert writer.should_write(key) is False


def test_dedup_cache_allows_after_expiry(writer):
    """After TTL (600s) expires, same divergence should be written again."""
    key = ("field_mismatch", "latitude", "position.latitude")
    writer.should_write(key)
    # Simulate expiry by backdating the cache entry beyond 600s TTL
    writer._dedup_cache[key] = time.monotonic() - 601
    assert writer.should_write(key) is True


def test_dedup_cache_within_ttl_still_blocked(writer):
    """Same divergence within TTL should still be blocked."""
    key = ("field_mismatch", "latitude", "position.latitude")
    writer.should_write(key)
    # Still within 600s TTL
    writer._dedup_cache[key] = time.monotonic() - 300
    assert writer.should_write(key) is False


def test_dedup_different_keys_allowed(writer):
    """Different divergences should not be deduplicated."""
    key1 = ("field_mismatch", "latitude", "position.latitude")
    key2 = ("field_mismatch", "speed", "position.speed")
    assert writer.should_write(key1) is True
    assert writer.should_write(key2) is True


@pytest.mark.asyncio
async def test_write_divergence_calls_session(writer):
    """write_divergence should insert a ParserDivergence row."""
    mock_session = AsyncMock()
    mock_ctx = AsyncMock()
    mock_ctx.__aenter__ = AsyncMock(return_value=mock_session)
    mock_ctx.__aexit__ = AsyncMock(return_value=False)
    writer._session_factory.return_value = mock_ctx

    await writer.write_divergence(
        device_imei="867959035419043",
        packet_timestamp=None,
        divergence_type="field_mismatch",
        field_local="latitude",
        field_flespi="position.latitude",
        value_local="-23.55",
        value_flespi="-23.56",
        raw_packet=b"\x01\x02",
        local_error=None,
        flespi_message={"position.latitude": -23.56},
    )

    mock_session.add.assert_called_once()
    mock_session.commit.assert_awaited_once()
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd /Users/wagnerjunior/Workdir/minefy/minefy-tcp/ingestor && python -m pytest tests/test_divergence_writer.py -v`
Expected: FAIL

- [ ] **Step 3: Implement divergence_writer**

Create `ingestor/src/validation/divergence_writer.py`:

```python
"""Writes parser divergences to the database with deduplication."""

from __future__ import annotations

import json
import logging
import time
from datetime import datetime
from typing import Any


class _SafeEncoder(json.JSONEncoder):
    """JSON encoder that handles datetime and bytes."""
    def default(self, o: Any) -> Any:
        if isinstance(o, datetime):
            return o.isoformat()
        if isinstance(o, bytes):
            return o.hex()
        return super().default(o)

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.database.models import ParserDivergence

logger = logging.getLogger(__name__)

# Dedup TTL in seconds — skip writing identical divergences within this window
_DEDUP_TTL = 600  # 10 minutes


class DivergenceWriter:
    def __init__(self, session_factory: async_sessionmaker[AsyncSession]):
        self._session_factory = session_factory
        self._dedup_cache: dict[tuple, float] = {}
        self._dedup_skip_count: int = 0

    def should_write(self, key: tuple[str, str | None, str | None]) -> bool:
        """Check dedup cache. Returns True if this divergence should be written."""
        now = time.monotonic()
        last_seen = self._dedup_cache.get(key)
        if last_seen is not None and (now - last_seen) < _DEDUP_TTL:
            self._dedup_skip_count += 1
            if self._dedup_skip_count % 100 == 0:
                logger.info(f"Flespi validation: skipped {self._dedup_skip_count} duplicate divergences")
            return False
        self._dedup_cache[key] = now
        return True

    async def write_divergence(
        self,
        device_imei: str,
        packet_timestamp: datetime | None,
        divergence_type: str,
        field_local: str | None,
        field_flespi: str | None,
        value_local: Any | None,
        value_flespi: Any | None,
        raw_packet: bytes | None,
        local_error: str | None,
        flespi_message: dict | None,
    ) -> None:
        """Insert a divergence record into the database."""
        dedup_key = (divergence_type, field_local, field_flespi)
        if not self.should_write(dedup_key):
            return

        row = ParserDivergence(
            device_imei=device_imei,
            packet_timestamp=packet_timestamp,
            divergence_type=divergence_type,
            field_local=field_local,
            field_flespi=field_flespi,
            value_local=json.dumps(value_local, cls=_SafeEncoder) if value_local is not None else None,
            value_flespi=json.dumps(value_flespi, cls=_SafeEncoder) if value_flespi is not None else None,
            raw_packet=raw_packet,
            local_error=local_error,
            flespi_message=flespi_message,
        )

        try:
            async with self._session_factory() as session:
                session.add(row)
                await session.commit()
        except Exception:
            logger.exception("Failed to write parser divergence")
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd /Users/wagnerjunior/Workdir/minefy/minefy-tcp/ingestor && python -m pytest tests/test_divergence_writer.py -v`
Expected: All PASS

- [ ] **Step 5: Commit**

```bash
git add ingestor/src/validation/divergence_writer.py ingestor/tests/test_divergence_writer.py
git commit -m "feat: add divergence writer with deduplication for Flespi validation"
```

---

## Chunk 4: FlespiValidator Core

### Task 6: Create FlespiValidator with tests

**Files:**
- Create: `ingestor/src/validation/flespi_validator.py`
- Create: `ingestor/tests/test_flespi_validator.py`

- [ ] **Step 1: Write failing tests for FlespiValidator**

Create `ingestor/tests/test_flespi_validator.py`:

```python
import asyncio
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from src.validation.flespi_validator import FlespiValidator


@pytest.fixture
def mock_config():
    cfg = MagicMock()
    cfg.flespi_token = "test_token"
    cfg.flespi_channel_id = 12345
    cfg.flespi_channel_host = "ch12345.flespi.gw"
    cfg.flespi_channel_port = 36876
    cfg.flespi_poll_delay = 0.01  # fast for tests
    cfg.flespi_poll_max_retries = 2
    return cfg


@pytest.fixture
def validator(mock_config):
    session_factory = AsyncMock()
    return FlespiValidator(mock_config, session_factory)


@pytest.mark.asyncio
async def test_validate_skips_when_mirror_fails(validator):
    """If TCP mirror fails, validation should log and return without crashing."""
    validator._mirror_to_flespi = AsyncMock(side_effect=ConnectionRefusedError("refused"))

    # Should not raise
    await validator.validate(
        raw_packet=b"\x01\x00\x05test",
        parsed_records=[{"imei": "867959035419043", "latitude": -23.55}],
        parse_error=None,
    )


@pytest.mark.asyncio
async def test_validate_stores_parse_failure(validator):
    """When local parse failed, store Flespi output as reference."""
    flespi_msg = {"ident": "867959035419043", "position.latitude": -23.55}
    validator._mirror_to_flespi = AsyncMock()
    validator._fetch_flespi_messages = AsyncMock(return_value=[flespi_msg])
    validator._divergence_writer = AsyncMock()
    validator._divergence_writer.write_divergence = AsyncMock()

    await validator.validate(
        raw_packet=b"\x01\x00\x05test",
        parsed_records=None,
        parse_error="CRC mismatch",
    )

    validator._divergence_writer.write_divergence.assert_called()
    call_kwargs = validator._divergence_writer.write_divergence.call_args[1]
    assert call_kwargs["divergence_type"] == "parse_failed"
    assert call_kwargs["local_error"] == "CRC mismatch"
    assert call_kwargs["flespi_message"] == flespi_msg


@pytest.mark.asyncio
async def test_compare_detects_field_mismatch(validator):
    """Field mismatch should be recorded when values differ beyond tolerance."""
    local_record = {"latitude": -23.55, "longitude": -46.63, "imei": "867959035419043"}
    flespi_msg = {"position.latitude": -23.56, "position.longitude": -46.63, "ident": "867959035419043"}

    divergences = validator._compare_records(local_record, flespi_msg, b"\x01")
    lat_divs = [d for d in divergences if d["field_local"] == "latitude"]
    assert len(lat_divs) == 1
    assert lat_divs[0]["divergence_type"] == "field_mismatch"


@pytest.mark.asyncio
async def test_compare_detects_missing_in_local(validator):
    """Fields in Flespi but not in local should be recorded as missing_in_local."""
    local_record = {"imei": "867959035419043"}
    flespi_msg = {"ident": "867959035419043", "position.latitude": -23.55}

    divergences = validator._compare_records(local_record, flespi_msg, b"\x01")
    missing = [d for d in divergences if d["divergence_type"] == "missing_in_local"]
    assert any(d["field_flespi"] == "position.latitude" for d in missing)


@pytest.mark.asyncio
async def test_compare_matching_values_no_divergence(validator):
    """When values match within tolerance, no divergence should be recorded."""
    local_record = {"latitude": -23.55, "imei": "867959035419043"}
    flespi_msg = {"position.latitude": -23.55, "ident": "867959035419043"}

    divergences = validator._compare_records(local_record, flespi_msg, b"\x01")
    lat_divs = [d for d in divergences if d["field_local"] == "latitude"]
    assert len(lat_divs) == 0


@pytest.mark.asyncio
async def test_close_cleans_up(validator):
    """close() should close TCP connection and aiohttp session."""
    validator._tcp_writer = AsyncMock()
    validator._tcp_writer.close = MagicMock()
    validator._http_session = AsyncMock()

    await validator.close()

    validator._tcp_writer.close.assert_called_once()
    validator._http_session.close.assert_awaited_once()
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd /Users/wagnerjunior/Workdir/minefy/minefy-tcp/ingestor && python -m pytest tests/test_flespi_validator.py -v`
Expected: FAIL

- [ ] **Step 3: Implement FlespiValidator**

Create `ingestor/src/validation/flespi_validator.py`:

```python
"""Temporary Flespi validation layer for parser consistency checking.

Mirrors raw TCP packets to a Flespi Galileosky channel, polls their REST API
for parsed results, and compares field-by-field against local parser output.
Remove when parser converges with Flespi.
"""

from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime, timezone
from typing import Any

import aiohttp
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.validation.divergence_writer import DivergenceWriter
from src.config import Config
from src.validation.field_mapping import (
    FIELD_MAPPING,
    convert_value,
    extract_flespi_value,
    extract_local_value,
    values_match,
)

logger = logging.getLogger(__name__)

_FLESPI_API_BASE = "https://flespi.io"


class FlespiValidator:
    """Validates local parser output against Flespi's Galileosky parser."""

    def __init__(self, config: Config, session_factory: async_sessionmaker[AsyncSession]):
        self._config = config
        self._divergence_writer = DivergenceWriter(session_factory)
        self._tcp_reader: asyncio.StreamReader | None = None
        self._tcp_writer: asyncio.StreamWriter | None = None
        self._http_session: aiohttp.ClientSession | None = None
        self._ack_drain_task: asyncio.Task | None = None
        self._last_message_count: int | None = None

    async def validate(
        self,
        raw_packet: bytes,
        parsed_records: list[dict] | None,
        parse_error: str | None,
    ) -> None:
        """Main entry point: mirror packet, poll Flespi, compare results."""
        # 1. Mirror raw bytes to Flespi
        try:
            await self._mirror_to_flespi(raw_packet)
        except Exception as e:
            logger.warning(f"Flespi mirror failed: {e}")
            return

        # 2. Poll Flespi API for new messages
        flespi_messages = await self._fetch_flespi_messages(parsed_records)
        if not flespi_messages:
            logger.debug("Flespi returned no new messages for this packet")
            return

        # 3. Compare or store reference
        if parse_error:
            await self._store_parse_failure(raw_packet, parse_error, flespi_messages)
        elif parsed_records:
            await self._compare_and_store(raw_packet, parsed_records, flespi_messages)

    async def _ensure_tcp_connection(self) -> None:
        """Lazy connect to Flespi channel TCP endpoint."""
        if self._tcp_writer is not None and not self._tcp_writer.is_closing():
            return
        try:
            self._tcp_reader, self._tcp_writer = await asyncio.open_connection(
                self._config.flespi_channel_host,
                self._config.flespi_channel_port,
            )
            # Start background task to drain ACK responses
            if self._ack_drain_task is None or self._ack_drain_task.done():
                self._ack_drain_task = asyncio.create_task(self._drain_acks())
            logger.info(
                f"Flespi TCP connected to {self._config.flespi_channel_host}:"
                f"{self._config.flespi_channel_port}"
            )
        except Exception as e:
            self._tcp_writer = None
            raise ConnectionError(f"Cannot connect to Flespi channel: {e}") from e

    async def _drain_acks(self) -> None:
        """Background task: read and discard ACK responses from Flespi."""
        try:
            while True:
                if self._tcp_reader is None:
                    break
                data = await self._tcp_reader.read(1024)
                if not data:
                    break  # Connection closed
                logger.debug(f"Flespi ACK drained: {len(data)} bytes")
        except (ConnectionResetError, asyncio.CancelledError):
            pass
        except Exception as e:
            logger.debug(f"Flespi ACK drain ended: {e}")

    async def _mirror_to_flespi(self, raw_packet: bytes) -> None:
        """Send raw packet bytes to Flespi channel via TCP."""
        await self._ensure_tcp_connection()
        if self._tcp_writer is None:
            raise ConnectionError("TCP writer not available after connection attempt")
        self._tcp_writer.write(raw_packet)
        await self._tcp_writer.drain()

    def _get_http_session(self) -> aiohttp.ClientSession:
        """Lazy init aiohttp session."""
        if self._http_session is None or self._http_session.closed:
            self._http_session = aiohttp.ClientSession(
                headers={"Authorization": f"FlespiToken {self._config.flespi_token}"}
            )
        return self._http_session

    async def _fetch_flespi_messages(
        self, parsed_records: list[dict] | None
    ) -> list[dict]:
        """Poll Flespi API for new messages with retry.

        Known limitation: uses message count offset, which can misalign
        if multiple devices send packets concurrently. Acceptable for 2-3
        devices at low volume. If volume increases, switch to Flespi's
        cursor-based pagination (data[from] parameter).
        """
        session = self._get_http_session()
        url = f"{_FLESPI_API_BASE}/gw/channels/{self._config.flespi_channel_id}/messages"
        expected_count = len(parsed_records) if parsed_records else 1

        for attempt in range(self._config.flespi_poll_max_retries):
            await asyncio.sleep(self._config.flespi_poll_delay)
            try:
                async with session.get(url) as resp:
                    if resp.status != 200:
                        logger.warning(f"Flespi API returned {resp.status}")
                        continue
                    data = await resp.json()
                    messages = data.get("result", [])
                    current_count = len(messages)

                    if self._last_message_count is None:
                        self._last_message_count = current_count
                        # First call — can't determine new messages, return latest
                        return messages[-expected_count:] if messages else []

                    new_count = current_count - self._last_message_count
                    if new_count >= expected_count:
                        new_messages = messages[self._last_message_count:]
                        self._last_message_count = current_count
                        return new_messages

            except Exception as e:
                logger.warning(f"Flespi API poll attempt {attempt + 1} failed: {e}")

        # Exhausted retries — return whatever we have
        logger.warning("Flespi API: exhausted poll retries")
        return []

    def _compare_records(
        self,
        local_record: dict,
        flespi_msg: dict,
        raw_packet: bytes,
    ) -> list[dict]:
        """Compare a local record against a Flespi message. Returns divergence dicts."""
        divergences: list[dict] = []
        imei = local_record.get("imei", "unknown")
        ts = local_record.get("dateTime")
        # parse_datetime returns a datetime object, not a Unix timestamp
        if isinstance(ts, datetime):
            packet_ts = ts
        elif isinstance(ts, (int, float)):
            packet_ts = datetime.fromtimestamp(ts, tz=timezone.utc)
        else:
            packet_ts = None

        for entry in FIELD_MAPPING:
            local_field = entry["local"]
            flespi_field = entry["flespi"]
            local_val = extract_local_value(local_record, local_field)
            flespi_val = extract_flespi_value(flespi_msg, flespi_field)

            if local_val is None and flespi_val is None:
                continue

            if local_val is not None and flespi_val is None:
                # We have it, Flespi doesn't — skip (could be custom field)
                continue

            if local_val is None and flespi_val is not None:
                divergences.append({
                    "device_imei": imei,
                    "packet_timestamp": packet_ts,
                    "divergence_type": "missing_in_local",
                    "field_local": local_field,
                    "field_flespi": flespi_field,
                    "value_local": None,
                    "value_flespi": flespi_val,
                    "raw_packet": raw_packet,
                    "local_error": None,
                    "flespi_message": flespi_msg,
                })
                continue

            converted_local = convert_value(local_val, entry.get("conversion"))
            if not values_match(converted_local, flespi_val, entry["tolerance"]):
                divergences.append({
                    "device_imei": imei,
                    "packet_timestamp": packet_ts,
                    "divergence_type": "field_mismatch",
                    "field_local": local_field,
                    "field_flespi": flespi_field,
                    "value_local": converted_local,
                    "value_flespi": flespi_val,
                    "raw_packet": raw_packet,
                    "local_error": None,
                    "flespi_message": flespi_msg,
                })

        # Discovery mode: log unmapped Flespi fields
        mapped_flespi_fields = {e["flespi"] for e in FIELD_MAPPING}
        system_fields = {"ident", "timestamp", "server.timestamp", "channel.id", "protocol.id",
                         "device.id", "device.name", "device.type.id", "peer"}
        for key in flespi_msg:
            if key not in mapped_flespi_fields and key not in system_fields:
                logger.info(f"Flespi unmapped field: {key}={flespi_msg[key]}")

        return divergences

    async def _compare_and_store(
        self,
        raw_packet: bytes,
        parsed_records: list[dict],
        flespi_messages: list[dict],
    ) -> None:
        """Compare local records with Flespi messages by order, store divergences."""
        pairs = zip(parsed_records, flespi_messages)
        for local_record, flespi_msg in pairs:
            divergences = self._compare_records(local_record, flespi_msg, raw_packet)
            for div in divergences:
                await self._divergence_writer.write_divergence(**div)

        # Log unmatched records
        if len(parsed_records) > len(flespi_messages):
            logger.warning(
                f"Flespi returned fewer messages ({len(flespi_messages)}) "
                f"than local records ({len(parsed_records)})"
            )
        elif len(flespi_messages) > len(parsed_records):
            logger.warning(
                f"Flespi returned more messages ({len(flespi_messages)}) "
                f"than local records ({len(parsed_records)})"
            )

    async def _store_parse_failure(
        self,
        raw_packet: bytes,
        parse_error: str,
        flespi_messages: list[dict],
    ) -> None:
        """Store Flespi output as reference when local parse failed."""
        for flespi_msg in flespi_messages:
            imei = flespi_msg.get("ident", "unknown")
            ts = flespi_msg.get("timestamp")
            packet_ts = datetime.fromtimestamp(ts, tz=timezone.utc) if ts else None
            await self._divergence_writer.write_divergence(
                device_imei=imei,
                packet_timestamp=packet_ts,
                divergence_type="parse_failed",
                field_local=None,
                field_flespi=None,
                value_local=None,
                value_flespi=None,
                raw_packet=raw_packet,
                local_error=parse_error,
                flespi_message=flespi_msg,
            )

    async def close(self) -> None:
        """Cleanup TCP connection and HTTP session."""
        if self._ack_drain_task and not self._ack_drain_task.done():
            self._ack_drain_task.cancel()
        if self._tcp_writer:
            self._tcp_writer.close()
        if self._http_session and not self._http_session.closed:
            await self._http_session.close()
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd /Users/wagnerjunior/Workdir/minefy/minefy-tcp/ingestor && python -m pytest tests/test_flespi_validator.py -v`
Expected: All PASS

- [ ] **Step 5: Commit**

```bash
git add ingestor/src/validation/flespi_validator.py ingestor/tests/test_flespi_validator.py
git commit -m "feat: add FlespiValidator core with TCP mirror, API polling, and comparison"
```

---

## Chunk 5: Pipeline Integration

### Task 7: Integrate FlespiValidator into TcpServer

**Files:**
- Modify: `ingestor/src/server/tcp_server.py`

- [ ] **Step 1: Add FlespiValidator import and initialization**

In `ingestor/src/server/tcp_server.py`, add import at the top (after existing imports). Import unconditionally so the type is always available:

```python
from src.config import config
from src.database.engine import async_session
# ... existing imports ...
from src.validation.flespi_validator import FlespiValidator
```

In `TcpServer.__init__()`, add after `self._flush_task`:

```python
        self._flush_task: asyncio.Task | None = None
        # Flespi validation (temporary — remove when parser converges)
        self._flespi_validator: FlespiValidator | None = None
        if config.flespi_validation_enabled:
            self._flespi_validator = FlespiValidator(config, async_session)
```

- [ ] **Step 2: Add cleanup in stop()**

In `TcpServer.stop()`, add before `await self._publisher.close()`:

```python
        # Final flush
        await self._writer.flush()
        if self._flespi_validator:
            await self._flespi_validator.close()
        await self._publisher.close()
```

- [ ] **Step 3: Add validate() call in _handle_connection**

In `_handle_connection()`, modify the packet processing loop (around lines 82-128). Capture `parsed_records` and `parse_error`, then call the validator after the existing try/except:

The existing code (lines 82-128) becomes:

```python
                for packet in packets:
                    parsed_records = None
                    parse_error = None
                    try:
                        result = parse_packet(packet)
                        parsed_records = result.records
                        logger.info(
                            f"[{client_address}] Parsed packet: "
                            f"{len(packet)} bytes, type={result.packet_type.name}, "
                            f"records={len(result.records)}"
                        )
                        for idx, record in enumerate(result.records):
                            imei = record.get("imei")
                            has_gps = record.get("latitude") is not None
                            has_speed = record.get("speed") is not None
                            record_keys = list(record.keys())
                            logger.info(
                                f"[{client_address}] Record {idx}: "
                                f"imei={imei}, has_gps={has_gps}, has_speed={has_speed}, "
                                f"keys={record_keys}"
                            )
                            if imei:
                                # Publish device:connected on first IMEI seen
                                if connection_imei is None:
                                    connection_imei = imei
                                    try:
                                        await self._publisher.publish_device_connected(
                                            imei=imei,
                                            client_address=client_address,
                                        )
                                    except Exception:
                                        pass

                                self._writer.buffer_telemetry(imei, {
                                    **record,
                                    "raw_packet": packet,
                                })

                        # Send ACK
                        ack = build_ack(packet)
                        writer.write(ack)
                        await writer.drain()

                        if self._writer.should_flush():
                            await self._writer.flush()

                    except ValueError as e:
                        parse_error = str(e)
                        logger.error(f"[{client_address}] Parse error: {e}")
                    except Exception as e:
                        parse_error = str(e)
                        logger.error(f"[{client_address}] Processing error: {e}")

                    # Flespi validation (temporary — remove when parser converges)
                    if self._flespi_validator:
                        try:
                            await self._flespi_validator.validate(
                                raw_packet=packet,
                                parsed_records=parsed_records,
                                parse_error=parse_error,
                            )
                        except Exception as e:
                            logger.warning(f"Flespi validation error (non-blocking): {e}")
```

- [ ] **Step 4: Run existing tests to verify no regressions**

Run: `cd /Users/wagnerjunior/Workdir/minefy/minefy-tcp/ingestor && python -m pytest tests/ -v`
Expected: All existing tests PASS (validator is disabled by default)

- [ ] **Step 5: Commit**

```bash
git add ingestor/src/server/tcp_server.py
git commit -m "feat: integrate FlespiValidator into TCP server pipeline"
```

---

### Task 8: Add .env configuration and ensure table creation

**Files:**
- Modify: `ingestor/.env` (or `.env.example`)
- Modify: `ingestor/src/database/ensure_tables.py` (if it exists)

- [ ] **Step 1: Add FLESPI_* vars to .env**

Add to the end of the `.env` file:

```
# Flespi validation (temporary)
FLESPI_VALIDATION_ENABLED=false
FLESPI_TOKEN=
FLESPI_CHANNEL_ID=1360359
FLESPI_CHANNEL_HOST=ch1360359.flespi.gw
FLESPI_CHANNEL_PORT=36876
FLESPI_POLL_DELAY=1.0
FLESPI_POLL_MAX_RETRIES=3
```

- [ ] **Step 2: Add ParserDivergence to ensure_tables.py**

The project uses explicit table creation in `ingestor/src/database/ensure_tables.py`. Add `ParserDivergence` to the function:

```python
"""Ensure ingestor-specific tables exist in the database."""
import logging

from src.database.engine import engine
from src.database.models import IngestorLog, ParserDivergence

logger = logging.getLogger(__name__)


async def ensure_ingestor_tables() -> None:
    """Create the ingestor-specific tables if they don't exist."""
    async with engine.begin() as conn:
        await conn.run_sync(
            IngestorLog.__table__.create,
            checkfirst=True,
        )
        await conn.run_sync(
            ParserDivergence.__table__.create,
            checkfirst=True,
        )
    logger.info("Ensured ingestor_logs and parser_divergences tables exist")
```

- [ ] **Step 3: Commit**

```bash
git add ingestor/.env ingestor/src/database/ensure_tables.py
git commit -m "feat: add Flespi validation config and ensure_tables update"
```

---

### Task 9: Run full test suite and verify

**Files:** None (verification only)

- [ ] **Step 1: Run all tests**

Run: `cd /Users/wagnerjunior/Workdir/minefy/minefy-tcp/ingestor && python -m pytest tests/ -v --tb=short`
Expected: All tests PASS

- [ ] **Step 2: Manual smoke test (if devices available)**

Set `FLESPI_VALIDATION_ENABLED=true` and the correct token/channel in `.env`, start the ingestor, and observe logs for Flespi validation messages. Check the `parser_divergences` table for entries.

- [ ] **Step 3: Final commit**

```bash
git add -A
git commit -m "feat: complete Flespi parser validation integration"
```
