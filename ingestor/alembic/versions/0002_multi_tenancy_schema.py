"""add multi-tenancy entities and PostGIS columns

Revision ID: 0002_multi_tenancy
Revises: 0001_postgis
Create Date: 2026-02-24

"""
from typing import Sequence, Union

import geoalchemy2
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0002_multi_tenancy"
down_revision: Union[str, Sequence[str]] = "0001_postgis"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# --- Enum definitions for column references ---
def _make_enum(name: str, values: list[str]) -> sa.Enum:
    """Create SQLAlchemy Enum with given values."""
    return sa.Enum(*values, name=name)


def _create_enum_if_not_exists(name: str, values: list[str]) -> None:
    """Create PostgreSQL enum type if it doesn't exist."""
    values_str = ", ".join(f"'{v}'" for v in values)
    op.execute(
        f"DO $$ BEGIN "
        f"IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = '{name}') THEN "
        f"CREATE TYPE {name} AS ENUM ({values_str}); "
        f"END IF; "
        f"END $$;"
    )


def upgrade() -> None:
    # --- Create enum types (idempotent) ---
    _create_enum_if_not_exists("tenantstatus", ["active", "suspended", "cancelled"])
    _create_enum_if_not_exists("contractstatus", ["active", "expired", "cancelled"])
    _create_enum_if_not_exists("operationtype", ["mining", "factory", "distribution", "other"])
    _create_enum_if_not_exists("operationstatus", ["active", "inactive"])
    _create_enum_if_not_exists("userrole", ["super_admin", "owner", "admin", "operator", "viewer"])
    _create_enum_if_not_exists("userstatus", ["active", "inactive", "invited"])
    _create_enum_if_not_exists("vehicletype", ["truck", "car", "motorcycle", "machine", "other"])
    _create_enum_if_not_exists("vehiclestatus", ["active", "maintenance", "inactive"])
    _create_enum_if_not_exists("deviceregistrationstatus", ["pending", "active", "suspended", "decommissioned"])
    _create_enum_if_not_exists("geofencetype", ["polygon", "circle"])
    _create_enum_if_not_exists("geofencetrigger", ["enter", "exit", "both"])
    _create_enum_if_not_exists("entitystatus", ["active", "inactive"])
    _create_enum_if_not_exists("alerttype", ["speed", "geofence", "offline", "battery", "fuel_drop", "coolant"])
    _create_enum_if_not_exists("vehiclescope", ["all", "specific"])
    _create_enum_if_not_exists("alerteventstatus", ["new", "seen", "acknowledged", "resolved"])

    # --- Enum references for columns ---
    tenantstatus = _make_enum("tenantstatus", ["active", "suspended", "cancelled"])
    contractstatus = _make_enum("contractstatus", ["active", "expired", "cancelled"])
    operationtype = _make_enum("operationtype", ["mining", "factory", "distribution", "other"])
    operationstatus = _make_enum("operationstatus", ["active", "inactive"])
    userrole = _make_enum("userrole", ["super_admin", "owner", "admin", "operator", "viewer"])
    userstatus = _make_enum("userstatus", ["active", "inactive", "invited"])
    vehicletype = _make_enum("vehicletype", ["truck", "car", "motorcycle", "machine", "other"])
    vehiclestatus = _make_enum("vehiclestatus", ["active", "maintenance", "inactive"])
    deviceregistrationstatus = _make_enum("deviceregistrationstatus", ["pending", "active", "suspended", "decommissioned"])
    geofencetype = _make_enum("geofencetype", ["polygon", "circle"])
    geofencetrigger = _make_enum("geofencetrigger", ["enter", "exit", "both"])
    entitystatus = _make_enum("entitystatus", ["active", "inactive"])
    alerttype = _make_enum("alerttype", ["speed", "geofence", "offline", "battery", "fuel_drop", "coolant"])
    vehiclescope = _make_enum("vehiclescope", ["all", "specific"])
    alerteventstatus = _make_enum("alerteventstatus", ["new", "seen", "acknowledged", "resolved"])

    # --- New tables ---

    op.create_table(
        "tenants",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("cnpj", sa.String(length=14), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("phone", sa.String(length=20), nullable=True),
        sa.Column("logo", sa.String(length=500), nullable=True),
        sa.Column("status", tenantstatus, nullable=False, server_default="active"),
        sa.Column("settings", postgresql.JSONB(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("cnpj"),
    )

    op.create_table(
        "contracts",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("tenant_id", sa.Integer(), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("retention_days", sa.Integer(), nullable=False, server_default="90"),
        sa.Column("max_devices", sa.Integer(), nullable=False),
        sa.Column("status", contractstatus, nullable=False, server_default="active"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenants.id"]),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "operations",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("tenant_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("type", operationtype, nullable=False),
        sa.Column("address", sa.String(length=500), nullable=True),
        sa.Column(
            "center_point",
            geoalchemy2.types.Geography(geometry_type="POINT", srid=4326),
            nullable=True,
        ),
        sa.Column(
            "area",
            geoalchemy2.types.Geography(geometry_type="POLYGON", srid=4326),
            nullable=True,
        ),
        sa.Column("timezone", sa.String(length=50), nullable=False, server_default="America/Sao_Paulo"),
        sa.Column("status", operationstatus, nullable=False, server_default="active"),
        sa.Column("settings", postgresql.JSONB(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenants.id"]),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("tenant_id", sa.Integer(), nullable=True),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role", userrole, nullable=False),
        sa.Column("phone", sa.String(length=20), nullable=True),
        sa.Column("avatar", sa.String(length=500), nullable=True),
        sa.Column("status", userstatus, nullable=False, server_default="active"),
        sa.Column("last_login", sa.DateTime(timezone=True), nullable=True),
        sa.Column("preferences", postgresql.JSONB(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenants.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    op.create_index("ix_users_tenant", "users", ["tenant_id"])

    op.create_table(
        "user_operations",
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("operation_id", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["operation_id"], ["operations.id"]),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("user_id", "operation_id"),
    )

    op.create_table(
        "vehicles",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("operation_id", sa.Integer(), nullable=False),
        sa.Column("plate", sa.String(length=10), nullable=False),
        sa.Column("model", sa.String(length=100), nullable=True),
        sa.Column("year", sa.SmallInteger(), nullable=True),
        sa.Column("type", vehicletype, nullable=False),
        sa.Column("color", sa.String(length=30), nullable=True),
        sa.Column("chassis", sa.String(length=17), nullable=True),
        sa.Column("current_driver_id", sa.Integer(), nullable=True),
        sa.Column("current_device_id", sa.Integer(), nullable=True),
        sa.Column("status", vehiclestatus, nullable=False, server_default="active"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["current_device_id"], ["devices.id"]),
        sa.ForeignKeyConstraint(["operation_id"], ["operations.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("current_device_id"),
    )

    op.create_table(
        "geofences",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("operation_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("type", geofencetype, nullable=False),
        sa.Column(
            "geometry",
            geoalchemy2.types.Geography(srid=4326),
            nullable=False,
        ),
        sa.Column("color", sa.String(length=7), nullable=False, server_default="#FF0000"),
        sa.Column("trigger_on", geofencetrigger, nullable=False, server_default="both"),
        sa.Column("active_hours", postgresql.JSONB(), nullable=True),
        sa.Column("vehicle_ids", postgresql.ARRAY(sa.Integer()), nullable=True),
        sa.Column("status", entitystatus, nullable=False, server_default="active"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["operation_id"], ["operations.id"]),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "alert_rules",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("operation_id", sa.Integer(), nullable=False),
        sa.Column("type", alerttype, nullable=False),
        sa.Column("params", postgresql.JSONB(), nullable=False),
        sa.Column("vehicle_scope", vehiclescope, nullable=False, server_default="all"),
        sa.Column("vehicle_ids", postgresql.ARRAY(sa.Integer()), nullable=True),
        sa.Column("channels", postgresql.ARRAY(sa.String()), nullable=False),
        sa.Column("active_hours", postgresql.JSONB(), nullable=True),
        sa.Column("cooldown_min", sa.Integer(), nullable=False, server_default="15"),
        sa.Column("status", entitystatus, nullable=False, server_default="active"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["operation_id"], ["operations.id"]),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "alert_events",
        sa.Column("id", sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column("alert_rule_id", sa.Integer(), nullable=False),
        sa.Column("vehicle_id", sa.Integer(), nullable=False),
        sa.Column("device_id", sa.Integer(), nullable=False),
        sa.Column(
            "position",
            geoalchemy2.types.Geography(geometry_type="POINT", srid=4326),
            nullable=False,
        ),
        sa.Column("triggered_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("trigger_value", sa.String(length=100), nullable=False),
        sa.Column("status", alerteventstatus, nullable=False, server_default="new"),
        sa.Column("resolved_by", sa.Integer(), nullable=True),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(["alert_rule_id"], ["alert_rules.id"]),
        sa.ForeignKeyConstraint(["device_id"], ["devices.id"]),
        sa.ForeignKeyConstraint(["resolved_by"], ["users.id"]),
        sa.ForeignKeyConstraint(["vehicle_id"], ["vehicles.id"]),
        sa.PrimaryKeyConstraint("id"),
    )

    # --- Alter existing tables ---

    # Device: add tenant_id, registration_status, created_at, updated_at
    op.add_column("devices", sa.Column("tenant_id", sa.Integer(), nullable=True))
    op.add_column(
        "devices",
        sa.Column(
            "registration_status",
            deviceregistrationstatus,
            nullable=False,
            server_default="pending",
        ),
    )
    op.add_column(
        "devices",
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.add_column(
        "devices",
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    op.create_foreign_key("fk_devices_tenant", "devices", "tenants", ["tenant_id"], ["id"])
    op.create_index("ix_devices_tenant", "devices", ["tenant_id"])
    op.create_index("ix_vehicles_plate", "vehicles", ["plate"])

    # Migrate is_active data to registration_status
    op.execute(
        "UPDATE devices SET registration_status = "
        "CASE WHEN is_active THEN 'active' ELSE 'suspended' END"
    )

    # Telemetry: add PostGIS position column
    op.add_column(
        "telemetry",
        sa.Column(
            "position",
            geoalchemy2.types.Geography(geometry_type="POINT", srid=4326),
            nullable=True,
        ),
    )
    # Backfill position from lat/lon where available
    op.execute(
        "UPDATE telemetry SET position = ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography "
        "WHERE latitude IS NOT NULL AND longitude IS NOT NULL"
    )

    # --- Indices ---
    op.create_index(
        "ix_telemetry_device_recorded",
        "telemetry",
        ["device_id", sa.text("recorded_at DESC")],
    )
    op.create_index("ix_telemetry_position", "telemetry", ["position"], postgresql_using="gist")
    op.create_index("ix_geofences_geometry", "geofences", ["geometry"], postgresql_using="gist")
    op.create_index(
        "ix_alert_events_rule_triggered",
        "alert_events",
        ["alert_rule_id", "triggered_at"],
    )


def downgrade() -> None:
    # --- Drop indices ---
    op.drop_index("ix_alert_events_rule_triggered", table_name="alert_events")
    op.drop_index("ix_geofences_geometry", table_name="geofences")
    op.drop_index("ix_telemetry_position", table_name="telemetry")
    op.drop_index("ix_telemetry_device_recorded", table_name="telemetry")

    # --- Revert telemetry ---
    op.drop_column("telemetry", "position")

    # --- Revert devices ---
    op.drop_index("ix_devices_tenant", table_name="devices")
    op.drop_constraint("fk_devices_tenant", "devices", type_="foreignkey")
    op.drop_column("devices", "updated_at")
    op.drop_column("devices", "created_at")
    op.drop_column("devices", "registration_status")
    op.drop_column("devices", "tenant_id")

    # --- Drop new tables (reverse order) ---
    op.drop_table("alert_events")
    op.drop_table("alert_rules")
    op.drop_table("geofences")
    op.drop_index("ix_vehicles_plate", table_name="vehicles")
    op.drop_table("vehicles")
    op.drop_table("user_operations")
    op.drop_table("users")
    op.drop_table("operations")
    op.drop_table("contracts")
    op.drop_table("tenants")

    # --- Drop enum types ---
    for name in [
        "alerteventstatus", "vehiclescope", "alerttype", "entitystatus",
        "geofencetrigger", "geofencetype", "deviceregistrationstatus",
        "vehiclestatus", "vehicletype", "userstatus", "userrole",
        "operationstatus", "operationtype", "contractstatus", "tenantstatus",
    ]:
        op.execute(f"DROP TYPE IF EXISTS {name} CASCADE")
