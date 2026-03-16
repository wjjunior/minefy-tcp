import time
from unittest.mock import AsyncMock, MagicMock

import pytest

from src.validation.divergence_writer import DivergenceWriter


@pytest.fixture
def writer():
    session_factory = MagicMock()
    return DivergenceWriter(session_factory)


def test_dedup_cache_skips_duplicate(writer):
    key = ("field_mismatch", "latitude", "position.latitude")
    assert writer.should_write(key) is True
    assert writer.should_write(key) is False


def test_dedup_cache_allows_after_expiry(writer):
    key = ("field_mismatch", "latitude", "position.latitude")
    writer.should_write(key)
    writer._dedup_cache[key] = time.monotonic() - 601
    assert writer.should_write(key) is True


def test_dedup_cache_within_ttl_still_blocked(writer):
    key = ("field_mismatch", "latitude", "position.latitude")
    writer.should_write(key)
    writer._dedup_cache[key] = time.monotonic() - 300
    assert writer.should_write(key) is False


def test_dedup_different_keys_allowed(writer):
    key1 = ("field_mismatch", "latitude", "position.latitude")
    key2 = ("field_mismatch", "speed", "position.speed")
    assert writer.should_write(key1) is True
    assert writer.should_write(key2) is True


@pytest.mark.asyncio
async def test_write_divergence_calls_session(writer):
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
