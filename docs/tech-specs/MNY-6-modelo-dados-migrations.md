# Tech Spec — MNY-6: Modelo de Dados + Migrations (PostgreSQL + PostGIS)

> **Stories:** MNY-18, MNY-23, MNY-33
> **Autor:** Sebas Tian (Tech Lead)
> **Data:** 2026-02-24
> **Status:** Ready for Development

---

## 1. Visão Geral

Reestruturar o projeto para o layout monorepo (`ingestor/`), evoluir os models SQLAlchemy para suportar multi-tenancy com todas as entidades do Grimório, e gerar migrations com PostGIS.

## 2. Estado Atual

O código do ingestor está em `src/` (raiz). Já existem:
- `src/database/models.py` — Device, Telemetry, ConnectionLog (sem multi-tenancy)
- `src/database/engine.py` — AsyncEngine
- `src/config.py` — Config dataclass
- `alembic/` + `alembic.ini` — configurados
- `alembic/versions/b1b41b0f572c_initial_schema.py` — migration existente
- `pyproject.toml` — dependências base
- `Dockerfile` — aponta para `src/`

## 3. Plano de Execução

### 3.1 — MNY-18: Setup do projeto Ingestor + Alembic

#### Sub-task MNY-19: Criar estrutura de pastas do ingestor

Mover toda a estrutura para `ingestor/`:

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
│   │   └── (mover todos os testes)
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

**Ações:**
1. `mkdir -p ingestor`
2. `git mv src/ ingestor/src/`
3. `git mv tests/ ingestor/tests/`
4. `git mv alembic/ ingestor/alembic/`
5. `git mv alembic.ini ingestor/`
6. `git mv pyproject.toml ingestor/`
7. `git mv Dockerfile ingestor/`
8. `git mv scripts/ ingestor/scripts/`
9. Atualizar imports se necessário (module paths não mudam pois `src` continua sendo o package)
10. Atualizar `docker-compose.yml` para build context `./ingestor`
11. Atualizar `Dockerfile` paths se necessário

#### Sub-task MNY-20: Criar pyproject.toml com dependências

Atualizar `ingestor/pyproject.toml`:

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

**Novas dependências:**
- `geoalchemy2>=0.15` — tipos PostGIS para SQLAlchemy
- `redis>=5.0` — para publish de eventos (preparação)

#### Sub-task MNY-21: Configurar Alembic para migrations async

O Alembic já está configurado para async em `alembic/env.py`. Verificar que:
1. `target_metadata = Base.metadata` aponta para o Base atualizado
2. `run_migrations_online()` usa `create_async_engine`
3. `sqlalchemy.url` é carregado de env var ou `.env`

Atualizar `alembic/env.py` para importar `geoalchemy2` (necessário para types PostGIS serem reconhecidos pelo autogenerate).

#### Sub-task MNY-22: Criar config.py e database/engine.py

Config já existe. Adicionar ao `config.py`:
```python
redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
```

Engine já existe. Verificar pool settings adequados:
```python
engine = create_async_engine(
    config.database_url,
    pool_size=10,
    max_overflow=20,
    pool_pre_ping=True,
)
```

---

### 3.2 — MNY-23: Models SQLAlchemy (Entidades Core)

#### Base e Mixins

Criar mixin para timestamps e soft delete:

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

#### Sub-task MNY-24: Model Tenant + Contract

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

#### Sub-task MNY-25: Model User + user_operations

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

#### Sub-task MNY-26: Model Operation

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

#### Sub-task MNY-27: Model Device (evolução)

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

#### Sub-task MNY-28: Model Vehicle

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

#### Sub-task MNY-29: Model Telemetry (evolução)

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

**Nota:** Telemetry NÃO tem TimestampMixin (high-volume table, usa recorded_at/received_at).

#### Sub-task MNY-30: Model Geofence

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

#### Sub-task MNY-31: Model AlertRule + AlertEvent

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

#### Sub-task MNY-32: Model ConnectionLog (evolução)

Manter como está, já funcional. Apenas garantir que `bytes_received` existe (está na migration mas não no model atual — adicionar).

---

### 3.3 — MNY-33: Migrations Alembic + PostGIS

#### Sub-task MNY-34: Migration: habilitar PostGIS

Criar nova migration (não modificar a existente):

```python
def upgrade():
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis")

def downgrade():
    op.execute("DROP EXTENSION IF EXISTS postgis CASCADE")
```

#### Sub-task MNY-35: Migration: tabelas iniciais

Usar `alembic revision --autogenerate -m "add multi-tenancy entities"`.

Isto vai gerar:
- CREATE TABLE tenants, contracts, operations, users, user_operations, vehicles, geofences, alert_rules, alert_events
- ALTER TABLE devices ADD tenant_id, registration_status; DROP is_active (replaced by registration_status)
- ALTER TABLE telemetry ADD position (Geography)
- ALTER TABLE connection_log ADD bytes_received (se não existir)

**IMPORTANTE:** Revisar o autogenerate antes de aplicar. PostGIS columns e enums podem precisar de ajuste manual.

#### Sub-task MNY-36: Migration: criar índices

Na mesma migration ou separada:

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

Criar `ingestor/scripts/seed.py`:

```python
"""Seed script - creates demo tenant, admin user, and sample operation."""

async def seed():
    # 1. Create demo tenant
    tenant = Tenant(name="Demo Mining Corp", cnpj="12345678000100", email="admin@demo.com", status=TenantStatus.active)

    # 2. Create contract
    contract = Contract(tenant=tenant, start_date=date.today(), retention_days=90, max_devices=50, status=ContractStatus.active)

    # 3. Create operation
    operation = Operation(tenant=tenant, name="Mina Demo", type=OperationType.mining, timezone="America/Sao_Paulo")

    # 4. Create admin user (password: "admin123")
    user = User(tenant=tenant, name="Admin Demo", email="admin@demo.com",
                password_hash=bcrypt_hash("admin123"), role=UserRole.admin)
    user.operations.append(operation)
```

#### Sub-task MNY-38: Testes: migrations up/down

Criar `ingestor/tests/test_migrations.py`:
- Test `alembic upgrade head` succeeds
- Test `alembic downgrade base` succeeds
- Test all tables exist after upgrade
- Test PostGIS extension is enabled

---

## 4. Pontos de Atenção

1. **Migration existente:** Já existe `b1b41b0f572c_initial_schema.py`. As novas migrations devem ser incrementais (não reescrever).
2. **Device model mudança:** O campo `is_active` é substituído por `registration_status` enum. A migration precisa migrar dados: `is_active=true → active`, `is_active=false → suspended`.
3. **Imports no codebase:** Ao mover para `ingestor/`, verificar que `src.database.models`, `src.config`, etc. continuam funcionando (o `src` package está dentro de `ingestor/` mas o Dockerfile copia `src/` para `/app/src/`).
4. **GeoAlchemy2:** Precisa estar importado no `alembic/env.py` para o autogenerate reconhecer Geography columns.
5. **bytes_received:** Existe na migration inicial mas NÃO no model atual de ConnectionLog. Adicionar ao model.
6. **Testes existentes:** Devem continuar passando após a reestruturação.

## 5. Ordem de Execução

```
MNY-19 → MNY-20 → MNY-21 → MNY-22  (Setup - podem ser feitos em sequência rápida)
    ↓
MNY-24 → MNY-25 → MNY-26 → MNY-27 → MNY-28 → MNY-29 → MNY-30 → MNY-31 → MNY-32  (Models)
    ↓
MNY-34 → MNY-35 → MNY-36 → MNY-37 → MNY-38  (Migrations)
```

## 6. Branch

`feature/MNY-6-modelo-dados-migrations`

Commits granulares por sub-task: `feat(MNY-19): restructure to ingestor/ layout`
