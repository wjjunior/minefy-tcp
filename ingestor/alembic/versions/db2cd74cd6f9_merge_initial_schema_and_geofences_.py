"""merge initial schema and geofences branches

Revision ID: db2cd74cd6f9
Revises: 0004_mny88_geofences, b1b41b0f572c
Create Date: 2026-03-03 15:07:26.073710

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'db2cd74cd6f9'
down_revision: Union[str, Sequence[str], None] = ('0004_mny88_geofences', 'b1b41b0f572c')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
