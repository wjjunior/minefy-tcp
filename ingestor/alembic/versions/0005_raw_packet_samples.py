"""Add raw_packet_samples table for test fixture collection.

Revision ID: 0005_raw_packet_samples
Revises: 0004_mny88_geofences_constraints
Create Date: 2026-03-17
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

revision = "0005_raw_packet_samples"
down_revision = "0004_mny88_geofences_constraints"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "raw_packet_samples",
        sa.Column("id", sa.BigInteger, primary_key=True, autoincrement=True),
        sa.Column("packet_hash", sa.String(64), nullable=False, unique=True, index=True),
        sa.Column("raw_packet", sa.LargeBinary, nullable=False),
        sa.Column("packet_hex", sa.Text, nullable=False),
        sa.Column("packet_type", sa.String(20), nullable=False, index=True),
        sa.Column("packet_size", sa.Integer, nullable=False),
        sa.Column("device_imei", sa.String(15), nullable=True),
        sa.Column("record_count", sa.Integer, nullable=False, server_default="1"),
        sa.Column("parse_error", sa.Text, nullable=True),
        sa.Column("parsed_preview", JSONB, nullable=True),
        sa.Column("collected_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("source_ip", sa.String(45), nullable=True),
    )


def downgrade() -> None:
    op.drop_table("raw_packet_samples")
