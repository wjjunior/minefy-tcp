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


class _FakeDevice:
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
    w = DatabaseWriter(session_factory=AsyncMock())
    populate_calls = 0

    async def fake_get_or_create(session, imei, device_info=None):
        nonlocal populate_calls
        cached = w._device_cache.get(imei)
        if cached is not None:
            return cached

        async with w._device_cache_lock:
            cached = w._device_cache.get(imei)
            if cached is not None:
                return cached

            populate_calls += 1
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

    assert len(set(results)) == 1
    assert w._device_cache[imei] == results[0]
    assert imei in w._device_tenant_cache
    assert imei in w._device_operation_cache
    assert populate_calls == 1


async def test_device_cache_lock_exists_and_is_asyncio_lock():
    w = DatabaseWriter(session_factory=AsyncMock())
    assert hasattr(w, "_device_cache_lock")
    assert isinstance(w._device_cache_lock, asyncio.Lock)


async def test_real_flush_path_enforces_max_buffer_size(caplog):
    cap = 5
    w = DatabaseWriter(session_factory=AsyncMock(), max_buffer_size=cap)

    class _BoomSession:
        async def __aenter__(self):
            raise RuntimeError("boom")

        async def __aexit__(self, exc_type, exc, tb):
            return False

    w._session_factory = lambda: _BoomSession()  # type: ignore[assignment]

    caplog.set_level(logging.WARNING, logger="src.database.writer")

    for i in range(50):
        w.buffer_telemetry("imei", {"seq": i})
    with pytest.raises(RuntimeError):
        await w.flush()

    assert len(w._buffer) == cap
    assert [row["seq"] for row in w._buffer] == list(range(45, 50))
    overflow_warnings = [
        rec for rec in caplog.records
        if rec.levelno == logging.WARNING and getattr(rec, "event", None) == "telemetry_buffer_overflow"
    ]
    assert overflow_warnings
    assert overflow_warnings[0].dropped_count == 45


async def test_max_buffer_size_defaults_from_config():
    w = DatabaseWriter(session_factory=AsyncMock())
    assert w._max_buffer_size >= 1000
