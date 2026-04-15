"""Temporary Flespi validation layer for parser consistency checking.

Mirrors raw TCP packets to a Flespi Galileosky channel, polls their REST API
for parsed results, and compares field-by-field against local parser output.
Remove when parser converges with Flespi.
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
from datetime import datetime, timezone
from typing import Any

import aiohttp
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.config import Config
from src.validation.divergence_writer import DivergenceWriter
from src.validation.field_mapping import (
    FIELD_MAPPING,
    convert_value,
    extract_flespi_value,
    extract_local_value,
    values_match,
)

logger = logging.getLogger(__name__)

_FLESPI_API_BASE = "https://flespi.io"


class FlespiValidator:
    """Validates local parser output against Flespi's Galileosky parser."""

    def __init__(self, config: Config, session_factory: async_sessionmaker[AsyncSession]):
        self._config = config
        self._divergence_writer = DivergenceWriter(session_factory)
        self._tcp_reader: asyncio.StreamReader | None = None
        self._tcp_writer: asyncio.StreamWriter | None = None
        self._http_session: aiohttp.ClientSession | None = None
        self._ack_drain_task: asyncio.Task | None = None
        self._last_message_count: int | None = None
        self._last_connect_failure: float = 0  # monotonic time of last TCP failure
        self._connect_cooldown: float = 30.0  # seconds between reconnection attempts

    async def validate(
        self,
        raw_packet: bytes,
        parsed_records: list[dict] | None,
        parse_error: str | None,
    ) -> None:
        """Main entry point: mirror packet, poll Flespi, compare results."""
        try:
            await self._mirror_to_flespi(raw_packet)
        except Exception as e:
            logger.warning(f"Flespi mirror failed: {e}")
            return

        flespi_messages = await self._fetch_flespi_messages(parsed_records)
        if not flespi_messages:
            logger.debug("Flespi returned no new messages for this packet")
            return

        if parse_error:
            await self._store_parse_failure(raw_packet, parse_error, flespi_messages)
        elif parsed_records:
            await self._compare_and_store(raw_packet, parsed_records, flespi_messages)

    async def _ensure_tcp_connection(self) -> None:
        if self._tcp_writer is not None and not self._tcp_writer.is_closing():
            return
        # Cooldown to avoid connection storms when Flespi is down.
        # Use time.monotonic() — the same clock source as CircuitBreaker in
        # pubsub/publisher.py — so cooldown arithmetic stays consistent across
        # the process and does not depend on the event loop's time reference.
        now = time.monotonic()
        if now - self._last_connect_failure < self._connect_cooldown:
            raise ConnectionError("Flespi TCP connection in cooldown")
        try:
            self._tcp_reader, self._tcp_writer = await asyncio.open_connection(
                self._config.flespi_channel_host,
                self._config.flespi_channel_port,
            )
            if self._ack_drain_task is None or self._ack_drain_task.done():
                self._ack_drain_task = asyncio.create_task(self._drain_acks())
            logger.info(
                f"Flespi TCP connected to {self._config.flespi_channel_host}:"
                f"{self._config.flespi_channel_port}"
            )
        except Exception as e:
            self._tcp_writer = None
            self._last_connect_failure = now
            raise ConnectionError(f"Cannot connect to Flespi channel: {e}") from e

    async def _drain_acks(self) -> None:
        try:
            while True:
                if self._tcp_reader is None:
                    break
                data = await self._tcp_reader.read(1024)
                if not data:
                    break
                logger.debug(f"Flespi ACK drained: {len(data)} bytes")
        except asyncio.CancelledError:
            return
        except Exception as e:
            logger.debug(f"Flespi ACK drain ended: {e}")
        # Force reconnection on next validate() call
        self._tcp_reader = None
        if self._tcp_writer:
            self._tcp_writer.close()
            self._tcp_writer = None

    async def _mirror_to_flespi(self, raw_packet: bytes) -> None:
        await self._ensure_tcp_connection()
        if self._tcp_writer is None:
            raise ConnectionError("TCP writer not available after connection attempt")
        self._tcp_writer.write(raw_packet)
        await self._tcp_writer.drain()

    def _get_http_session(self) -> aiohttp.ClientSession:
        if self._http_session is None or self._http_session.closed:
            self._http_session = aiohttp.ClientSession(
                headers={"Authorization": f"FlespiToken {self._config.flespi_token}"}
            )
        return self._http_session

    async def _fetch_flespi_messages(
        self, parsed_records: list[dict] | None
    ) -> list[dict]:
        """Poll Flespi API for new messages with retry.

        Known limitation: uses message count offset, which can misalign
        if multiple devices send packets concurrently. Acceptable for 2-3
        devices at low volume.
        """
        session = self._get_http_session()
        url = f"{_FLESPI_API_BASE}/gw/channels/{self._config.flespi_channel_id}/messages"
        expected_count = len(parsed_records) if parsed_records else 1

        for attempt in range(self._config.flespi_poll_max_retries):
            await asyncio.sleep(self._config.flespi_poll_delay)
            try:
                async with session.get(url) as resp:
                    if resp.status != 200:
                        logger.warning(f"Flespi API returned {resp.status}")
                        continue
                    data = await resp.json()
                    messages = data.get("result", [])
                    current_count = len(messages)

                    if self._last_message_count is None:
                        self._last_message_count = current_count
                        return messages[-expected_count:] if messages else []

                    new_count = current_count - self._last_message_count
                    if new_count >= expected_count:
                        new_messages = messages[self._last_message_count:]
                        self._last_message_count = current_count
                        return new_messages

            except Exception as e:
                logger.warning(f"Flespi API poll attempt {attempt + 1} failed: {e}")

        logger.warning("Flespi API: exhausted poll retries")
        return []

    def _compare_records(
        self,
        local_record: dict,
        flespi_msg: dict,
        raw_packet: bytes,
    ) -> list[dict]:
        divergences: list[dict] = []
        imei = local_record.get("imei", "unknown")
        ts = local_record.get("dateTime")
        if isinstance(ts, datetime):
            packet_ts = ts
        elif isinstance(ts, (int, float)):
            packet_ts = datetime.fromtimestamp(ts, tz=timezone.utc)
        else:
            packet_ts = None

        for entry in FIELD_MAPPING:
            local_field = entry["local"]
            flespi_field = entry["flespi"]
            local_val = extract_local_value(local_record, local_field)
            flespi_val = extract_flespi_value(flespi_msg, flespi_field)

            if local_val is None and flespi_val is None:
                continue
            if local_val is not None and flespi_val is None:
                continue
            if local_val is None and flespi_val is not None:
                divergences.append({
                    "device_imei": imei,
                    "packet_timestamp": packet_ts,
                    "divergence_type": "missing_in_local",
                    "field_local": local_field,
                    "field_flespi": flespi_field,
                    "value_local": None,
                    "value_flespi": flespi_val,
                    "raw_packet": raw_packet,
                    "local_error": None,
                    "flespi_message": flespi_msg,
                })
                continue

            converted_local = convert_value(local_val, entry.get("conversion"))
            if not values_match(converted_local, flespi_val, entry["tolerance"]):
                divergences.append({
                    "device_imei": imei,
                    "packet_timestamp": packet_ts,
                    "divergence_type": "field_mismatch",
                    "field_local": local_field,
                    "field_flespi": flespi_field,
                    "value_local": converted_local,
                    "value_flespi": flespi_val,
                    "raw_packet": raw_packet,
                    "local_error": None,
                    "flespi_message": flespi_msg,
                })

        # Discovery mode: log unmapped Flespi fields
        mapped_flespi_fields = {e["flespi"] for e in FIELD_MAPPING}
        system_fields = {"ident", "timestamp", "server.timestamp", "channel.id", "protocol.id",
                         "device.id", "device.name", "device.type.id", "peer"}
        for key in flespi_msg:
            if key not in mapped_flespi_fields and key not in system_fields:
                logger.info(f"Flespi unmapped field: {key}={flespi_msg[key]}")

        return divergences

    async def _compare_and_store(
        self,
        raw_packet: bytes,
        parsed_records: list[dict],
        flespi_messages: list[dict],
    ) -> None:
        pairs = zip(parsed_records, flespi_messages)
        for local_record, flespi_msg in pairs:
            divergences = self._compare_records(local_record, flespi_msg, raw_packet)
            for div in divergences:
                await self._divergence_writer.write_divergence(**div)

        if len(parsed_records) > len(flespi_messages):
            logger.warning(
                f"Flespi returned fewer messages ({len(flespi_messages)}) "
                f"than local records ({len(parsed_records)})"
            )
        elif len(flespi_messages) > len(parsed_records):
            logger.warning(
                f"Flespi returned more messages ({len(flespi_messages)}) "
                f"than local records ({len(parsed_records)})"
            )

    async def _store_parse_failure(
        self,
        raw_packet: bytes,
        parse_error: str,
        flespi_messages: list[dict],
    ) -> None:
        for flespi_msg in flespi_messages:
            imei = flespi_msg.get("ident", "unknown")
            ts = flespi_msg.get("timestamp")
            packet_ts = datetime.fromtimestamp(ts, tz=timezone.utc) if ts else None
            await self._divergence_writer.write_divergence(
                device_imei=imei,
                packet_timestamp=packet_ts,
                divergence_type="parse_failed",
                field_local=None,
                field_flespi=None,
                value_local=None,
                value_flespi=None,
                raw_packet=raw_packet,
                local_error=parse_error,
                flespi_message=flespi_msg,
            )

    async def close(self) -> None:
        if self._ack_drain_task and not self._ack_drain_task.done():
            self._ack_drain_task.cancel()
        if self._tcp_writer:
            self._tcp_writer.close()
            try:
                await self._tcp_writer.wait_closed()
            except Exception:
                pass
        if self._http_session and not self._http_session.closed:
            await self._http_session.close()
