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
    """Session stand-in whose `execute` blocks on an external gate."""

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
        # Block until the test releases the gate OR the test times us out.
        try:
            await asyncio.wait_for(self._gate.wait(), timeout=2.0)
        except asyncio.TimeoutError:
            pass


async def test_close_async_awaits_periodic_task_and_does_not_leak_tasks():
    """close_async must *await* the cancelled periodic task, not just cancel it.

    The bug: the original implementation calls ``self._flush_task.cancel()``
    and returns without awaiting it. If the periodic task had a pending
    CancelledError, the task remains in a "not done" state after close_async
    returns — it's a leak that can cause "Task was destroyed but it is
    pending!" warnings during shutdown.
    """
    handler = _make_handler(MagicMock())

    # Simulate a periodic loop that handles CancelledError via one extra
    # suspension point (e.g. an awaited cleanup or re-raise after yielding).
    async def periodic_with_cancel_tail():
        try:
            await asyncio.sleep(3600)
        except asyncio.CancelledError:
            # Mimic real-world behavior: any further await after cancel leaves
            # the task not-done until the loop cycles again.
            await asyncio.sleep(0)
            raise

    task = asyncio.create_task(periodic_with_cancel_tail())
    handler._flush_task = task
    # Let the task get scheduled.
    await asyncio.sleep(0)

    await asyncio.wait_for(handler.close_async(), timeout=3.0)

    # After close_async returns, the periodic task must be fully settled.
    assert task.done(), (
        "close_async returned while the periodic task was still pending — "
        "it cancelled without awaiting."
    )

    # Collecting the result must not raise an unawaited-task exception.
    try:
        task.result()
    except asyncio.CancelledError:
        pass  # expected — cancellation is the normal shutdown path


async def test_close_async_handles_inflight_flush_safely():
    """If _flush was already in flight when close_async runs, it must not leak.

    This guards against the original cancel-then-await-final-flush race
    documented in the audit: a slow DB call started before cancel could
    complete after, and the task's CancelledError could race with the
    final drain.
    """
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
    """If there are still records buffered at shutdown, close_async must drain them.

    We simulate a handler that has no in-flight flush but still has buffered
    records. close_async should invoke a final flush and clear the buffer.
    """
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

    # No running periodic task this time.
    handler._flush_task = None
    await handler.close_async()

    assert handler._buffer == []
    assert calls == [[
        {"level": "INFO", "logger_name": "t", "message": "r0", "extra_data": None},
        {"level": "INFO", "logger_name": "t", "message": "r1", "extra_data": None},
        {"level": "INFO", "logger_name": "t", "message": "r2", "extra_data": None},
    ]]


async def test_close_async_safe_when_flush_task_already_cancelled():
    """Calling close_async twice, or after cancellation, must not raise."""
    handler = _make_handler(MagicMock())
    handler._flush_task = asyncio.create_task(asyncio.sleep(3600))
    handler._flush_task.cancel()
    try:
        await handler._flush_task
    except asyncio.CancelledError:
        pass
    # Should be a no-op, no exception.
    await handler.close_async()
