import asyncio
import logging
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from src.config import config
from src.database.models import Device, Telemetry

logger = logging.getLogger(__name__)


class DatabaseWriter:
    def __init__(self, session_factory: async_sessionmaker[AsyncSession]):
        self._session_factory = session_factory
        self._buffer: list[dict[str, Any]] = []
        self._batch_size = config.batch_size
        self._device_cache: dict[str, int] = {}  # imei -> device_id

    def buffer_telemetry(self, imei: str, record: dict[str, Any]) -> None:
        """Add a parsed telemetry record to the write buffer."""
        self._buffer.append({"imei": imei, **record})

    def should_flush(self) -> bool:
        return len(self._buffer) >= self._batch_size

    async def flush(self) -> int:
        """Write all buffered records to the database. Returns number of rows written."""
        if not self._buffer:
            return 0

        rows_to_write = self._buffer.copy()
        self._buffer.clear()
        count = 0

        try:
            async with self._session_factory() as session:
                async with session.begin():
                    for row in rows_to_write:
                        imei = row.pop("imei")
                        device_id = await self._get_or_create_device(session, imei)

                        telemetry = Telemetry(
                            device_id=device_id,
                            recorded_at=row.get("dateTime", datetime.now(timezone.utc)),
                            latitude=row.get("latitude"),
                            longitude=row.get("longitude"),
                            satellites=row.get("satellites"),
                            gps_valid=row.get("gps_valid"),
                            speed=row.get("speed"),
                            direction=row.get("direction"),
                            elevation=row.get("elevation"),
                            hdop=row.get("hdop"),
                            fuel_level=row.get("fuelLevel"),
                            coolant_temp=row.get("coolantTemperature"),
                            engine_rpm=row.get("engineSpeed"),
                            fuel_used=row.get("fuelUsed"),
                            mileage=row.get("mileage"),
                            eco_accel=row.get("eco_accel"),
                            eco_brake=row.get("eco_brake"),
                            eco_cornering=row.get("eco_cornering"),
                            extended_data=row.get("extended_data", {}),
                            raw_packet=row.get("raw_packet"),
                        )
                        session.add(telemetry)
                        count += 1

            logger.info(f"Flushed {count} telemetry rows to database")
        except Exception as e:
            logger.error(f"Failed to flush telemetry: {e}")
            # Put rows back in buffer for retry
            self._buffer = rows_to_write + self._buffer
            raise

        return count

    async def _get_or_create_device(self, session: AsyncSession, imei: str) -> int:
        """Get device_id from cache or create new device record."""
        if imei in self._device_cache:
            return self._device_cache[imei]

        result = await session.execute(select(Device).where(Device.imei == imei))
        device = result.scalar_one_or_none()

        if device is None:
            device = Device(imei=imei)
            session.add(device)
            await session.flush()

        self._device_cache[imei] = device.id
        return device.id
