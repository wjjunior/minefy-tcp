"""Collects unique raw packets for use as test fixtures.

Deduplicates by SHA-256 hash — each unique packet is stored only once.
Runs fire-and-forget so it never blocks the main TCP ingest loop.
"""
import hashlib
import logging
from datetime import datetime, date, time
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.database.models import RawPacketSample

logger = logging.getLogger(__name__)


class SampleCollector:
    def __init__(self, session_factory: async_sessionmaker[AsyncSession]):
        self._session_factory = session_factory
        self._seen_hashes: set[str] = set()

    async def load_existing_hashes(self) -> None:
        """Pre-load known hashes from DB to avoid redundant queries."""
        try:
            async with self._session_factory() as session:
                result = await session.execute(
                    select(RawPacketSample.packet_hash)
                )
                self._seen_hashes = {row[0] for row in result.all()}
                logger.info(f"SampleCollector loaded {len(self._seen_hashes)} existing packet hashes")
        except Exception as e:
            logger.warning(f"SampleCollector failed to load hashes: {e}")

    async def collect(
        self,
        raw_packet: bytes,
        packet_type: str,
        record_count: int,
        device_imei: str | None = None,
        parse_error: str | None = None,
        parsed_preview: dict[str, Any] | None = None,
        source_ip: str | None = None,
    ) -> bool:
        """Store a raw packet if it hasn't been seen before.

        Returns True if the packet was new and stored, False if duplicate.
        """
        packet_hash = hashlib.sha256(raw_packet).hexdigest()

        if packet_hash in self._seen_hashes:
            return False

        self._seen_hashes.add(packet_hash)

        try:
            async with self._session_factory() as session:
                async with session.begin():
                    # Double-check in DB (another instance may have inserted)
                    exists = await session.execute(
                        select(RawPacketSample.id).where(
                            RawPacketSample.packet_hash == packet_hash
                        )
                    )
                    if exists.scalar_one_or_none() is not None:
                        return False

                    sample = RawPacketSample(
                        packet_hash=packet_hash,
                        raw_packet=raw_packet,
                        packet_hex=raw_packet.hex(),
                        packet_type=packet_type,
                        packet_size=len(raw_packet),
                        device_imei=device_imei,
                        record_count=record_count,
                        parse_error=parse_error,
                        parsed_preview=_safe_preview(parsed_preview),
                        source_ip=source_ip,
                    )
                    session.add(sample)

            logger.info(
                f"New packet sample collected: {packet_type} "
                f"{len(raw_packet)}B imei={device_imei} hash={packet_hash[:12]}..."
            )
            return True
        except Exception as e:
            logger.warning(f"SampleCollector failed to store packet: {e}")
            self._seen_hashes.discard(packet_hash)
            return False

    @property
    def unique_count(self) -> int:
        return len(self._seen_hashes)


def _safe_preview(preview: dict | None) -> dict | None:
    """Strip non-JSON-serializable values from preview dict."""
    if not preview:
        return None
    clean = {}
    for k, v in preview.items():
        if isinstance(v, bytes):
            continue
        if isinstance(v, float) and (v != v):  # NaN check
            continue
        if isinstance(v, datetime):
            clean[k] = v.isoformat()
            continue
        if isinstance(v, (date, time)):
            clean[k] = v.isoformat()
            continue
        clean[k] = v
    return clean or None
