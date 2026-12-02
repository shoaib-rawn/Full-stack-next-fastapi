"""Add a tenant-scoped monthly invoicing aggregation function.

Revision ID: e6f5a4b3c2d1
Revises: d5e4f3a2b1c0
"""
from alembic import op

revision = 'e6f5a4b3c2d1'
down_revision = 'd5e4f3a2b1c0'
branch_labels = None
depends_on = None


def upgrade():
    op.execute('''
        CREATE FUNCTION ledgerlite_monthly_invoicing(tenant_id integer)
        RETURNS TABLE(month_start date, currency varchar, total_invoiced numeric, invoice_count bigint)
        LANGUAGE sql STABLE AS $$
            SELECT date_trunc('month', i.created_at AT TIME ZONE 'UTC')::date,
                   i.currency, sum(i.total), count(*)
            FROM invoices i
            WHERE i.organization_id = tenant_id AND i.status <> 'void'
              AND i.created_at >= (date_trunc('month', now() AT TIME ZONE 'UTC') - interval '6 months') AT TIME ZONE 'UTC'
              AND i.created_at < date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
            GROUP BY 1, 2 ORDER BY 1, 2;
        $$
    ''')


def downgrade():
    op.execute('DROP FUNCTION IF EXISTS ledgerlite_monthly_invoicing(integer)')
