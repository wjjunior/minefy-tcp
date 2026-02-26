"""MNY-85: Operations CRUD - add contract relation and RLS policies

Revision ID: 0003_mny85_operations
Revises: 0002_multi_tenancy
Create Date: 2026-02-25

"""
from typing import Sequence, Union

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0003_mny85_operations"
down_revision: Union[str, Sequence[str]] = "0002_multi_tenancy"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add contract_id column to operations table
    op.add_column(
        "operations",
        sa.Column("contract_id", sa.Integer(), nullable=True),
    )
    
    # Add foreign key constraint
    op.create_foreign_key(
        "fk_operations_contract",
        "operations",
        "contracts",
        ["contract_id"],
        ["id"],
        ondelete="SET NULL",
    )
    
    # Create index for contract lookups
    op.create_index("ix_operations_contract", "operations", ["contract_id"])
    op.create_index("ix_operations_tenant", "operations", ["tenant_id"])
    
    # Create index for status filtering
    op.create_index("ix_operations_status", "operations", ["status"])
    
    # Enable RLS on operations table
    op.execute("ALTER TABLE operations ENABLE ROW LEVEL SECURITY")
    
    # Create RLS policy for tenant isolation
    # Note: This policy assumes a 'current_tenant_id()' function exists
    # or that the application sets the tenant_id via SET LOCAL
    op.execute("""
        CREATE POLICY operations_tenant_isolation ON operations
            FOR ALL
            TO PUBLIC
            USING (
                tenant_id = current_setting('app.current_tenant_id', true)::int
                OR current_setting('app.current_tenant_id', true) IS NULL
            )
    """)
    
    # Create policy for super admin (bypass RLS)
    op.execute("""
        CREATE POLICY operations_super_admin_bypass ON operations
            FOR ALL
            TO PUBLIC
            USING (
                current_setting('app.is_super_admin', true)::boolean = true
            )
    """)


def downgrade() -> None:
    # Drop RLS policies
    op.execute("DROP POLICY IF EXISTS operations_super_admin_bypass ON operations")
    op.execute("DROP POLICY IF EXISTS operations_tenant_isolation ON operations")
    op.execute("ALTER TABLE operations DISABLE ROW LEVEL SECURITY")
    
    # Drop indexes
    op.drop_index("ix_operations_status", table_name="operations")
    op.drop_index("ix_operations_tenant", table_name="operations")
    op.drop_index("ix_operations_contract", table_name="operations")
    
    # Drop foreign key constraint
    op.drop_constraint("fk_operations_contract", "operations", type_="foreignkey")
    
    # Drop column
    op.drop_column("operations", "contract_id")
