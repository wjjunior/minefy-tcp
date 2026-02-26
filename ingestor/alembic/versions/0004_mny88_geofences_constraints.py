"""MNY-88: Geofences - add CHECK constraints and indexes

Revision ID: 0004_mny88_geofences
Revises: 0003_mny85_operations
Create Date: 2026-02-26

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0004_mny88_geofences"
down_revision: Union[str, Sequence[str]] = "0003_mny85_operations"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add CHECK constraints for type and trigger_on columns
    # These complement the enum types with explicit SQL constraints
    op.create_check_constraint(
        "ck_geofences_type",
        "geofences",
        sa.column("type").in_(["polygon", "circle"]),
    )
    
    op.create_check_constraint(
        "ck_geofences_trigger_on",
        "geofences",
        sa.column("trigger_on").in_(["enter", "exit", "both"]),
    )
    
    # Add CHECK constraint for color (valid hex color format)
    op.create_check_constraint(
        "ck_geofences_color",
        "geofences",
        sa.column("color").op("~")("^#[0-9A-Fa-f]{6}$"),
    )
    
    # Create additional indexes for common query patterns
    op.create_index("ix_geofences_operation", "geofences", ["operation_id"])
    op.create_index("ix_geofences_status", "geofences", ["status"])
    op.create_index("ix_geofences_type", "geofences", ["type"])
    
    # Create index for active_hours queries using JSONB
    op.execute(
        "CREATE INDEX ix_geofences_active_hours ON geofences USING gin (active_hours) "
        "WHERE active_hours IS NOT NULL"
    )
    
    # Create partial index for active geofences only (most common query)
    op.execute(
        "CREATE INDEX ix_geofences_active ON geofences (operation_id, type) "
        "WHERE status = 'active'"
    )


def downgrade() -> None:
    # Drop partial index
    op.drop_index("ix_geofences_active", table_name="geofences")
    
    # Drop JSONB index
    op.drop_index("ix_geofences_active_hours", table_name="geofences")
    
    # Drop regular indexes
    op.drop_index("ix_geofences_type", table_name="geofences")
    op.drop_index("ix_geofences_status", table_name="geofences")
    op.drop_index("ix_geofences_operation", table_name="geofences")
    
    # Drop CHECK constraints
    op.drop_constraint("ck_geofences_color", "geofences", type_="check")
    op.drop_constraint("ck_geofences_trigger_on", "geofences", type_="check")
    op.drop_constraint("ck_geofences_type", "geofences", type_="check")
