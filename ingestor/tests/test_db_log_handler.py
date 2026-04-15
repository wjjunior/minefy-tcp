"""Tests for AsyncDatabaseLogHandler shutdown semantics."""
from __future__ import annotations

import asyncio

import pytest
from unittest.mock import MagicMock

from src.utils.db_log_handler import AsyncDatabaseLogHandler


def _make_handler(session_factory) -> AsyncDatabaseLogHandler:
    return AsyncDatabaseLogHandler(
        session_factory=session_factory,
        buffer_size=50,
        flush_interval=0.01,
    )


class _SlowSession:
    def __init__(self, gate: asyncio.Event, started: asyncio.Event):
        self._gate = gate
        self._started = started
        self.execute_calls = 0

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    def begin(self):
        session = self

        class _Txn:
            async def __aenter__(self_inner):
                return session

            async def __aexit__(self_inner, exc_type, exc, tb):
                return False

        return _Txn()

    async def execute(self, *args, **kwargs):
        self.execute_calls += 1
        self._started.set()
        try:
            await asyncio.wait_for(self._gate.wait(), timeout=2.0)
        except asyncio.TimeoutError:
            pass


async def test_close_async_awaits_periodic_task_and_does_not_leak_tasks():
    handler = _make_handler(MagicMock())

    async def periodic_with_cancel_tail():
        try:
            await asyncio.sleep(3600)
        except asyncio.CancelledError:
            await asyncio.sleep(0)
            raise

    task = asyncio.create_task(periodic_with_cancel_tail())
    handler._flush_task = task
    await asyncio.sleep(0)

    await asyncio.wait_for(handler.close_async(), timeout=3.0)

    assert task.done(), "close_async returned with periodic task still pending"

    try:
        task.result()
    except asyncio.CancelledError:
        pass


async def test_close_async_handles_inflight_flush_safely():
    started = asyncio.Event()
    gate = asyncio.Event()
    slow_session = _SlowSession(gate, started)

    handler = _make_handler(MagicMock(return_value=slow_session))

    async def fake_periodic():
        handler._buffer.append({
            "level": "INFO",
            "logger_name": "test",
            "message": "inflight",
            "extra_data": None,
        })
        await handler._flush()

    handler._flush_task = asyncio.create_task(fake_periodic())
    await asyncio.wait_for(started.wait(), timeout=1.0)

    async def release_soon():
        await asyncio.sleep(0.02)
        gate.set()

    release_task = asyncio.create_task(release_soon())
    await asyncio.wait_for(handler.close_async(), timeout=3.0)
    await release_task

    assert handler._flush_task is None or handler._flush_task.done()
    pending = [
        t for t in asyncio.all_tasks()
        if t is not asyncio.current_task() and not t.done()
    ]
    assert not pending, f"leaked tasks: {pending}"


async def test_close_async_drains_remaining_buffer_after_cancel():
    calls: list[list[dict]] = []

    class _RecordingSession:
        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return False

        def begin(self):
            session = self

            class _Txn:
                async def __aenter__(self_inner):
                    return session

                async def __aexit__(self_inner, exc_type, exc, tb):
                    return False

            return _Txn()

        async def execute(self, stmt, rows):
            calls.append(list(rows))

    handler = _make_handler(MagicMock(return_value=_RecordingSession()))
    handler._buffer.extend([
        {"level": "INFO", "logger_name": "t", "message": f"r{i}", "extra_data": None}
        for i in range(3)
    ])

    handler._flush_task = None
    await handler.close_async()

    assert handler._buffer == []
    assert calls == [[
        {"level": "INFO", "logger_name": "t", "message": "r0", "extra_data": None},
        {"level": "INFO", "logger_name": "t", "message": "r1", "extra_data": None},
        {"level": "INFO", "logger_name": "t", "message": "r2", "extra_data": None},
    ]]


async def test_close_async_safe_when_flush_task_already_cancelled():
    handler = _make_handler(MagicMock())
    handler._flush_task = asyncio.create_task(asyncio.sleep(3600))
    handler._flush_task.cancel()
    try:
        await handler._flush_task
    except asyncio.CancelledError:
        pass
    await handler.close_async()
