"""Transparent, currency-separated invoice insights, not financial advice."""
from collections import defaultdict
from datetime import date, datetime, timezone
from decimal import Decimal
from math import sqrt

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.invoice import Invoice


async def invoice_insights(session: AsyncSession, organization_id: int) -> dict:
    today = datetime.now(timezone.utc).date()
    first_this_month = date(today.year, today.month, 1)
    start_index = today.year * 12 + today.month - 1 - 3
    start = date(start_index // 12, start_index % 12 + 1, 1)
    rows = (await session.scalars(select(Invoice).where(
        Invoice.organization_id == organization_id,
        Invoice.status != "void",
        Invoice.due_date < today,
        Invoice.balance_due > 0,
    ))).all()
    totals: dict[str, Decimal] = defaultdict(Decimal)
    counts: dict[str, int] = defaultdict(int)
    monthly: dict[str, dict[str, Decimal]] = defaultdict(lambda: defaultdict(Decimal))
    aggregates = (await session.execute(text('SELECT month_start, currency, total_invoiced, invoice_count FROM ledgerlite_monthly_invoicing(:organization_id)'), {'organization_id': organization_id})).mappings().all()
    for item in aggregates:
        month = item['month_start']
        monthly[item['currency']][month.strftime('%Y-%m')] = item['total_invoiced']
        if start <= month < first_this_month:
            totals[item['currency']] += item['total_invoiced']
            counts[item['currency']] += item['invoice_count']
    anomalies = []
    for invoice in rows:
        if invoice.due_date and invoice.due_date < today and invoice.balance_due > 0:
            anomalies.append({"invoice_id": invoice.id, "invoice_number": invoice.invoice_number,
                              "type": "overdue", "days_overdue": (today - invoice.due_date).days,
                              "balance_due": str(invoice.balance_due), "currency": invoice.currency})
    trend = []
    for currency, months in sorted(monthly.items()):
        month_points = []
        for offset in range(6, 0, -1):
            month_index = today.year * 12 + today.month - 1 - offset
            month_key = f'{month_index // 12:04d}-{month_index % 12 + 1:02d}'
            month_points.append((month_key, months.get(month_key, Decimal('0'))))
        values = [float(value) for _, value in month_points]
        baseline = values[:-1]
        mean = sum(baseline) / len(baseline)
        deviation = sqrt(sum((value - mean) ** 2 for value in baseline) / len(baseline))
        zscore = (values[-1] - mean) / deviation if deviation > 0 else None
        trend.append({'currency': currency, 'months': [{'month': month, 'invoiced': str(value)} for month, value in month_points],
                      'latest_zscore': round(zscore, 2) if zscore is not None else None,
                      'unusual': abs(zscore) >= 2 if zscore is not None else False,
                      'baseline': 'previous five complete months; flagged when absolute z-score is at least 2'})
    return {
        "forecast": [{"currency": currency, "estimated_monthly_invoiced": str((total / 3).quantize(Decimal('0.01'))),
                      "invoice_count": counts[currency], "period_start": start.isoformat(),
                      "period_end_exclusive": first_this_month.isoformat()}
                     for currency, total in sorted(totals.items())],
        "forecast_method": "Average invoiced amount over the previous three complete calendar months, including months with no invoices; this is an estimate, not a prediction guarantee.",
        "anomalies": anomalies[:100], "anomaly_count": len(anomalies),
        "anomaly_method": "Unpaid or partially paid invoices past their due date; review items individually.",
        "monthly_trend": trend,
    }
