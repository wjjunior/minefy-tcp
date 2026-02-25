"""Tests for Redis Pub/Sub publisher with circuit breaker."""

import asyncio
import json
import time
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from src.pubsub.publisher import CircuitBreaker, RedisPublisher


class TestCircuitBreaker:
    def test_starts_closed(self):
        cb = CircuitBreaker(failure_threshold=3, cooldown_seconds=10)
        assert cb.is_open is False

    def test_opens_after_threshold(self):
        cb = CircuitBreaker(failure_threshold=3, cooldown_seconds=10)
        cb.record_failure()
        cb.record_failure()
        assert cb.is_open is False
        cb.record_failure()
        assert cb.is_open is True

    def test_success_resets_count(self):
        cb = CircuitBreaker(failure_threshold=3, cooldown_seconds=10)
        cb.record_failure()
        cb.record_failure()
        cb.record_success()
        cb.record_failure()
        cb.record_failure()
        assert cb.is_open is False

    def test_resets_after_cooldown(self):
        cb = CircuitBreaker(failure_threshold=2, cooldown_seconds=0.1)
        cb.record_failure()
        cb.record_failure()
        assert cb.is_open is True
        time.sleep(0.15)
        assert cb.is_open is False  # half-open


class TestRedisPublisher:
    @pytest.fixture
    def mock_redis(self):
        client = AsyncMock()
        client.publish = AsyncMock(return_value=1)
        client.ping = AsyncMock()
        client.aclose = AsyncMock()
        return client

    @pytest.fixture
    def publisher(self, mock_redis):
        pub = RedisPublisher(redis_url="redis://localhost:6379/0")
        pub._client = mock_redis
        return pub

    async def test_publish_telemetry_received(self, publisher, mock_redis):
        await publisher.publish_telemetry_received(
            device_id=1,
            imei="123456789012345",
            tenant_id=10,
            record_count=5,
            latest_data={"latitude": -23.5, "longitude": -46.6},
        )
        mock_redis.publish.assert_called_once()
        channel, message = mock_redis.publish.call_args[0]
        assert channel == "telemetry:received"
        payload = json.loads(message)
        assert payload["event"] == "telemetry:received"
        assert payload["device_id"] == 1
        assert payload["imei"] == "123456789012345"
        assert payload["tenant_id"] == 10
        assert payload["record_count"] == 5

    async def test_publish_device_registered(self, publisher, mock_redis):
        await publisher.publish_device_registered(
            device_id=42, imei="111222333444555", tenant_id=5
        )
        channel, message = mock_redis.publish.call_args[0]
        assert channel == "device:registered"
        payload = json.loads(message)
        assert payload["device_id"] == 42

    async def test_publish_device_connected(self, publisher, mock_redis):
        await publisher.publish_device_connected(imei="111", client_address="1.2.3.4:5000")
        channel, _ = mock_redis.publish.call_args[0]
        assert channel == "device:connected"

    async def test_publish_device_disconnected(self, publisher, mock_redis):
        await publisher.publish_device_disconnected(
            imei="111", client_address="1.2.3.4:5000", packets_received=10, bytes_received=2048
        )
        channel, message = mock_redis.publish.call_args[0]
        assert channel == "device:disconnected"
        payload = json.loads(message)
        assert payload["packets_received"] == 10

    async def test_circuit_breaker_blocks_publish(self, publisher, mock_redis):
        mock_redis.publish.side_effect = ConnectionError("Redis down")
        # Trigger failures to open circuit
        for _ in range(5):
            await publisher.publish_device_connected(imei="x", client_address="y")
        # Circuit should be open, no more calls
        mock_redis.publish.reset_mock()
        await publisher.publish_device_connected(imei="x", client_address="y")
        mock_redis.publish.assert_not_called()

    async def test_redis_failure_does_not_raise(self, publisher, mock_redis):
        mock_redis.publish.side_effect = ConnectionError("Redis down")
        # Should not raise
        await publisher.publish_telemetry_received(
            device_id=1, imei="x", tenant_id=1, record_count=1
        )

    async def test_circuit_breaker_resets_after_cooldown(self, publisher, mock_redis):
        pub = RedisPublisher(
            redis_url="redis://localhost:6379/0",
            failure_threshold=2,
            cooldown_seconds=0.1,
        )
        pub._client = mock_redis
        mock_redis.publish.side_effect = ConnectionError("fail")
        await pub.publish_device_connected(imei="x", client_address="y")
        await pub.publish_device_connected(imei="x", client_address="y")
        # Circuit open
        mock_redis.publish.reset_mock()
        await pub.publish_device_connected(imei="x", client_address="y")
        mock_redis.publish.assert_not_called()
        # Wait for cooldown
        await asyncio.sleep(0.15)
        mock_redis.publish.side_effect = None  # Redis back
        await pub.publish_device_connected(imei="x", client_address="y")
        mock_redis.publish.assert_called_once()
