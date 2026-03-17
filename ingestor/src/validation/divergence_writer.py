"""Writes parser divergences to the database with deduplication."""

from __future__ import annotations

import json
import logging
import time
from datetime import datetime
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.database.models import ParserDivergence

logger = logging.getLogger(__name__)

_DEDUP_TTL = 600  # 10 minutes


class _SafeEncoder(json.JSONEncoder):
    """JSON encoder that handles datetime and bytes."""
    def default(self, o: Any) -> Any:
        if isinstance(o, datetime):
            return o.isoformat()
        if isinstance(o, bytes):
            return o.hex()
        return super().default(o)


class DivergenceWriter:
    def __init__(self, session_factory: async_sessionmaker[AsyncSession]):
        self._session_factory = session_factory
        self._dedup_cache: dict[tuple, float] = {}
        self._dedup_skip_count: int = 0

    def should_write(self, key: tuple[str, str | None, str | None]) -> bool:
        now = time.monotonic()
        last_seen = self._dedup_cache.get(key)
        if last_seen is not None and (now - last_seen) < _DEDUP_TTL:
            self._dedup_skip_count += 1
            if self._dedup_skip_count % 100 == 0:
                logger.info(f"Flespi validation: skipped {self._dedup_skip_count} duplicate divergences")
            return False
        self._dedup_cache[key] = now
        # Evict expired entries to prevent unbounded growth
        if len(self._dedup_cache) > 500:
            cutoff = now - _DEDUP_TTL
            self._dedup_cache = {k: v for k, v in self._dedup_cache.items() if v >= cutoff}
        return True

    async def write_divergence(
        self,
        device_imei: str,
        packet_timestamp: datetime | None,
        divergence_type: str,
        field_local: str | None,
        field_flespi: str | None,
        value_local: Any | None,
        value_flespi: Any | None,
        raw_packet: bytes | None,
        local_error: str | None,
        flespi_message: dict | None,
    ) -> None:
        dedup_key = (divergence_type, field_local, field_flespi)
        if not self.should_write(dedup_key):
            return

        row = ParserDivergence(
            device_imei=device_imei,
            packet_timestamp=packet_timestamp,
            divergence_type=divergence_type,
            field_local=field_local,
            field_flespi=field_flespi,
            value_local=json.dumps(value_local, cls=_SafeEncoder) if value_local is not None else None,
            value_flespi=json.dumps(value_flespi, cls=_SafeEncoder) if value_flespi is not None else None,
            raw_packet=raw_packet,
            local_error=local_error,
            flespi_message=flespi_message,
        )

        try:
            async with self._session_factory() as session:
                session.add(row)
                await session.commit()
        except Exception:
            logger.exception("Failed to write parser divergence")
