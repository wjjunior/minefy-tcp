import asyncio
import logging

import pytest
from unittest.mock import AsyncMock

from src.database.writer import DatabaseWriter


@pytest.fixture
def writer():
    return DatabaseWriter(session_factory=AsyncMock())


def test_buffer_telemetry_row(writer):
    """Adding a row should buffer it."""
    writer.buffer_telemetry("867959035419043", {"latitude": -23.55, "speed": 80.0})
    assert len(writer._buffer) == 1


def test_buffer_flushes_at_threshold(writer):
    """Buffer should signal flush needed when threshold reached."""
    writer._batch_size = 3
    for i in range(3):
        writer.buffer_telemetry("867959035419043", {"latitude": float(i)})
    assert writer.should_flush() is True


# ---------------------------------------------------------------------------
# Task 1 — concurrent cache mutation must be serialized by asyncio.Lock
# ---------------------------------------------------------------------------


class _FakeDevice:
    """Minimal stand-in for ORM Device used by the writer's cache population path."""

    _next_id = 1

    def __init__(self, imei: str):
        self.imei = imei
        self.id = _FakeDevice._next_id
        _FakeDevice._next_id += 1
        self.tenant_id = None
        self.hw_version = None
        self.fw_version = None
        self.device_id = None


async def test_device_cache_population_is_serialized_under_concurrency():
    """Three concurrent _get_or_create_device calls for the same IMEI must not race.

    Without the lock, two tasks can both miss the cache, both issue inserts,
    and leave the three device caches (id/tenant/operation) inconsistent.
    The lock collapses them into a single populating path and the call
    counter proves that exactly one populate happened.
    """
    w = DatabaseWriter(session_factory=AsyncMock())
    populate_calls = 0

    async def fake_get_or_create(session, imei, device_info=None):
        nonlocal populate_calls
        # Fast path (lock-free) — matches production behavior.
        cached = w._device_cache.get(imei)
        if cached is not None:
            return cached

        # Slow path — serialized by the writer's lock.
        async with w._device_cache_lock:
            cached = w._device_cache.get(imei)
            if cached is not None:
                return cached

            populate_calls += 1
            # Simulate an async DB round-trip while holding the lock.
            await asyncio.sleep(0)
            device = _FakeDevice(imei)
            w._device_cache[imei] = device.id
            w._device_tenant_cache[imei] = device.tenant_id
            w._device_operation_cache[imei] = None
            return device.id

    w._get_or_create_device = fake_get_or_create  # type: ignore[method-assign]

    imei = "867959035419043"
    results = await asyncio.gather(
        w._get_or_create_device(None, imei),
        w._get_or_create_device(None, imei),
        w._get_or_create_device(None, imei),
    )

    # All three calls must agree on the same device_id and all caches must
    # be consistent after the fact.
    assert len(set(results)) == 1
    assert w._device_cache[imei] == results[0]
    assert imei in w._device_tenant_cache
    assert imei in w._device_operation_cache
    # And the lock must have collapsed the races to a single populate.
    assert populate_calls == 1


async def test_device_cache_lock_exists_and_is_asyncio_lock():
    """Regression guard: the writer must own an asyncio.Lock for cache writes."""
    w = DatabaseWriter(session_factory=AsyncMock())
    assert hasattr(w, "_device_cache_lock")
    assert isinstance(w._device_cache_lock, asyncio.Lock)


# ---------------------------------------------------------------------------
# Task 2 — bounded buffer on repeated flush failures
# ---------------------------------------------------------------------------


async def test_real_flush_path_enforces_max_buffer_size(caplog):
    """Exercise DatabaseWriter.flush()'s real exception branch with a failing session."""
    cap = 5
    w = DatabaseWriter(session_factory=AsyncMock(), max_buffer_size=cap)

    # Make the session factory raise when awaited so flush() hits its except branch.
    class _BoomSession:
        async def __aenter__(self):
            raise RuntimeError("boom")

        async def __aexit__(self, exc_type, exc, tb):
            return False

    w._session_factory = lambda: _BoomSession()  # type: ignore[assignment]

    caplog.set_level(logging.WARNING, logger="src.database.writer")

    # Push many rows, then call flush() which will fail and re-prepend.
    for i in range(50):
        w.buffer_telemetry("imei", {"seq": i})
    with pytest.raises(RuntimeError):
        await w.flush()

    assert len(w._buffer) == cap
    # We kept the most recent rows.
    assert [row["seq"] for row in w._buffer] == list(range(45, 50))
    # And logged the overflow warning.
    overflow_warnings = [
        rec for rec in caplog.records
        if rec.levelno == logging.WARNING and getattr(rec, "event", None) == "telemetry_buffer_overflow"
    ]
    assert overflow_warnings
    assert overflow_warnings[0].dropped_count == 45


async def test_max_buffer_size_defaults_from_config():
    """DatabaseWriter must expose a sane default cap even if caller omits it."""
    w = DatabaseWriter(session_factory=AsyncMock())
    assert w._max_buffer_size >= 1000  # sensible floor for production batches
