from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from types import SimpleNamespace

import pytest

from app.api.routes.reports import safe_excel_text
from app.services.report_insights import invoice_insights


class FakeResult:
    def __init__(self, values):
        self.values = values

    def all(self):
        return self.values

    def mappings(self):
        return self


class FakeSession:
    def __init__(self, values):
        self.values = values

    async def scalars(self, statement):
        return FakeResult(self.values)

    async def execute(self, statement, params):
        totals = {}
        for item in self.values:
            month = item.created_at.date().replace(day=1)
            key = (month, item.currency)
            if key not in totals:
                totals[key] = {'month_start': month, 'currency': item.currency, 'total_invoiced': Decimal('0'), 'invoice_count': 0}
            totals[key]['total_invoiced'] += item.total
            totals[key]['invoice_count'] += 1
        return FakeResult(list(totals.values()))


@pytest.mark.asyncio
async def test_forecast_uses_completed_months_and_flags_overdue():
    today = datetime.now(timezone.utc).date()
    previous_month = date(today.year if today.month > 1 else today.year - 1, today.month - 1 if today.month > 1 else 12, 1)
    invoice = SimpleNamespace(id=1, invoice_number="INV-1", created_at=datetime.combine(previous_month, datetime.min.time(), tzinfo=timezone.utc), total=Decimal("300.00"), currency="PKR", due_date=today - timedelta(days=5), balance_due=Decimal("100.00"))
    result = await invoice_insights(FakeSession([invoice]), 1)
    assert result["forecast"][0]["estimated_monthly_invoiced"] == "100.00"
    assert result["anomalies"][0]["days_overdue"] == 5
    assert len(result['monthly_trend'][0]['months']) == 6
    assert result['monthly_trend'][0]['latest_zscore'] is None


def test_excel_formula_text_is_escaped():
    assert safe_excel_text("=HYPERLINK(\"https://example.com\")").startswith("'")
    assert safe_excel_text(" normal invoice") == " normal invoice"


@pytest.mark.asyncio
async def test_monthly_zscore_flags_unusual_invoicing():
    today = datetime.now(timezone.utc).date()
    items = []
    for offset, amount in zip(range(6, 0, -1), [100, 100, 100, 100, 200, 1000]):
        index = today.year * 12 + today.month - 1 - offset
        created = datetime(index // 12, index % 12 + 1, 1, tzinfo=timezone.utc)
        items.append(SimpleNamespace(id=offset, invoice_number=f'INV-{offset}', created_at=created, total=Decimal(amount), currency='PKR', due_date=None, balance_due=Decimal('0')))
    result = await invoice_insights(FakeSession(items), 1)
    assert result['monthly_trend'][0]['unusual'] is True
    assert result['monthly_trend'][0]['latest_zscore'] > 2
    assert result['forecast'][0]['estimated_monthly_invoiced'] == '433.33'
