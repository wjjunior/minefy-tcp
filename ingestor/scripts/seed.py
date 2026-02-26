"""Seed script — creates demo tenant, admin user, operation, and sample data.

Usage:
    cd ingestor/
    python -m scripts.seed
"""

import asyncio
import hashlib
import os
import sys
from datetime import date

# Add parent dir so src is importable
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.config import config
from src.database.engine import async_session, engine
from src.database.models import (
    AlertRule,
    AlertType,
    Contract,
    ContractStatus,
    Device,
    DeviceRegistrationStatus,
    EntityStatus,
    Geofence,
    GeofenceTrigger,
    GeofenceType,
    Operation,
    OperationStatus,
    OperationType,
    Tenant,
    TenantStatus,
    User,
    UserRole,
    UserStatus,
    Vehicle,
    VehicleStatus,
    VehicleType,
    VehicleScope,
)


def _hash_password(password: str) -> str:
    """Simple bcrypt-style placeholder. Replace with proper bcrypt in production."""
    # Using sha256 as placeholder since bcrypt may not be installed in ingestor
    return f"sha256${hashlib.sha256(password.encode()).hexdigest()}"


async def seed() -> None:
    async with async_session() as session:
        session: AsyncSession

        # Check if already seeded
        result = await session.execute(select(Tenant).limit(1))
        if result.scalar_one_or_none():
            print("Database already seeded. Skipping.")
            return

        # 1. Tenant
        tenant = Tenant(
            name="Mineradora Demo Ltda",
            cnpj="12345678000100",
            email="admin@mineradorademo.com.br",
            phone="+5511999999999",
            status=TenantStatus.active,
            settings={"timezone": "America/Sao_Paulo", "units": "metric", "language": "pt-BR"},
        )
        session.add(tenant)
        await session.flush()

        # 2. Contract
        contract = Contract(
            tenant_id=tenant.id,
            start_date=date.today(),
            retention_days=90,
            max_devices=50,
            status=ContractStatus.active,
        )
        session.add(contract)

        # 3. Operations
        op_mina = Operation(
            tenant_id=tenant.id,
            name="Mina Carajás Norte",
            type=OperationType.mining,
            address="PA-160, Parauapebas - PA",
            timezone="America/Belem",
            status=OperationStatus.active,
            settings={"defaultSpeedLimit": 60},
        )
        op_fabrica = Operation(
            tenant_id=tenant.id,
            name="Fábrica Cubatão",
            type=OperationType.factory,
            address="Cubatão - SP",
            timezone="America/Sao_Paulo",
            status=OperationStatus.active,
        )
        session.add_all([op_mina, op_fabrica])
        await session.flush()

        # 4. Users
        admin = User(
            tenant_id=tenant.id,
            name="Admin Demo",
            email="admin@mineradorademo.com.br",
            password_hash=_hash_password("admin123"),
            role=UserRole.admin,
            status=UserStatus.active,
        )
        operator = User(
            tenant_id=tenant.id,
            name="João Operador",
            email="joao@mineradorademo.com.br",
            password_hash=_hash_password("operator123"),
            role=UserRole.operator,
            status=UserStatus.active,
        )
        admin.operations.extend([op_mina, op_fabrica])
        operator.operations.append(op_mina)
        session.add_all([admin, operator])
        await session.flush()

        # 5. Devices
        devices = []
        for i, imei in enumerate(
            ["867959035419043", "867959035419044", "867959035419045"]
        ):
            dev = Device(
                imei=imei,
                tenant_id=tenant.id,
                registration_status=DeviceRegistrationStatus.active,
                is_active=True,
            )
            session.add(dev)
            devices.append(dev)
        await session.flush()

        # 6. Vehicles
        vehicles_data = [
            ("CAM-001", "Volvo FH 540", VehicleType.truck, 2023),
            ("CAM-002", "Scania R 450", VehicleType.truck, 2022),
            ("SUV-001", "Toyota Hilux", VehicleType.car, 2024),
        ]
        for idx, (plate, model, vtype, year) in enumerate(vehicles_data):
            vehicle = Vehicle(
                operation_id=op_mina.id,
                plate=plate,
                model=model,
                type=vtype,
                year=year,
                current_device_id=devices[idx].id,
                status=VehicleStatus.active,
            )
            session.add(vehicle)

        # 7. Alert Rules
        speed_rule = AlertRule(
            operation_id=op_mina.id,
            type=AlertType.speed,
            params={"maxSpeed": 60},
            vehicle_scope=VehicleScope.all,
            channels=["in_app", "email"],
            cooldown_min=15,
            status=EntityStatus.active,
        )
        offline_rule = AlertRule(
            operation_id=op_mina.id,
            type=AlertType.offline,
            params={"offlineMinutes": 30},
            vehicle_scope=VehicleScope.all,
            channels=["in_app"],
            cooldown_min=60,
            status=EntityStatus.active,
        )
        session.add_all([speed_rule, offline_rule])

        # 8. Geofences (diverse examples)
        geofences = [
            # Polígono: Área de Detonação (restrita - alerta ao entrar)
            Geofence(
                operation_id=op_mina.id,
                name="Área de Detonação",
                type=GeofenceType.polygon,
                geometry="SRID=4326;POLYGON((-49.95 -6.05, -49.93 -6.05, -49.93 -6.03, -49.95 -6.03, -49.95 -6.05))",
                color="#FF4444",
                trigger_on=GeofenceTrigger.enter,
                active_hours={
                    "monday": [{"start": "06:00", "end": "18:00"}],
                    "tuesday": [{"start": "06:00", "end": "18:00"}],
                    "wednesday": [{"start": "06:00", "end": "18:00"}],
                    "thursday": [{"start": "06:00", "end": "18:00"}],
                    "friday": [{"start": "06:00", "end": "18:00"}],
                },
                status=EntityStatus.active,
            ),
            # Círculo: Estacionamento Administrativo (simulado como POLYGON circular)
            Geofence(
                operation_id=op_mina.id,
                name="Estacionamento Administrativo",
                type=GeofenceType.circle,
                geometry="SRID=4326;POLYGON((-49.885 -6.12, -49.8845 -6.1204, -49.884 -6.12, -49.8845 -6.1196, -49.885 -6.12))",
                color="#4488FF",
                trigger_on=GeofenceTrigger.both,  # Alerta ao entrar e sair
                active_hours=None,  # 24/7
                status=EntityStatus.active,
            ),
            # Polígono: Área de Manutenção (alerta ao sair - monitoramento de veículos)
            Geofence(
                operation_id=op_mina.id,
                name="Área de Manutenção",
                type=GeofenceType.polygon,
                geometry="SRID=4326;POLYGON((-49.88 -6.08, -49.875 -6.08, -49.875 -6.075, -49.88 -6.075, -49.88 -6.08))",
                color="#FFAA00",
                trigger_on=GeofenceTrigger.exit,  # Alerta quando veículo sai sem autorização
                active_hours={
                    "monday": [{"start": "07:00", "end": "17:00"}],
                    "tuesday": [{"start": "07:00", "end": "17:00"}],
                    "wednesday": [{"start": "07:00", "end": "17:00"}],
                    "thursday": [{"start": "07:00", "end": "17:00"}],
                    "friday": [{"start": "07:00", "end": "17:00"}],
                },
                status=EntityStatus.active,
            ),
        ]
        session.add_all(geofences)

        await session.commit()
        print("✅ Seed completed successfully!")
        print(f"   Tenant: {tenant.name} (ID: {tenant.id})")
        print(f"   Operations: {op_mina.name}, {op_fabrica.name}")
        print(f"   Users: {admin.email} (admin), {operator.email} (operator)")
        print(f"   Devices: {len(devices)}")
        print(f"   Vehicles: {len(vehicles_data)}")
        print(f"   Alert Rules: 2")
        print(f"   Geofences: {len(geofences)}")


if __name__ == "__main__":
    asyncio.run(seed())
