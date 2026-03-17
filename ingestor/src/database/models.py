"""SQLAlchemy models for Minefy Fleet Tracking Platform.

Entities: Tenant, Contract, Operation, User, user_operations, Device, Vehicle,
Telemetry, Geofence, AlertRule, AlertEvent, ConnectionLog.
"""

import enum
from datetime import date, datetime
from typing import Optional

from geoalchemy2 import Geography
from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    Date,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Index,
    Integer,
    LargeBinary,
    SmallInteger,
    String,
    Table,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


# ---------------------------------------------------------------------------
# Base & Mixins
# ---------------------------------------------------------------------------

class Base(DeclarativeBase):
    pass


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


# ---------------------------------------------------------------------------
# Enums
# ---------------------------------------------------------------------------

class TenantStatus(str, enum.Enum):
    active = "active"
    suspended = "suspended"
    cancelled = "cancelled"


class ContractStatus(str, enum.Enum):
    active = "active"
    expired = "expired"
    cancelled = "cancelled"


class OperationType(str, enum.Enum):
    mining = "mining"
    factory = "factory"
    distribution = "distribution"
    other = "other"


class OperationStatus(str, enum.Enum):
    active = "active"
    inactive = "inactive"


class VehicleType(str, enum.Enum):
    truck = "truck"
    car = "car"
    motorcycle = "motorcycle"
    machine = "machine"
    other = "other"


class VehicleStatus(str, enum.Enum):
    active = "active"
    maintenance = "maintenance"
    inactive = "inactive"


class DeviceRegistrationStatus(str, enum.Enum):
    pending = "pending"
    active = "active"
    suspended = "suspended"
    decommissioned = "decommissioned"


class UserRole(str, enum.Enum):
    super_admin = "super_admin"
    owner = "owner"
    admin = "admin"
    operator = "operator"
    viewer = "viewer"


class UserStatus(str, enum.Enum):
    active = "active"
    inactive = "inactive"
    invited = "invited"


class GeofenceType(str, enum.Enum):
    polygon = "polygon"
    circle = "circle"


class GeofenceTrigger(str, enum.Enum):
    enter = "enter"
    exit = "exit"
    both = "both"


class EntityStatus(str, enum.Enum):
    active = "active"
    inactive = "inactive"


class AlertType(str, enum.Enum):
    speed = "speed"
    geofence = "geofence"
    offline = "offline"
    battery = "battery"
    fuel_drop = "fuel_drop"
    coolant = "coolant"


class VehicleScope(str, enum.Enum):
    all = "all"
    specific = "specific"


class AlertEventStatus(str, enum.Enum):
    new = "new"
    seen = "seen"
    acknowledged = "acknowledged"
    resolved = "resolved"


# ---------------------------------------------------------------------------
# Association Tables
# ---------------------------------------------------------------------------

user_operations = Table(
    "user_operations",
    Base.metadata,
    Column("user_id", Integer, ForeignKey("users.id"), primary_key=True),
    Column("operation_id", Integer, ForeignKey("operations.id"), primary_key=True),
)


# ---------------------------------------------------------------------------
# Models
# ---------------------------------------------------------------------------

class Tenant(TimestampMixin, Base):
    __tablename__ = "tenants"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    cnpj: Mapped[str] = mapped_column(String(14), unique=True, nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(20))
    logo: Mapped[Optional[str]] = mapped_column(String(500))
    status: Mapped[TenantStatus] = mapped_column(
        Enum(TenantStatus, name="tenantstatus"), nullable=False, default=TenantStatus.active
    )
    settings: Mapped[Optional[dict]] = mapped_column(JSONB)

    # Relationships
    contracts = relationship("Contract", back_populates="tenant")
    operations = relationship("Operation", back_populates="tenant")
    devices = relationship("Device", back_populates="tenant")
    users = relationship("User", back_populates="tenant")


class Contract(TimestampMixin, Base):
    __tablename__ = "contracts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tenant_id: Mapped[int] = mapped_column(Integer, ForeignKey("tenants.id"), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[Optional[date]] = mapped_column(Date)
    retention_days: Mapped[int] = mapped_column(Integer, nullable=False, default=90)
    max_devices: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[ContractStatus] = mapped_column(
        Enum(ContractStatus, name="contractstatus"), nullable=False, default=ContractStatus.active
    )
    notes: Mapped[Optional[str]] = mapped_column(Text)

    # Relationships
    tenant = relationship("Tenant", back_populates="contracts")


class Operation(TimestampMixin, Base):
    __tablename__ = "operations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tenant_id: Mapped[int] = mapped_column(Integer, ForeignKey("tenants.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    type: Mapped[OperationType] = mapped_column(
        Enum(OperationType, name="operationtype"), nullable=False
    )
    address: Mapped[Optional[str]] = mapped_column(String(500))
    center_point = mapped_column(Geography("POINT", srid=4326), nullable=True)
    area = mapped_column(Geography("POLYGON", srid=4326), nullable=True)
    timezone: Mapped[str] = mapped_column(
        String(50), nullable=False, default="America/Sao_Paulo"
    )
    status: Mapped[OperationStatus] = mapped_column(
        Enum(OperationStatus, name="operationstatus"), nullable=False, default=OperationStatus.active
    )
    settings: Mapped[Optional[dict]] = mapped_column(JSONB)

    # Relationships
    tenant = relationship("Tenant", back_populates="operations")
    vehicles = relationship("Vehicle", back_populates="operation")
    geofences = relationship("Geofence", back_populates="operation")
    alert_rules = relationship("AlertRule", back_populates="operation")
    users = relationship("User", secondary=user_operations, back_populates="operations")


class User(TimestampMixin, Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tenant_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("tenants.id"))
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(Enum(UserRole, name="userrole"), nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(20))
    avatar: Mapped[Optional[str]] = mapped_column(String(500))
    status: Mapped[UserStatus] = mapped_column(
        Enum(UserStatus, name="userstatus"), nullable=False, default=UserStatus.active
    )
    last_login: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    preferences: Mapped[Optional[dict]] = mapped_column(JSONB)

    # Relationships
    tenant = relationship("Tenant", back_populates="users")
    operations = relationship("Operation", secondary=user_operations, back_populates="users")


class Device(TimestampMixin, Base):
    __tablename__ = "devices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    imei: Mapped[str] = mapped_column(String(15), unique=True, nullable=False, index=True)
    tenant_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("tenants.id"))
    hw_version: Mapped[Optional[int]] = mapped_column(SmallInteger)
    fw_version: Mapped[Optional[int]] = mapped_column(SmallInteger)
    device_id: Mapped[Optional[int]] = mapped_column(Integer)
    registration_status: Mapped[DeviceRegistrationStatus] = mapped_column(
        Enum(DeviceRegistrationStatus, name="deviceregistrationstatus"),
        nullable=False,
        default=DeviceRegistrationStatus.pending,
    )
    first_seen: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    last_seen: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    has_can: Mapped[bool] = mapped_column(Boolean, default=False)

    # Relationships
    tenant = relationship("Tenant", back_populates="devices")
    vehicle = relationship("Vehicle", back_populates="device", uselist=False)


class Vehicle(TimestampMixin, Base):
    __tablename__ = "vehicles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    operation_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("operations.id"), nullable=False
    )
    plate: Mapped[str] = mapped_column(String(10), nullable=False)
    model: Mapped[Optional[str]] = mapped_column(String(100))
    year: Mapped[Optional[int]] = mapped_column(SmallInteger)
    type: Mapped[VehicleType] = mapped_column(
        Enum(VehicleType, name="vehicletype"), nullable=False
    )
    color: Mapped[Optional[str]] = mapped_column(String(30))
    chassis: Mapped[Optional[str]] = mapped_column(String(17))
    current_driver_id: Mapped[Optional[int]] = mapped_column(Integer)  # FK in Phase 2
    current_device_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("devices.id"), unique=True
    )
    status: Mapped[VehicleStatus] = mapped_column(
        Enum(VehicleStatus, name="vehiclestatus"), nullable=False, default=VehicleStatus.active
    )

    # Relationships
    operation = relationship("Operation", back_populates="vehicles")
    device = relationship("Device", back_populates="vehicle", foreign_keys=[current_device_id])


class Telemetry(Base):
    """High-volume telemetry table. No TimestampMixin — uses recorded_at/received_at."""

    __tablename__ = "telemetry"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    device_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("devices.id"), nullable=False, index=True
    )
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    received_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    # PostGIS position (for spatial queries)
    position = mapped_column(Geography("POINT", srid=4326), nullable=True)

    # GPS (redundant lat/lon for fast non-spatial reads)
    latitude: Mapped[Optional[float]] = mapped_column(Float)
    longitude: Mapped[Optional[float]] = mapped_column(Float)
    satellites: Mapped[Optional[int]] = mapped_column(SmallInteger)
    gps_valid: Mapped[Optional[bool]] = mapped_column(Boolean)
    speed: Mapped[Optional[float]] = mapped_column(Float)
    direction: Mapped[Optional[float]] = mapped_column(Float)
    elevation: Mapped[Optional[float]] = mapped_column(Float)
    hdop: Mapped[Optional[float]] = mapped_column(Float)

    # CAN Bus
    fuel_level: Mapped[Optional[float]] = mapped_column(Float)
    coolant_temp: Mapped[Optional[float]] = mapped_column(Float)
    engine_rpm: Mapped[Optional[int]] = mapped_column(Integer)
    fuel_used: Mapped[Optional[float]] = mapped_column(Float)
    mileage: Mapped[Optional[float]] = mapped_column(Float)

    # Eco Drive
    eco_accel: Mapped[Optional[float]] = mapped_column(Float)
    eco_brake: Mapped[Optional[float]] = mapped_column(Float)
    eco_cornering: Mapped[Optional[float]] = mapped_column(Float)

    # Mining Cycle (UserArray tag 0xEA)
    geofence_id: Mapped[Optional[int]] = mapped_column(Integer)
    cycle_start_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    queue_time_secs: Mapped[Optional[int]] = mapped_column(Integer)
    loading_time_secs: Mapped[Optional[int]] = mapped_column(Integer)
    cycle_end_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))

    # Raw/Extended
    extended_data: Mapped[Optional[dict]] = mapped_column(JSONB, default=dict)
    raw_packet: Mapped[Optional[bytes]] = mapped_column(LargeBinary)


class OperationGeofenceStatus(str, enum.Enum):
    pending = "pending"
    active = "active"
    inactive = "inactive"


class OperationGeofence(TimestampMixin, Base):
    __tablename__ = "operation_geofences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    operation_id: Mapped[int] = mapped_column(Integer, ForeignKey("operations.id"), nullable=False)
    device_geofence_id: Mapped[int] = mapped_column(Integer, nullable=False)
    name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    type: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    status: Mapped[OperationGeofenceStatus] = mapped_column(
        Enum(OperationGeofenceStatus, name="operationgeofencestatus", create_type=False),
        nullable=False,
        default=OperationGeofenceStatus.pending,
    )

    __table_args__ = (
        UniqueConstraint("operation_id", "device_geofence_id", name="uq_op_geofence"),
    )


class Geofence(TimestampMixin, Base):
    __tablename__ = "geofences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    operation_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("operations.id"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    type: Mapped[GeofenceType] = mapped_column(
        Enum(GeofenceType, name="geofencetype"), nullable=False
    )
    geometry = mapped_column(Geography(srid=4326), nullable=False)
    color: Mapped[str] = mapped_column(String(7), nullable=False, default="#FF0000")
    trigger_on: Mapped[GeofenceTrigger] = mapped_column(
        Enum(GeofenceTrigger, name="geofencetrigger"),
        nullable=False,
        default=GeofenceTrigger.both,
    )
    active_hours: Mapped[Optional[dict]] = mapped_column(JSONB)
    vehicle_ids = mapped_column(ARRAY(Integer), nullable=True)
    status: Mapped[EntityStatus] = mapped_column(
        Enum(EntityStatus, name="entitystatus"), nullable=False, default=EntityStatus.active
    )

    # Relationships
    operation = relationship("Operation", back_populates="geofences")


class AlertRule(TimestampMixin, Base):
    __tablename__ = "alert_rules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    operation_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("operations.id"), nullable=False
    )
    type: Mapped[AlertType] = mapped_column(
        Enum(AlertType, name="alerttype"), nullable=False
    )
    params: Mapped[dict] = mapped_column(JSONB, nullable=False)
    vehicle_scope: Mapped[VehicleScope] = mapped_column(
        Enum(VehicleScope, name="vehiclescope"),
        nullable=False,
        default=VehicleScope.all,
    )
    vehicle_ids = mapped_column(ARRAY(Integer), nullable=True)
    channels = mapped_column(ARRAY(String), nullable=False)
    active_hours: Mapped[Optional[dict]] = mapped_column(JSONB)
    cooldown_min: Mapped[int] = mapped_column(Integer, nullable=False, default=15)
    status: Mapped[EntityStatus] = mapped_column(
        Enum(EntityStatus, name="entitystatus", create_type=False),
        nullable=False,
        default=EntityStatus.active,
    )

    # Relationships
    operation = relationship("Operation", back_populates="alert_rules")
    events = relationship("AlertEvent", back_populates="alert_rule")


class AlertEvent(Base):
    __tablename__ = "alert_events"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    alert_rule_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("alert_rules.id"), nullable=False
    )
    vehicle_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("vehicles.id"), nullable=False
    )
    device_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("devices.id"), nullable=False
    )
    position = mapped_column(Geography("POINT", srid=4326), nullable=False)
    triggered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    trigger_value: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[AlertEventStatus] = mapped_column(
        Enum(AlertEventStatus, name="alerteventstatus"),
        nullable=False,
        default=AlertEventStatus.new,
    )
    resolved_by: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id"))
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    notes: Mapped[Optional[str]] = mapped_column(Text)

    # Relationships
    alert_rule = relationship("AlertRule", back_populates="events")


class ConnectionLog(Base):
    __tablename__ = "connection_log"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    device_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("devices.id"))
    client_addr: Mapped[Optional[str]] = mapped_column(String(45))
    connected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    disconnected_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    packets_received: Mapped[int] = mapped_column(Integer, default=0)
    bytes_received: Mapped[int] = mapped_column(BigInteger, default=0)


class IngestorLog(Base):
    __tablename__ = "ingestor_logs"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    level: Mapped[str] = mapped_column(String(10), nullable=False)
    logger_name: Mapped[str] = mapped_column(String(100), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    extra_data: Mapped[Optional[dict]] = mapped_column(JSONB)


# ---------------------------------------------------------------------------
# Raw Packet Samples (unique packets for test fixtures)
# ---------------------------------------------------------------------------

class RawPacketSample(Base):
    """Stores unique raw packets (deduplicated by SHA-256) for use as test fixtures."""
    __tablename__ = "raw_packet_samples"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    packet_hash: Mapped[str] = mapped_column(
        String(64), nullable=False, unique=True, index=True
    )
    raw_packet: Mapped[bytes] = mapped_column(LargeBinary, nullable=False)
    packet_hex: Mapped[str] = mapped_column(Text, nullable=False)
    packet_type: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    packet_size: Mapped[int] = mapped_column(Integer, nullable=False)
    device_imei: Mapped[Optional[str]] = mapped_column(String(15), nullable=True)
    record_count: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    parse_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    parsed_preview: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
    collected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    source_ip: Mapped[Optional[str]] = mapped_column(String(45), nullable=True)


# ---------------------------------------------------------------------------
# Parser Divergence (temporary — Flespi validation)
# ---------------------------------------------------------------------------

class ParserDivergence(Base):
    """Stores divergences between local parser and Flespi parser output.
    Temporary table — remove when parser converges with Flespi.
    """
    __tablename__ = "parser_divergences"

    __table_args__ = (
        Index("idx_divergences_imei_ts", "device_imei", "detected_at"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    detected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    device_imei: Mapped[str] = mapped_column(String(15), nullable=False, index=True)
    packet_timestamp: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    divergence_type: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    field_local: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    field_flespi: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    value_local: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    value_flespi: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    raw_packet: Mapped[Optional[bytes]] = mapped_column(LargeBinary, nullable=True)
    local_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    flespi_message: Mapped[Optional[dict]] = mapped_column(JSONB, nullable=True)
