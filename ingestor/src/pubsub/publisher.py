"""Redis Pub/Sub publisher with circuit breaker for the Minefy Ingestor."""

import asyncio
import json
import logging
import time
from datetime import datetime, timezone
from typing import Any

import redis.asyncio as aioredis

from src.config import config

logger = logging.getLogger(__name__)


class CircuitBreaker:
    """Simple circuit breaker: opens after N consecutive failures, resets after cooldown."""

    def __init__(self, failure_threshold: int = 5, cooldown_seconds: float = 30.0):
        self.failure_threshold = failure_threshold
        self.cooldown_seconds = cooldown_seconds
        self._failure_count = 0
        self._opened_at: float | None = None

    @property
    def is_open(self) -> bool:
        if self._opened_at is None:
            return False
        elapsed = time.monotonic() - self._opened_at
        if elapsed >= self.cooldown_seconds:
            # Half-open: allow one attempt
            return False
        return True

    def record_success(self) -> None:
        self._failure_count = 0
        self._opened_at = None

    def record_failure(self) -> None:
        self._failure_count += 1
        if self._failure_count >= self.failure_threshold:
            if self._opened_at is None:
                self._opened_at = time.monotonic()
                logger.warning(
                    "Circuit breaker OPEN after %d consecutive Redis failures. "
                    "Will retry in %.0fs.",
                    self._failure_count,
                    self.cooldown_seconds,
                )


class RedisPublisher:
    """Publishes events to Redis Pub/Sub channels with circuit breaker protection."""

    def __init__(
        self,
        redis_url: str | None = None,
        failure_threshold: int = 5,
        cooldown_seconds: float = 30.0,
    ):
        self._redis_url = redis_url or config.redis_url
        self._client: aioredis.Redis | None = None
        self._circuit = CircuitBreaker(failure_threshold, cooldown_seconds)

    async def connect(self) -> None:
        """Connect to Redis. Non-fatal if it fails."""
        try:
            self._client = aioredis.from_url(
                self._redis_url,
                decode_responses=True,
                socket_connect_timeout=5,
            )
            await self._client.ping()
            logger.info("Redis publisher connected to %s", self._redis_url)
        except Exception as e:
            logger.warning("Redis publisher failed to connect: %s (will retry on publish)", e)
            self._client = None

    async def close(self) -> None:
        """Close Redis connection."""
        if self._client:
            try:
                await self._client.aclose()
            except Exception:
                pass
            self._client = None

    async def _publish(self, channel: str, payload: dict[str, Any]) -> None:
        """Internal publish with circuit breaker. Fire-and-forget."""
        if self._circuit.is_open:
            return

        if self._client is None:
            try:
                self._client = aioredis.from_url(
                    self._redis_url,
                    decode_responses=True,
                    socket_connect_timeout=5,
                )
            except Exception as e:
                self._circuit.record_failure()
                logger.debug("Redis reconnect failed: %s", e)
                return

        try:
            message = json.dumps(payload, default=str)
            await self._client.publish(channel, message)
            self._circuit.record_success()
        except Exception as e:
            self._circuit.record_failure()
            logger.debug("Redis publish to %s failed: %s", channel, e)

    def _now_iso(self) -> str:
        return datetime.now(timezone.utc).isoformat()

    async def publish_telemetry_received(
        self,
        device_id: int,
        imei: str,
        tenant_id: int | None,
        record_count: int,
        latest_data: dict[str, Any] | None = None,
    ) -> None:
        """Publish telemetry:received after bulk insert (one per device)."""
        await self._publish(
            "telemetry:received",
            {
                "event": "telemetry:received",
                "timestamp": self._now_iso(),
                "device_id": device_id,
                "imei": imei,
                "tenant_id": tenant_id,
                "record_count": record_count,
                "data": latest_data or {},
            },
        )

    async def publish_device_registered(
        self,
        device_id: int,
        imei: str,
        tenant_id: int | None = None,
        hw_version: int | None = None,
        fw_version: int | None = None,
    ) -> None:
        """Publish device:registered when a new device is auto-registered."""
        await self._publish(
            "device:registered",
            {
                "event": "device:registered",
                "timestamp": self._now_iso(),
                "device_id": device_id,
                "imei": imei,
                "tenant_id": tenant_id,
                "hw_version": hw_version,
                "fw_version": fw_version,
            },
        )

    async def publish_device_connected(
        self, imei: str, client_address: str
    ) -> None:
        """Publish device:connected when a device TCP connection is established."""
        await self._publish(
            "device:connected",
            {
                "event": "device:connected",
                "timestamp": self._now_iso(),
                "imei": imei,
                "client_address": client_address,
            },
        )

    async def publish_device_disconnected(
        self,
        imei: str,
        client_address: str,
        packets_received: int = 0,
        bytes_received: int = 0,
    ) -> None:
        """Publish device:disconnected when a device TCP connection drops."""
        await self._publish(
            "device:disconnected",
            {
                "event": "device:disconnected",
                "timestamp": self._now_iso(),
                "imei": imei,
                "client_address": client_address,
                "packets_received": packets_received,
                "bytes_received": bytes_received,
            },
        )
