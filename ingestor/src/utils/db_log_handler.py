"""Async logging handler that persists log records to the ingestor_logs table.

Buffers records and flushes periodically or when the buffer is full,
to avoid blocking the event loop with per-record DB writes.
"""
import asyncio
import logging
import json
from datetime import datetime, timezone
from typing import Any

from sqlalchemy.ext.asyncio import async_sessionmaker, AsyncSession

from src.database.models import IngestorLog


class AsyncDatabaseLogHandler(logging.Handler):
    """Logging handler that buffers records and writes them to the DB in batches."""

    def __init__(
        self,
        session_factory: async_sessionmaker[AsyncSession],
        buffer_size: int = 50,
        flush_interval: float = 5.0,
    ):
        super().__init__()
        self._session_factory = session_factory
        self._buffer: list[dict[str, Any]] = []
        self._buffer_size = buffer_size
        self._flush_interval = flush_interval
        self._flush_task: asyncio.Task | None = None
        self._lock = asyncio.Lock()

    # Standard LogRecord attributes to exclude from extra_data
    _STANDARD_ATTRS = frozenset({
        'name', 'msg', 'args', 'created', 'filename', 'funcName',
        'levelname', 'levelno', 'lineno', 'module', 'msecs',
        'pathname', 'process', 'processName', 'relativeCreated',
        'stack_info', 'thread', 'threadName', 'exc_info', 'exc_text',
        'getMessage', 'taskName', 'message',
    })

    def emit(self, record: logging.LogRecord) -> None:
        """Buffer a log record for async DB write."""
        try:
            # Collect extra fields
            extra = {}
            for key, value in record.__dict__.items():
                if key not in self._STANDARD_ATTRS:
                    try:
                        json.dumps(value)  # only JSON-serializable values
                        extra[key] = value
                    except (TypeError, ValueError):
                        extra[key] = str(value)

            entry = {
                "level": record.levelname,
                "logger_name": record.name,
                "message": record.getMessage(),
                "extra_data": extra if extra else None,
            }
            self._buffer.append(entry)

            # Schedule flush if buffer is full
            if len(self._buffer) >= self._buffer_size:
                self._schedule_flush()
        except Exception:
            self.handleError(record)

    def _schedule_flush(self) -> None:
        """Schedule a flush if not already scheduled."""
        try:
            loop = asyncio.get_running_loop()
            loop.call_soon_threadsafe(
                lambda: asyncio.ensure_future(self._flush())
            )
        except RuntimeError:
            pass  # No running loop yet

    async def start_periodic_flush(self) -> None:
        """Start periodic flushing of buffered logs."""
        self._flush_task = asyncio.create_task(self._periodic_flush())

    async def _periodic_flush(self) -> None:
        """Periodically flush buffered logs to the database."""
        while True:
            await asyncio.sleep(self._flush_interval)
            await self._flush()

    async def _flush(self) -> None:
        """Write all buffered log records to the database."""
        async with self._lock:
            if not self._buffer:
                return

            records = self._buffer.copy()
            self._buffer.clear()

        try:
            async with self._session_factory() as session:
                async with session.begin():
                    await session.execute(
                        IngestorLog.__table__.insert(), records
                    )
        except Exception:
            # If DB write fails, don't lose logs — re-buffer them
            # but cap at 500 to avoid memory issues
            async with self._lock:
                self._buffer = records[:500] + self._buffer[:500]

    async def close_async(self, shutdown_timeout: float = 5.0) -> None:
        """Shut the handler down cleanly.

        Sequence:

        1. Cancel the periodic flush task and *await it* (via ``gather`` with
           ``return_exceptions=True`` so ``CancelledError`` is absorbed). This
           eliminates the race where the task completes after ``cancel()`` was
           called but before the caller noticed.
        2. Drain any remaining buffered records with a final ``_flush()``,
           bounded by ``shutdown_timeout`` so a hung DB cannot block shutdown.
        3. Release the task reference so the handler is safe to GC.
        """
        task = self._flush_task
        self._flush_task = None
        if task is not None and not task.done():
            task.cancel()
            # gather+return_exceptions swallows CancelledError but still waits
            # for the task to finish unwinding — this is what closes the race.
            try:
                await asyncio.wait_for(
                    asyncio.gather(task, return_exceptions=True),
                    timeout=shutdown_timeout,
                )
            except asyncio.TimeoutError:
                # Last-ditch: the task is still wedged. We cannot block
                # shutdown forever, so log and move on. The event loop will
                # surface a warning if the task is never collected.
                pass

        # Final drain of any remaining buffered records. Bound it too so a
        # dead DB connection cannot block process exit.
        try:
            await asyncio.wait_for(self._flush(), timeout=shutdown_timeout)
        except asyncio.TimeoutError:
            pass
