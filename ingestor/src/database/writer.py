import asyncio
import logging
from datetime import datetime, timezone
from typing import Any, TYPE_CHECKING

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.config import config
from src.database.models import Device, Telemetry

if TYPE_CHECKING:
    from src.pubsub.publisher import RedisPublisher

logger = logging.getLogger(__name__)

_INT32_MAX = 2_147_483_647


def _safe_int32(value: int | None) -> int | None:
    """Return None if value exceeds PostgreSQL int4 range, preventing batch insert failures."""
    if value is None:
        return None
    if value > _INT32_MAX or value < -_INT32_MAX:
        logger.warning("Dropping int32 overflow value: %s", value)
        return None
    return value


class DatabaseWriter:
    def __init__(
        self,
        session_factory: async_sessionmaker[AsyncSession],
        publisher: "RedisPublisher | None" = None,
        max_buffer_size: int | None = None,
    ):
        self._session_factory = session_factory
        self._buffer: list[dict[str, Any]] = []
        self._batch_size = config.batch_size
        # Bound on the retry buffer. On repeated flush failures we drop the
        # oldest rows beyond this cap to prevent OOM under a sustained outage.
        self._max_buffer_size = (
            max_buffer_size if max_buffer_size is not None else config.max_buffer_size
        )
        self._device_cache: dict[str, int] = {}  # imei -> device_id
        self._device_tenant_cache: dict[str, int | None] = {}  # imei -> tenant_id
        self._device_operation_cache: dict[str, int | None] = {}  # imei -> operation_id
        self._geofence_registry_cache: set[tuple[int, int]] = set()  # (operation_id, device_geofence_id)
        # Serializes writes to the device_* caches. Multiple connection
        # handlers and the periodic flush task share this writer instance,
        # so cache population (check-then-insert) must be atomic to avoid
        # duplicate inserts and partially populated sibling caches.
        self._device_cache_lock = asyncio.Lock()
        self._publisher = publisher

    def buffer_telemetry(self, imei: str, record: dict[str, Any]) -> None:
        """Add a parsed telemetry record to the write buffer.
        
        The record may include device metadata (hardwareVersion, firmwareVersion, deviceIdentifier)
        which will be used for auto-registration and updates.
        """
        self._buffer.append({**record, "imei": imei})

    def should_flush(self) -> bool:
        return len(self._buffer) >= self._batch_size

    async def flush(self) -> int:
        """Write all buffered records to the database using bulk insert. Returns number of rows written."""
        if not self._buffer:
            return 0

        rows_to_write = self._buffer.copy()
        self._buffer.clear()
        count = 0

        try:
            async with self._session_factory() as session:
                async with session.begin():
                    # Group rows by device to minimize lookups
                    device_groups: dict[str, list[dict]] = {}
                    device_info_map: dict[str, dict] = {}

                    for row in rows_to_write:
                        imei = row.get("imei")
                        if not imei:
                            logger.warning("Skipping telemetry row with missing IMEI")
                            continue
                        
                        # Extract device metadata for auto-registration
                        device_info = {}
                        for key in ["hardwareVersion", "firmwareVersion", "deviceIdentifier"]:
                            if key in row:
                                device_info[key] = row[key]
                        
                        if device_info and imei not in device_info_map:
                            device_info_map[imei] = device_info
                        
                        device_groups.setdefault(imei, []).append(row)

                    # Build bulk insert data
                    bulk_data = []
                    for imei, rows in device_groups.items():
                        device_info = device_info_map.get(imei)
                        device_id = await self._get_or_create_device(session, imei, device_info)
                        for row in rows:
                            bulk_data.append({
                                "device_id": device_id,
                                "recorded_at": row.get("dateTime", datetime.now(timezone.utc)),
                                "latitude": row.get("latitude"),
                                "longitude": row.get("longitude"),
                                "satellites": row.get("satellites"),
                                "gps_valid": row.get("gps_valid"),
                                "speed": row.get("speed"),
                                "direction": row.get("direction"),
                                "elevation": row.get("elevation"),
                                "hdop": row.get("hdop"),
                                "fuel_level": row.get("fuelLevel"),
                                "coolant_temp": row.get("coolantTemperature"),
                                "engine_rpm": row.get("engineSpeed"),
                                "fuel_used": row.get("fuelUsed"),
                                "mileage": row.get("mileage"),
                                "eco_accel": row.get("eco_accel"),
                                "eco_brake": row.get("eco_brake"),
                                "eco_cornering": row.get("eco_cornering"),
                                "geofence_id": _safe_int32(row.get("geofence_id")),
                                "cycle_start_at": row.get("cycle_start_at"),
                                "queue_time_secs": _safe_int32(row.get("stopped_time_secs")),
                                "loading_time_secs": _safe_int32(row.get("moving_time_secs")),
                                "cycle_end_at": row.get("cycle_end_at"),
                                "extended_data": row.get("extended_data", {}),
                                "raw_packet": row.get("raw_packet"),
                            })

                    # Bulk insert all telemetry records at once
                    if bulk_data:
                        await session.execute(
                            Telemetry.__table__.insert(), bulk_data
                        )
                        count = len(bulk_data)

                    # Auto-register new geofences
                    await self._auto_register_geofences(session, device_groups)

            logger.info(f"Flushed {count} telemetry rows to database (bulk insert)")

            # Publish telemetry:received events (fire-and-forget, after commit)
            if self._publisher and count > 0:
                for imei, rows in device_groups.items():
                    device_id = self._device_cache.get(imei)
                    tenant_id = self._device_tenant_cache.get(imei)
                    latest = rows[-1] if rows else {}
                    try:
                        await self._publisher.publish_telemetry_received(
                            device_id=device_id,
                            imei=imei,
                            tenant_id=tenant_id,
                            record_count=len(rows),
                            latest_data={
                                k: v
                                for k, v in latest.items()
                                if k
                                in (
                                    "latitude",
                                    "longitude",
                                    "speed",
                                    "direction",
                                    "satellites",
                                    "gps_valid",
                                    "dateTime",
                                    "fuelLevel",
                                    "engineSpeed",
                                    "coolantTemperature",
                                )
                            },
                        )
                    except Exception:
                        pass  # circuit breaker handles it
        except Exception as e:
            logger.error(f"Failed to flush telemetry: {e}", exc_info=True)
            # Rows still have imei (not popped), safe to retry. Cap the retry
            # buffer so a sustained DB outage can't OOM the process — drop the
            # oldest rows beyond max_buffer_size and keep the most recent.
            new_buffer = rows_to_write + self._buffer
            if len(new_buffer) > self._max_buffer_size:
                dropped = len(new_buffer) - self._max_buffer_size
                new_buffer = new_buffer[-self._max_buffer_size :]
                logger.warning(
                    "Dropping oldest buffered telemetry rows on repeated flush failure",
                    extra={
                        "event": "telemetry_buffer_overflow",
                        "dropped_count": dropped,
                        "buffer_cap": self._max_buffer_size,
                    },
                )
            self._buffer = new_buffer
            raise

        return count

    async def _get_or_create_device(
        self, session: AsyncSession, imei: str, device_info: dict | None = None
    ) -> int:
        """Get device_id from cache or create new device record with auto-registration.

        The check-then-populate path is serialized by ``_device_cache_lock``
        because the writer is shared across connection handlers and the
        periodic flush task. Without the lock, two concurrent flushes could
        both miss the cache, both issue inserts, and leave the three device
        caches (id/tenant/operation) inconsistent.

        Args:
            session: Database session
            imei: Device IMEI
            device_info: Optional dict with hw_version, fw_version, device_id from protocol

        Returns:
            Device ID
        """
        # Fast path without the lock — dict reads are atomic under CPython and
        # this avoids contention for the steady-state cache-hit case.
        cached = self._device_cache.get(imei)
        if cached is not None:
            return cached

        # Slow path: serialize the check-then-populate section so two
        # concurrent flushes for the same IMEI collapse into a single insert
        # and all three device_* caches end up consistent.
        async with self._device_cache_lock:
            cached = self._device_cache.get(imei)
            if cached is not None:
                return cached

            result = await session.execute(select(Device).where(Device.imei == imei))
            device = result.scalar_one_or_none()

            if device is None:
                # Auto-register new device
                device = Device(
                    imei=imei,
                    hw_version=device_info.get("hardwareVersion") if device_info else None,
                    fw_version=device_info.get("firmwareVersion") if device_info else None,
                    device_id=device_info.get("deviceIdentifier") if device_info else None,
                )
                session.add(device)
                await session.flush()

                logger.info(
                    "Auto-registered new device",
                    extra={
                        "event": "device_auto_registered",
                        "imei": imei,
                        "device_id": device.id,
                        "hw_version": device.hw_version,
                        "fw_version": device.fw_version,
                        "device_identifier": device.device_id,
                    },
                )

                # Publish device:registered event (best effort — the circuit
                # breaker inside the publisher handles transient outages).
                if self._publisher:
                    try:
                        await self._publisher.publish_device_registered(
                            device_id=device.id,
                            imei=imei,
                            tenant_id=device.tenant_id,
                            hw_version=device.hw_version,
                            fw_version=device.fw_version,
                        )
                    except Exception as exc:
                        logger.debug(
                            "publish_device_registered suppressed",
                            extra={"event": "pubsub_suppressed", "error": str(exc)},
                        )
            else:
                # Update device metadata if provided
                if device_info:
                    updated = False
                    if "hardwareVersion" in device_info and device.hw_version != device_info["hardwareVersion"]:
                        device.hw_version = device_info["hardwareVersion"]
                        updated = True
                    if "firmwareVersion" in device_info and device.fw_version != device_info["firmwareVersion"]:
                        device.fw_version = device_info["firmwareVersion"]
                        updated = True
                    if "deviceIdentifier" in device_info and device.device_id != device_info["deviceIdentifier"]:
                        device.device_id = device_info["deviceIdentifier"]
                        updated = True

                    if updated:
                        logger.info(
                            "Updated device metadata",
                            extra={
                                "event": "device_metadata_updated",
                                "imei": imei,
                                "device_id": device.id,
                                "hw_version": device.hw_version,
                                "fw_version": device.fw_version,
                                "device_identifier": device.device_id,
                            },
                        )

            self._device_cache[imei] = device.id
            self._device_tenant_cache[imei] = device.tenant_id

            # Cache operation_id via vehicle relationship
            if imei not in self._device_operation_cache:
                op_result = await session.execute(
                    text("SELECT v.operation_id FROM vehicles v WHERE v.current_device_id = :dev_id"),
                    {"dev_id": device.id},
                )
                op_row = op_result.first()
                self._device_operation_cache[imei] = op_row[0] if op_row else None

            return device.id

    async def _auto_register_geofences(
        self, session: AsyncSession, device_groups: dict[str, list[dict]]
    ) -> None:
        """Auto-register new geofence IDs seen in telemetry."""
        for imei, rows in device_groups.items():
            operation_id = self._device_operation_cache.get(imei)
            if operation_id is None:
                continue

            for row in rows:
                gf_id = row.get("geofence_id")
                if not gf_id or gf_id <= 0:
                    continue

                cache_key = (operation_id, gf_id)
                if cache_key in self._geofence_registry_cache:
                    continue

                try:
                    await session.execute(
                        text(
                            "INSERT INTO operation_geofences (operation_id, device_geofence_id, status) "
                            "VALUES (:op_id, :gf_id, 'pending') "
                            "ON CONFLICT (operation_id, device_geofence_id) DO NOTHING"
                        ),
                        {"op_id": operation_id, "gf_id": gf_id},
                    )
                    self._geofence_registry_cache.add(cache_key)
                except Exception as e:
                    logger.warning(f"Failed to auto-register geofence {gf_id} for operation {operation_id}: {e}")
