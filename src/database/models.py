from datetime import datetime

from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    LargeBinary,
    SmallInteger,
    String,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Device(Base):
    __tablename__ = "devices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    imei: Mapped[str] = mapped_column(String(15), unique=True, nullable=False, index=True)
    hw_version: Mapped[int | None] = mapped_column(SmallInteger)
    fw_version: Mapped[int | None] = mapped_column(SmallInteger)
    device_id: Mapped[int | None] = mapped_column(Integer)
    first_seen: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_seen: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class Telemetry(Base):
    __tablename__ = "telemetry"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    device_id: Mapped[int] = mapped_column(Integer, ForeignKey("devices.id"), nullable=False, index=True)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # GPS
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    satellites: Mapped[int | None] = mapped_column(SmallInteger)
    gps_valid: Mapped[bool | None] = mapped_column(Boolean)
    speed: Mapped[float | None] = mapped_column(Float)
    direction: Mapped[float | None] = mapped_column(Float)
    elevation: Mapped[float | None] = mapped_column(Float)
    hdop: Mapped[float | None] = mapped_column(Float)

    # CAN Bus
    fuel_level: Mapped[float | None] = mapped_column(Float)
    coolant_temp: Mapped[float | None] = mapped_column(Float)
    engine_rpm: Mapped[int | None] = mapped_column(Integer)
    fuel_used: Mapped[float | None] = mapped_column(Float)
    mileage: Mapped[float | None] = mapped_column(Float)

    # Sensors
    eco_accel: Mapped[float | None] = mapped_column(Float)
    eco_brake: Mapped[float | None] = mapped_column(Float)
    eco_cornering: Mapped[float | None] = mapped_column(Float)

    # Raw/Extended
    extended_data: Mapped[dict | None] = mapped_column(JSONB, default=dict)
    raw_packet: Mapped[bytes | None] = mapped_column(LargeBinary)


class ConnectionLog(Base):
    __tablename__ = "connection_log"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    device_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("devices.id"))
    client_addr: Mapped[str | None] = mapped_column(String(45))
    connected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    disconnected_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    packets_received: Mapped[int] = mapped_column(Integer, default=0)
    bytes_received: Mapped[int] = mapped_column(BigInteger, default=0)
