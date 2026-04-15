import asyncio
import inspect
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

import src.validation.flespi_validator as flespi_validator_module
from src.validation.flespi_validator import FlespiValidator


@pytest.fixture
def mock_config():
    cfg = MagicMock()
    cfg.flespi_token = "test_token"
    cfg.flespi_channel_id = 12345
    cfg.flespi_channel_host = "ch12345.flespi.gw"
    cfg.flespi_channel_port = 36876
    cfg.flespi_poll_delay = 0.01
    cfg.flespi_poll_max_retries = 2
    return cfg


@pytest.fixture
def validator(mock_config):
    session_factory = MagicMock()
    return FlespiValidator(mock_config, session_factory)


@pytest.mark.asyncio
async def test_validate_skips_when_mirror_fails(validator):
    validator._mirror_to_flespi = AsyncMock(side_effect=ConnectionRefusedError("refused"))
    # Should not raise
    await validator.validate(
        raw_packet=b"\x01\x00\x05test",
        parsed_records=[{"imei": "867959035419043", "latitude": -23.55}],
        parse_error=None,
    )


@pytest.mark.asyncio
async def test_validate_stores_parse_failure(validator):
    flespi_msg = {"ident": "867959035419043", "position.latitude": -23.55}
    validator._mirror_to_flespi = AsyncMock()
    validator._fetch_flespi_messages = AsyncMock(return_value=[flespi_msg])
    validator._divergence_writer = MagicMock()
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
    local_record = {"latitude": -23.55, "longitude": -46.63, "imei": "867959035419043"}
    flespi_msg = {"position.latitude": -23.56, "position.longitude": -46.63, "ident": "867959035419043"}

    divergences = validator._compare_records(local_record, flespi_msg, b"\x01")
    lat_divs = [d for d in divergences if d["field_local"] == "latitude"]
    assert len(lat_divs) == 1
    assert lat_divs[0]["divergence_type"] == "field_mismatch"


@pytest.mark.asyncio
async def test_compare_detects_missing_in_local(validator):
    local_record = {"imei": "867959035419043"}
    flespi_msg = {"ident": "867959035419043", "position.latitude": -23.55}

    divergences = validator._compare_records(local_record, flespi_msg, b"\x01")
    missing = [d for d in divergences if d["divergence_type"] == "missing_in_local"]
    assert any(d["field_flespi"] == "position.latitude" for d in missing)


@pytest.mark.asyncio
async def test_compare_matching_values_no_divergence(validator):
    local_record = {"latitude": -23.55, "imei": "867959035419043"}
    flespi_msg = {"position.latitude": -23.55, "ident": "867959035419043"}

    divergences = validator._compare_records(local_record, flespi_msg, b"\x01")
    lat_divs = [d for d in divergences if d["field_local"] == "latitude"]
    assert len(lat_divs) == 0


def test_ensure_tcp_connection_uses_monotonic_clock():
    """The reconnection cooldown must use time.monotonic(), not the event loop
    clock.

    ``CircuitBreaker`` in ``pubsub/publisher.py`` already uses
    ``time.monotonic()``. Mixing clock domains here would make cooldown
    calculations wrong whenever the event loop clock and monotonic clock
    drift relative to each other (notably during loop recreation in tests).
    """
    source = inspect.getsource(FlespiValidator._ensure_tcp_connection)
    assert "time.monotonic" in source, (
        "_ensure_tcp_connection must read time.monotonic() for cooldown"
    )
    assert "get_event_loop().time" not in source, (
        "event loop clock must not be used for reconnection cooldown"
    )


@pytest.mark.asyncio
async def test_cooldown_respects_monotonic_clock(monkeypatch, validator):
    """After a failed connect, a second attempt within cooldown must raise
    ConnectionError and the cooldown gate must be computed from time.monotonic."""
    fake_now = [1000.0]

    def fake_monotonic():
        return fake_now[0]

    monkeypatch.setattr(flespi_validator_module.time, "monotonic", fake_monotonic)

    async def boom(*_args, **_kwargs):
        raise OSError("cannot reach host")

    monkeypatch.setattr(flespi_validator_module.asyncio, "open_connection", boom)

    # First attempt fails and arms the cooldown.
    with pytest.raises(ConnectionError):
        await validator._ensure_tcp_connection()

    # Advance monotonic clock by less than the cooldown → still locked out.
    fake_now[0] += validator._connect_cooldown / 2
    with pytest.raises(ConnectionError) as exc:
        await validator._ensure_tcp_connection()
    assert "cooldown" in str(exc.value).lower()

    # Advance past the cooldown → attempt is issued (and fails again here).
    fake_now[0] += validator._connect_cooldown
    with pytest.raises(ConnectionError):
        await validator._ensure_tcp_connection()
    # Cooldown gate was re-armed at the new fake_now.
    assert validator._last_connect_failure == fake_now[0]


@pytest.mark.asyncio
async def test_close_cleans_up(validator):
    validator._tcp_writer = MagicMock()
    validator._tcp_writer.close = MagicMock()
    validator._tcp_writer.is_closing = MagicMock(return_value=False)
    validator._http_session = AsyncMock()
    validator._http_session.closed = False

    await validator.close()

    validator._tcp_writer.close.assert_called_once()
    validator._http_session.close.assert_awaited_once()
