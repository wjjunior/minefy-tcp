"""Tests for SQLAlchemy models — schema validation without database."""

from src.database.models import (
    AlertEvent,
    AlertEventStatus,
    AlertRule,
    AlertType,
    Base,
    ConnectionLog,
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
    Telemetry,
    User,
    UserRole,
    UserStatus,
    Vehicle,
    VehicleScope,
    VehicleStatus,
    VehicleType,
    user_operations,
)


class TestSchemaCompleteness:
    """Verify all expected tables and columns exist in metadata."""

    EXPECTED_TABLES = {
        "tenants", "contracts", "operations", "users", "user_operations",
        "devices", "vehicles", "telemetry", "geofences", "alert_rules",
        "alert_events", "connection_log", "ingestor_logs",
        "parser_divergences", "operation_geofences", "raw_packet_samples",
    }

    def test_all_tables_registered(self):
        tables = set(Base.metadata.tables.keys())
        assert self.EXPECTED_TABLES == tables

    def test_tenant_columns(self):
        cols = {c.name for c in Tenant.__table__.columns}
        assert {"id", "name", "cnpj", "email", "phone", "logo", "status", "settings", "created_at", "updated_at"} <= cols

    def test_contract_columns(self):
        cols = {c.name for c in Contract.__table__.columns}
        assert {"id", "tenant_id", "start_date", "end_date", "retention_days", "max_devices", "status", "notes"} <= cols

    def test_operation_has_postgis_columns(self):
        cols = {c.name for c in Operation.__table__.columns}
        assert "center_point" in cols
        assert "area" in cols

    def test_device_has_multi_tenancy_fields(self):
        cols = {c.name for c in Device.__table__.columns}
        assert "tenant_id" in cols
        assert "registration_status" in cols
        assert "is_active" in cols  # kept for backward compat

    def test_telemetry_has_position(self):
        cols = {c.name for c in Telemetry.__table__.columns}
        assert "position" in cols
        assert "latitude" in cols  # redundant kept

    def test_vehicle_columns(self):
        cols = {c.name for c in Vehicle.__table__.columns}
        assert {"id", "operation_id", "plate", "type", "current_device_id", "status"} <= cols

    def test_geofence_has_geometry(self):
        cols = {c.name for c in Geofence.__table__.columns}
        assert "geometry" in cols
        assert "trigger_on" in cols

    def test_geofence_columns_mny88(self):
        """Verify MNY-88 spec: all geofence columns exist."""
        cols = {c.name for c in Geofence.__table__.columns}
        expected = {
            "id", "operation_id", "name", "type", "geometry", "color",
            "trigger_on", "active_hours", "vehicle_ids", "status",
            "created_at", "updated_at",
        }
        assert expected <= cols, f"Missing columns: {expected - cols}"

    def test_alert_rule_columns(self):
        cols = {c.name for c in AlertRule.__table__.columns}
        assert {"id", "operation_id", "type", "params", "vehicle_scope", "channels", "cooldown_min"} <= cols

    def test_alert_event_columns(self):
        cols = {c.name for c in AlertEvent.__table__.columns}
        assert {"id", "alert_rule_id", "vehicle_id", "device_id", "position", "triggered_at", "trigger_value", "status"} <= cols

    def test_connection_log_has_bytes_received(self):
        cols = {c.name for c in ConnectionLog.__table__.columns}
        assert "bytes_received" in cols

    def test_user_operations_association(self):
        cols = {c.name for c in user_operations.columns}
        assert cols == {"user_id", "operation_id"}


class TestEnums:
    """Verify all enums have expected values."""

    def test_tenant_status(self):
        assert set(TenantStatus) == {TenantStatus.active, TenantStatus.suspended, TenantStatus.cancelled}

    def test_user_roles(self):
        assert {r.value for r in UserRole} == {"super_admin", "owner", "admin", "operator", "viewer"}

    def test_device_registration_status(self):
        assert {s.value for s in DeviceRegistrationStatus} == {"pending", "active", "suspended", "decommissioned"}

    def test_alert_types(self):
        assert {t.value for t in AlertType} == {"speed", "geofence", "offline", "battery", "fuel_drop", "coolant"}

    def test_vehicle_types(self):
        assert {t.value for t in VehicleType} == {"truck", "car", "motorcycle", "machine", "other"}

    def test_geofence_types(self):
        assert {t.value for t in GeofenceType} == {"polygon", "circle"}

    def test_geofence_triggers(self):
        assert {t.value for t in GeofenceTrigger} == {"enter", "exit", "both"}


class TestForeignKeys:
    """Verify key foreign key relationships exist."""

    def _fk_targets(self, table):
        return {fk.target_fullname for fk in table.foreign_keys}

    def test_contract_refs_tenant(self):
        assert "tenants.id" in self._fk_targets(Contract.__table__)

    def test_operation_refs_tenant(self):
        assert "tenants.id" in self._fk_targets(Operation.__table__)

    def test_device_refs_tenant(self):
        assert "tenants.id" in self._fk_targets(Device.__table__)

    def test_vehicle_refs_operation(self):
        assert "operations.id" in self._fk_targets(Vehicle.__table__)

    def test_vehicle_refs_device(self):
        assert "devices.id" in self._fk_targets(Vehicle.__table__)

    def test_alert_event_refs(self):
        fks = self._fk_targets(AlertEvent.__table__)
        assert "alert_rules.id" in fks
        assert "vehicles.id" in fks
        assert "devices.id" in fks
        assert "users.id" in fks

    def test_user_refs_tenant(self):
        assert "tenants.id" in self._fk_targets(User.__table__)

    def test_geofence_refs_operation(self):
        assert "operations.id" in self._fk_targets(Geofence.__table__)
