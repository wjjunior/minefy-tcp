# Tech Spec — MNY-6: Data Model + Migrations (PostgreSQL + PostGIS)

> **Stories:** MNY-18, MNY-23, MNY-33
> **Author:** Sebas Tian (Tech Lead)
> **Date:** 2026-02-24
> **Status:** Ready for Development

---

## 1. Overview

Restructure the project into the monorepo layout (`ingestor/`), evolve the SQLAlchemy models to support multi-tenancy with all of the Grimoire entities, and generate migrations with PostGIS.

## 2. Current State

The ingestor code lives in `src/` (root). Already in place:
- `src/database/models.py` — Device, Telemetry, ConnectionLog (no multi-tenancy)
- `src/database/engine.py` — AsyncEngine
- `src/config.py` — Config dataclass
- `alembic/` + `alembic.ini` — configured
- `alembic/versions/b1b41b0f572c_initial_schema.py` — existing migration
- `pyproject.toml` — base dependencies
- `Dockerfile` — points to `src/`

## 3. Execution Plan

### 3.1 — MNY-18: Ingestor project setup + Alembic

#### Sub-task MNY-19: Create ingestor folder structure

Move the full structure into `ingestor/`:

```
minefy-tcp/
├── ingestor/
│   ├── src/
│   │   ├── __init__.py
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── database/
│   │   │   ├── __init__.py
│   │   │   ├── engine.py
│   │   │   ├── models.py
│   │   │   └── writer.py
│   │   ├── protocol/
│   │   │   ├── __init__.py
│   │   │   ├── crc.py
│   │   │   ├── tags.py
│   │   │   ├── ext_tags.py
│   │   │   ├── tag_parsers.py
│   │   │   └── packet_parser.py
│   │   ├── server/
│   │   │   ├── __init__.py
│   │   │   ├── tcp_server.py
│   │   │   └── connection.py
│   │   └── utils/
│   │       ├── __init__.py
│   │       └── logging.py
│   ├── tests/
│   │   └── (move all tests)
│   ├── alembic/
│   │   ├── env.py
│   │   ├── script.py.mako
│   │   ├── README
│   │   └── versions/
│   ├── scripts/
│   │   └── simulate_device.py
│   ├── alembic.ini
│   ├── pyproject.toml
│   └── Dockerfile
```

**Actions:**
1. `mkdir -p ingestor`
2. `git mv src/ ingestor/src/`
3. `git mv tests/ ingestor/tests/`
4. `git mv alembic/ ingestor/alembic/`
5. `git mv alembic.ini ingestor/`
6. `git mv pyproject.toml ingestor/`
7. `git mv Dockerfile ingestor/`
8. `git mv scripts/ ingestor/scripts/`
9. Update imports if needed (module paths don't change because `src` is still the package)
10. Update `docker-compose.yml` to use build context `./ingestor`
11. Update `Dockerfile` paths if needed

#### Sub-task MNY-20: Create pyproject.toml with dependencies

Update `ingestor/pyproject.toml`:

```toml
[project]
name = "minefy-ingestor"
version = "0.1.0"
description = "Minefy TCP telemetry ingestor - GalileoSky protocol"
requires-python = ">=3.12"
dependencies = [
    "sqlalchemy[asyncio]>=2.0",
    "asyncpg>=0.29",
    "crcmod>=1.7",
    "alembic>=1.13",
    "python-dotenv>=1.0",
    "geoalchemy2>=0.15",
    "redis>=5.0",
]

[project.optional-dependencies]
dev = [
    "pytest>=8.0",
    "pytest-asyncio>=0.23",
    "pytest-cov>=4.0",
]

[tool.setuptools.packages.find]
include = ["src*"]

[tool.pytest.ini_options]
testpaths = ["tests"]
asyncio_mode = "auto"
```

**New dependencies:**
- `geoalchemy2>=0.15` — PostGIS types for SQLAlchemy
- `redis>=5.0` — for event publishing (prep)

#### Sub-task MNY-21: Configure Alembic for async migrations

Alembic is already configured for async in `alembic/env.py`. Verify that:
1. `target_metadata = Base.metadata` points to the updated Base
2. `run_migrations_online()` uses `create_async_engine`
3. `sqlalchemy.url` is loaded from env var or `.env`

Update `alembic/env.py` to import `geoalchemy2` (required so PostGIS types are recognized by autogenerate).

#### Sub-task MNY-22: Create config.py and database/engine.py

Config already exists. Add to `config.py`:
```python
redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
```

Engine already exists. Verify appropriate pool settings:
```python
engine = create_async_engine(
    config.database_url,
    pool_size=10,
    max_overflow=20,
    pool_pre_ping=True,
)
```

---

### 3.2 — MNY-23: SQLAlchemy Models (Core Entities)

#### Base and Mixins

Create a mixin for timestamps and soft delete:

```python
# src/database/models.py

import enum
from datetime import datetime, date
from typing import Optional

from geoalchemy2 import Geography
from sqlalchemy import (
    BigInteger, Boolean, Column, Date, DateTime, Enum, Float,
    ForeignKey, Integer, SmallInteger, String, Text, func,
    LargeBinary, UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
```

#### Enums

```python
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
```

#### Sub-task MNY-24: Tenant + Contract models

```python
class Tenant(TimestampMixin, Base):
    __tablename__ = "tenants"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    cnpj: Mapped[str] = mapped_column(String(14), unique=True, nullable=False)
    email: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(20))
    logo: Mapped[Optional[str]] = mapped_column(String(500))
    status: Mapped[TenantStatus] = mapped_column(
        Enum(TenantStatus), nullable=False, default=TenantStatus.active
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
        Enum(ContractStatus), nullable=False, default=ContractStatus.active
    )
    notes: Mapped[Optional[str]] = mapped_column(Text)

    # Relationships
    tenant = relationship("Tenant", back_populates="contracts")
```

#### Sub-task MNY-25: User model + user_operations

```python
# Association table
user_operations = Table(
    "user_operations",
    Base.metadata,
    Column("user_id", Integer, ForeignKey("users.id"), primary_key=True),
    Column("operation_id", Integer, ForeignKey("operations.id"), primary_key=True),
)


class User(TimestampMixin, Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tenant_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("tenants.id"))
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(Enum(UserRole), nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(20))
    avatar: Mapped[Optional[str]] = mapped_column(String(500))
    status: Mapped[UserStatus] = mapped_column(
        Enum(UserStatus), nullable=False, default=UserStatus.active
    )
    last_login: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    preferences: Mapped[Optional[dict]] = mapped_column(JSONB)

    # Relationships
    tenant = relationship("Tenant", back_populates="users")
    operations = relationship("Operation", secondary=user_operations, back_populates="users")
```

#### Sub-task MNY-26: Operation model

```python
class Operation(TimestampMixin, Base):
    __tablename__ = "operations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    tenant_id: Mapped[int] = mapped_column(Integer, ForeignKey("tenants.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    type: Mapped[OperationType] = mapped_column(Enum(OperationType), nullable=False)
    address: Mapped[Optional[str]] = mapped_column(String(500))
    center_point = mapped_column(Geography("POINT", srid=4326), nullable=True)
    area = mapped_column(Geography("POLYGON", srid=4326), nullable=True)
    timezone: Mapped[str] = mapped_column(String(50), nullable=False, default="America/Sao_Paulo")
    status: Mapped[OperationStatus] = mapped_column(
        Enum(OperationStatus), nullable=False, default=OperationStatus.active
    )
    settings: Mapped[Optional[dict]] = mapped_column(JSONB)

    # Relationships
    tenant = relationship("Tenant", back_populates="operations")
    vehicles = relationship("Vehicle", back_populates="operation")
    geofences = relationship("Geofence", back_populates="operation")
    alert_rules = relationship("AlertRule", back_populates="operation")
    users = relationship("User", secondary=user_operations, back_populates="operations")
```

#### Sub-task MNY-27: Device model (evolution)

Evolve existing Device model:

```python
class Device(TimestampMixin, Base):
    __tablename__ = "devices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    imei: Mapped[str] = mapped_column(String(15), unique=True, nullable=False, index=True)
    tenant_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("tenants.id"))
    hw_version: Mapped[Optional[int]] = mapped_column(SmallInteger)
    fw_version: Mapped[Optional[int]] = mapped_column(SmallInteger)
    device_id: Mapped[Optional[int]] = mapped_column(Integer)
    registration_status: Mapped[DeviceRegistrationStatus] = mapped_column(
        Enum(DeviceRegistrationStatus), nullable=False, default=DeviceRegistrationStatus.pending
    )
    first_seen: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_seen: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    # Relationships
    tenant = relationship("Tenant", back_populates="devices")
    vehicle = relationship("Vehicle", back_populates="device", uselist=False)
```

#### Sub-task MNY-28: Vehicle model

```python
class Vehicle(TimestampMixin, Base):
    __tablename__ = "vehicles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    operation_id: Mapped[int] = mapped_column(Integer, ForeignKey("operations.id"), nullable=False)
    plate: Mapped[str] = mapped_column(String(10), nullable=False)
    model: Mapped[Optional[str]] = mapped_column(String(100))
    year: Mapped[Optional[int]] = mapped_column(SmallInteger)
    type: Mapped[VehicleType] = mapped_column(Enum(VehicleType), nullable=False)
    color: Mapped[Optional[str]] = mapped_column(String(30))
    chassis: Mapped[Optional[str]] = mapped_column(String(17))
    current_driver_id: Mapped[Optional[int]] = mapped_column(Integer)  # FK added in Phase 2
    current_device_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("devices.id"), unique=True
    )
    status: Mapped[VehicleStatus] = mapped_column(
        Enum(VehicleStatus), nullable=False, default=VehicleStatus.active
    )

    # Relationships
    operation = relationship("Operation", back_populates="vehicles")
    device = relationship("Device", back_populates="vehicle", foreign_keys=[current_device_id])
```

#### Sub-task MNY-29: Telemetry model (evolution)

Add PostGIS `position` column to existing Telemetry:

```python
class Telemetry(Base):
    __tablename__ = "telemetry"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    device_id: Mapped[int] = mapped_column(Integer, ForeignKey("devices.id"), nullable=False, index=True)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # PostGIS position
    position = mapped_column(Geography("POINT", srid=4326), nullable=True)

    # GPS (redundant for fast reads)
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

    # Eco
    eco_accel: Mapped[Optional[float]] = mapped_column(Float)
    eco_brake: Mapped[Optional[float]] = mapped_column(Float)
    eco_cornering: Mapped[Optional[float]] = mapped_column(Float)

    # Raw/Extended
    extended_data: Mapped[Optional[dict]] = mapped_column(JSONB, default=dict)
    raw_packet: Mapped[Optional[bytes]] = mapped_column(LargeBinary)
```

**Note:** Telemetry does NOT use TimestampMixin (high-volume table, uses recorded_at/received_at).

#### Sub-task MNY-30: Geofence model

```python
class Geofence(TimestampMixin, Base):
    __tablename__ = "geofences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    operation_id: Mapped[int] = mapped_column(Integer, ForeignKey("operations.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    type: Mapped[GeofenceType] = mapped_column(Enum(GeofenceType), nullable=False)
    geometry = mapped_column(Geography(srid=4326), nullable=False)
    color: Mapped[str] = mapped_column(String(7), nullable=False, default="#FF0000")
    trigger_on: Mapped[GeofenceTrigger] = mapped_column(
        Enum(GeofenceTrigger), nullable=False, default=GeofenceTrigger.both
    )
    active_hours: Mapped[Optional[dict]] = mapped_column(JSONB)
    vehicle_ids = mapped_column(ARRAY(Integer), nullable=True)
    status: Mapped[EntityStatus] = mapped_column(
        Enum(EntityStatus), nullable=False, default=EntityStatus.active
    )

    # Relationships
    operation = relationship("Operation", back_populates="geofences")
```

#### Sub-task MNY-31: AlertRule + AlertEvent models

```python
class AlertRule(TimestampMixin, Base):
    __tablename__ = "alert_rules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    operation_id: Mapped[int] = mapped_column(Integer, ForeignKey("operations.id"), nullable=False)
    type: Mapped[AlertType] = mapped_column(Enum(AlertType), nullable=False)
    params: Mapped[dict] = mapped_column(JSONB, nullable=False)
    vehicle_scope: Mapped[VehicleScope] = mapped_column(Enum(VehicleScope), nullable=False, default=VehicleScope.all)
    vehicle_ids = mapped_column(ARRAY(Integer), nullable=True)
    channels = mapped_column(ARRAY(String), nullable=False)
    active_hours: Mapped[Optional[dict]] = mapped_column(JSONB)
    cooldown_min: Mapped[int] = mapped_column(Integer, nullable=False, default=15)
    status: Mapped[EntityStatus] = mapped_column(
        Enum(EntityStatus), nullable=False, default=EntityStatus.active
    )

    # Relationships
    operation = relationship("Operation", back_populates="alert_rules")
    events = relationship("AlertEvent", back_populates="alert_rule")


class AlertEvent(Base):
    __tablename__ = "alert_events"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    alert_rule_id: Mapped[int] = mapped_column(Integer, ForeignKey("alert_rules.id"), nullable=False)
    vehicle_id: Mapped[int] = mapped_column(Integer, ForeignKey("vehicles.id"), nullable=False)
    device_id: Mapped[int] = mapped_column(Integer, ForeignKey("devices.id"), nullable=False)
    position = mapped_column(Geography("POINT", srid=4326), nullable=False)
    triggered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    trigger_value: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[AlertEventStatus] = mapped_column(
        Enum(AlertEventStatus), nullable=False, default=AlertEventStatus.new
    )
    resolved_by: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("users.id"))
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    notes: Mapped[Optional[str]] = mapped_column(Text)

    # Relationships
    alert_rule = relationship("AlertRule", back_populates="events")
```

#### Sub-task MNY-32: ConnectionLog model (evolution)

Keep it as is — already functional. Just make sure `bytes_received` exists (it is in the migration but not in the current model — add it).

---

### 3.3 — MNY-33: Alembic migrations + PostGIS

#### Sub-task MNY-34: Migration: enable PostGIS

Create a new migration (do not modify the existing one):

```python
def upgrade():
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis")

def downgrade():
    op.execute("DROP EXTENSION IF EXISTS postgis CASCADE")
```

#### Sub-task MNY-35: Migration: initial tables

Use `alembic revision --autogenerate -m "add multi-tenancy entities"`.

This will generate:
- CREATE TABLE tenants, contracts, operations, users, user_operations, vehicles, geofences, alert_rules, alert_events
- ALTER TABLE devices ADD tenant_id, registration_status; DROP is_active (replaced by registration_status)
- ALTER TABLE telemetry ADD position (Geography)
- ALTER TABLE connection_log ADD bytes_received (if missing)

**IMPORTANT:** Review the autogenerate output before applying. PostGIS columns and enums may need manual adjustment.

#### Sub-task MNY-36: Migration: create indexes

In the same migration or a separate one:

```python
# Telemetry performance indices
op.create_index("ix_telemetry_device_recorded", "telemetry", ["device_id", sa.text("recorded_at DESC")])
op.create_index("ix_telemetry_position", "telemetry", ["position"], postgresql_using="gist")

# Geofence spatial index
op.create_index("ix_geofences_geometry", "geofences", ["geometry"], postgresql_using="gist")

# AlertEvent lookup
op.create_index("ix_alert_events_rule_triggered", "alert_events", ["alert_rule_id", "triggered_at"])

# Device tenant lookup
op.create_index("ix_devices_tenant", "devices", ["tenant_id"])

# User tenant lookup
op.create_index("ix_users_tenant", "users", ["tenant_id"])
op.create_index("ix_users_email", "users", ["email"], unique=True)
```

#### Sub-task MNY-37: Script: seed data

Create `ingestor/scripts/seed.py`:

```python
"""Seed script - creates demo tenant, admin user, and sample operation."""

async def seed():
    # 1. Create demo tenant
    tenant = Tenant(name="Demo Mining Corp", cnpj="12345678000100", email="admin@demo.com", status=TenantStatus.active)

    # 2. Create contract
    contract = Contract(tenant=tenant, start_date=date.today(), retention_days=90, max_devices=50, status=ContractStatus.active)

    # 3. Create operation
    operation = Operation(tenant=tenant, name="Demo Mine", type=OperationType.mining, timezone="America/Sao_Paulo")

    # 4. Create admin user (password: "admin123")
    user = User(tenant=tenant, name="Admin Demo", email="admin@demo.com",
                password_hash=bcrypt_hash("admin123"), role=UserRole.admin)
    user.operations.append(operation)
```

#### Sub-task MNY-38: Tests: migrations up/down

Create `ingestor/tests/test_migrations.py`:
- Test `alembic upgrade head` succeeds
- Test `alembic downgrade base` succeeds
- Test all tables exist after upgrade
- Test PostGIS extension is enabled

---

## 4. Watch-outs

1. **Existing migration:** `b1b41b0f572c_initial_schema.py` already exists. New migrations must be incremental (don't rewrite it).
2. **Device model change:** The `is_active` field is replaced by the `registration_status` enum. The migration needs to migrate data: `is_active=true → active`, `is_active=false → suspended`.
3. **Imports in the codebase:** When moving to `ingestor/`, verify that `src.database.models`, `src.config`, etc. still work (the `src` package lives inside `ingestor/` but the Dockerfile copies `src/` to `/app/src/`).
4. **GeoAlchemy2:** Must be imported in `alembic/env.py` so autogenerate recognizes Geography columns.
5. **bytes_received:** Exists in the initial migration but NOT in the current ConnectionLog model. Add it to the model.
6. **Existing tests:** Must keep passing after the restructure.

## 5. Execution Order

```
MNY-19 → MNY-20 → MNY-21 → MNY-22  (Setup - can be done in quick succession)
    ↓
MNY-24 → MNY-25 → MNY-26 → MNY-27 → MNY-28 → MNY-29 → MNY-30 → MNY-31 → MNY-32  (Models)
    ↓
MNY-34 → MNY-35 → MNY-36 → MNY-37 → MNY-38  (Migrations)
```

## 6. Branch

`feature/MNY-6-modelo-dados-migrations`

Granular commits per sub-task: `feat(MNY-19): restructure to ingestor/ layout`
