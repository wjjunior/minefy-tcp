"""Connection TTL enforcement tests for TcpServer._handle_connection."""
from __future__ import annotations

import asyncio
import dataclasses
import time
from unittest.mock import AsyncMock, MagicMock

import pytest


def _override_config(monkeypatch, **overrides):
    from src.server import tcp_server as tcp_server_module

    new_cfg = dataclasses.replace(tcp_server_module.config, **overrides)
    monkeypatch.setattr(tcp_server_module, "config", new_cfg)
    return new_cfg


class _FakeReader:
    def __init__(self):
        self._gate = asyncio.Event()

    async def read(self, n: int) -> bytes:
        await self._gate.wait()
        return b""

    def release(self) -> None:
        self._gate.set()


class _FakeWriter:
    def __init__(self):
        self._closed = False

    def get_extra_info(self, key: str):
        if key == "peername":
            return ("127.0.0.1", 12345)
        return None

    def write(self, data: bytes) -> None:  # pragma: no cover - not exercised
        pass

    async def drain(self) -> None:  # pragma: no cover
        pass

    def close(self) -> None:
        self._closed = True

    def is_closing(self) -> bool:
        return self._closed


@pytest.mark.asyncio
async def test_handle_connection_closes_after_ttl(monkeypatch):
    from src.server import tcp_server as tcp_server_module

    _override_config(monkeypatch, connection_ttl=1, socket_timeout=10)

    server = tcp_server_module.TcpServer.__new__(tcp_server_module.TcpServer)
    server._connections = {}
    server._publisher = MagicMock()
    server._publisher.publish_device_connected = AsyncMock()
    server._publisher.publish_device_disconnected = AsyncMock()
    server._writer = MagicMock()
    server._writer.flush = AsyncMock(return_value=0)
    server._sample_collector = MagicMock()
    server._sample_collector.collect = AsyncMock()
    server._flespi_validator = None

    reader = _FakeReader()
    writer = _FakeWriter()

    start = time.monotonic()
    await asyncio.wait_for(
        server._handle_connection(reader, writer),
        timeout=5.0,
    )
    elapsed = time.monotonic() - start

    assert elapsed < 4.5, f"handler took {elapsed:.2f}s — TTL was not enforced"
    assert writer.is_closing(), "connection was not closed after TTL"


@pytest.mark.asyncio
async def test_handle_connection_respects_ttl_even_with_recent_activity(monkeypatch):
    from src.server import tcp_server as tcp_server_module

    _override_config(monkeypatch, connection_ttl=1, socket_timeout=10)

    server = tcp_server_module.TcpServer.__new__(tcp_server_module.TcpServer)
    server._connections = {}
    server._publisher = MagicMock()
    server._publisher.publish_device_connected = AsyncMock()
    server._publisher.publish_device_disconnected = AsyncMock()
    server._writer = MagicMock()
    server._writer.flush = AsyncMock(return_value=0)
    server._sample_collector = MagicMock()
    server._sample_collector.collect = AsyncMock()
    server._flespi_validator = None

    class _DrippingReader:
        def __init__(self):
            self._count = 0

        async def read(self, n: int) -> bytes:
            await asyncio.sleep(0.02)
            self._count += 1
            return b"\x99"

    reader = _DrippingReader()
    writer = _FakeWriter()

    start = time.monotonic()
    await asyncio.wait_for(
        server._handle_connection(reader, writer),
        timeout=5.0,
    )
    elapsed = time.monotonic() - start

    assert writer.is_closing()
    assert elapsed < 4.5, (
        f"TTL not honored: elapsed={elapsed:.2f}s "
        f"(configured ttl=1s, socket_timeout=10s)"
    )
