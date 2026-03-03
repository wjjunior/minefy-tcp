"""enable PostGIS extension

Revision ID: 0001_postgis
Revises: b1b41b0f572c
Create Date: 2026-02-24

"""
from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0001_postgis"
down_revision: Union[str, Sequence[str], None] = "b1b41b0f572c"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis")


def downgrade() -> None:
    op.execute("DROP EXTENSION IF EXISTS postgis CASCADE")
