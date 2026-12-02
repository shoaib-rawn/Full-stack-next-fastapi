"""Add tenant-scoped invoice counting procedure.

Revision ID: d5e4f3a2b1c0
Revises: c4d3e2f1a0b9
"""
from alembic import op

revision = 'd5e4f3a2b1c0'
down_revision = 'c4d3e2f1a0b9'
branch_labels = None
depends_on = None


def upgrade():
    op.execute('''
        CREATE PROCEDURE ledgerlite_count_overdue(IN tenant_id integer, OUT overdue_count bigint)
        LANGUAGE plpgsql AS $$
        BEGIN
            SELECT count(*) INTO overdue_count FROM invoices
            WHERE organization_id = tenant_id AND status <> 'void'
              AND balance_due > 0 AND due_date < (now() AT TIME ZONE 'UTC')::date;
        END;
        $$
    ''')
    op.execute('''
        CREATE TABLE weekly_report_snapshots (
            organization_id integer NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
            week_start date NOT NULL,
            generated_at timestamptz NOT NULL DEFAULT now(),
            details jsonb NOT NULL,
            PRIMARY KEY (organization_id, week_start)
        )
    ''')
    op.execute('''
        CREATE PROCEDURE ledgerlite_generate_weekly_reports()
        LANGUAGE plpgsql AS $$
        BEGIN
            INSERT INTO weekly_report_snapshots (organization_id, week_start, details)
            SELECT org.id, date_trunc('week', now() AT TIME ZONE 'UTC')::date,
                   jsonb_build_object('overdue_count',
                     (SELECT count(*) FROM invoices i WHERE i.organization_id=org.id AND i.status <> 'void'
                        AND i.balance_due > 0 AND i.due_date < (now() AT TIME ZONE 'UTC')::date),
                     'overdue_by_currency', COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM (
                       SELECT currency, sum(balance_due)::text AS balance_due, count(*) AS count
                       FROM invoices i WHERE i.organization_id=org.id AND i.status <> 'void'
                         AND i.balance_due > 0 AND i.due_date < (now() AT TIME ZONE 'UTC')::date
                       GROUP BY currency ORDER BY currency) t), '[]'::jsonb))
            FROM organizations org
            ON CONFLICT (organization_id, week_start) DO NOTHING;
        END;
        $$
    ''')


def downgrade():
    op.execute('DROP PROCEDURE IF EXISTS ledgerlite_generate_weekly_reports()')
    op.execute('DROP TABLE IF EXISTS weekly_report_snapshots')
    op.execute('DROP PROCEDURE IF EXISTS ledgerlite_count_overdue(integer)')
