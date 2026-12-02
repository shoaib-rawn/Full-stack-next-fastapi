from typing import Annotated
from io import BytesIO
from datetime import datetime, timezone
import hmac
import os

from openpyxl import Workbook
from fastapi.responses import StreamingResponse
from sqlalchemy import select, text
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dependencies.auth import get_current_user
from app.db.session import get_db_session
from app.models.user import User
from app.models.invoice import Invoice
from app.services.report_insights import invoice_insights
from app.schemas.report import DashboardSummaryResponse
from app.services.reports import build_dashboard_summary


router = APIRouter(
    prefix="/reports",
    tags=["Reports"],
)


@router.get('/insights', summary='Get invoice forecast and overdue alerts')
async def get_insights(current_user: Annotated[User, Depends(get_current_user)], session: Annotated[AsyncSession, Depends(get_db_session)]) -> dict:
    return await invoice_insights(session, current_user.organization_id)


def safe_excel_text(value: str | None) -> str:
    text = value or ''
    return "'" + text if text.lstrip().startswith(('=', '+', '-', '@')) else text


@router.get('/export.xlsx', summary='Download invoices as an Excel workbook')
async def export_invoices(current_user: Annotated[User, Depends(get_current_user)], session: Annotated[AsyncSession, Depends(get_db_session)]) -> StreamingResponse:
    statement = select(Invoice).where(Invoice.organization_id == current_user.organization_id).order_by(Invoice.id).limit(10001)
    invoices = (await session.scalars(statement)).all()
    if len(invoices) > 10000:
        raise HTTPException(status_code=413, detail='Export is limited to 10,000 invoices.')
    workbook = Workbook(write_only=True)
    sheet = workbook.create_sheet('Invoices')
    sheet.append(['Invoice number', 'Status', 'Currency', 'Total', 'Paid', 'Balance due', 'Due date', 'Created at'])
    for invoice in invoices:
        sheet.append([safe_excel_text(invoice.invoice_number), invoice.status, invoice.currency,
                      invoice.total, invoice.amount_paid, invoice.balance_due,
                      invoice.due_date.isoformat() if invoice.due_date else '',
                      invoice.created_at.isoformat() if isinstance(invoice.created_at, datetime) else ''])
    output = BytesIO()
    workbook.save(output)
    output.seek(0)
    return StreamingResponse(output, media_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', headers={'Content-Disposition': 'attachment; filename="ledgerlite-invoices.xlsx"', 'Cache-Control': 'no-store'})


@router.get('/summary.pdf', summary='Download a PDF summary')
async def download_summary_pdf(current_user: Annotated[User, Depends(get_current_user)], session: Annotated[AsyncSession, Depends(get_db_session)]) -> StreamingResponse:
    summary = await build_dashboard_summary(session=session, organization_id=current_user.organization_id)
    insights = await invoice_insights(session, current_user.organization_id)
    overdue_count = (await session.execute(text('CALL ledgerlite_count_overdue(:organization_id, NULL)'), {'organization_id': current_user.organization_id})).scalar_one()
    output = BytesIO()
    pdf = canvas.Canvas(output, pagesize=A4)
    pdf.setTitle('LedgerLite summary')
    pdf.setFont('Helvetica-Bold', 17)
    pdf.drawString(45, 800, 'LedgerLite report')
    pdf.setFont('Helvetica', 10)
    lines = [f"Generated (UTC): {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M')}",
             f'Customers: {summary.total_customers}', f'Invoices: {summary.total_invoices}',
             f'Overdue invoices: {overdue_count}', 'Amounts are grouped by currency.']
    for item in summary.currency_totals:
        lines.append(f'{item.currency}  Invoiced: {item.total_invoiced}  Paid: {item.total_paid}  Outstanding: {item.total_outstanding}')
    lines.append('Forecast: average invoiced across previous three complete calendar months.')
    for item in insights['forecast']:
        lines.append(f'{item["currency"]}: estimated monthly invoicing {item["estimated_monthly_invoiced"]}')
    y = 770
    for line in lines:
        if y < 50:
            pdf.showPage(); pdf.setFont('Helvetica', 10); y = 800
        pdf.drawString(45, y, line[:110]); y -= 20
    pdf.save(); output.seek(0)
    return StreamingResponse(output, media_type='application/pdf', headers={'Content-Disposition': 'attachment; filename="ledgerlite-summary.pdf"', 'Cache-Control': 'no-store'})


@router.get('/cron/weekly', include_in_schema=False)
async def generate_weekly_reports(session: Annotated[AsyncSession, Depends(get_db_session)], authorization: str | None = Header(default=None)) -> dict:
    secret = os.environ.get('CRON_SECRET', '')
    if len(secret) < 32 or not hmac.compare_digest(authorization or '', f'Bearer {secret}'):
        raise HTTPException(status_code=401, detail='Unauthorized')
    await session.execute(text('CALL ledgerlite_generate_weekly_reports()'))
    await session.commit()
    return {'status': 'completed'}


@router.get('/weekly.pdf', summary='Download latest scheduled weekly overdue report')
async def download_weekly_pdf(current_user: Annotated[User, Depends(get_current_user)], session: Annotated[AsyncSession, Depends(get_db_session)]) -> StreamingResponse:
    row = (await session.execute(text('SELECT week_start, generated_at, details FROM weekly_report_snapshots WHERE organization_id=:org ORDER BY week_start DESC LIMIT 1'), {'org': current_user.organization_id})).mappings().first()
    if row is None:
        raise HTTPException(status_code=404, detail='The first scheduled weekly report is not available yet.')
    data = row['details']
    output = BytesIO()
    pdf = canvas.Canvas(output, pagesize=A4)
    pdf.setTitle('LedgerLite weekly overdue report')
    pdf.setFont('Helvetica-Bold', 16); pdf.drawString(45, 800, 'Weekly overdue invoice report')
    pdf.setFont('Helvetica', 10)
    lines = [f"Week starting: {row['week_start']} (UTC)", f"Generated: {row['generated_at'].isoformat()}", f"Overdue invoices: {data['overdue_count']}"]
    lines += [f"{item['currency']}: {item['count']} invoices, outstanding {item['balance_due']}" for item in data['overdue_by_currency']]
    y = 770
    for line in lines:
        if y < 50:
            pdf.showPage(); pdf.setFont('Helvetica', 10); y = 800
        pdf.drawString(45, y, line[:110]); y -= 20
    pdf.save(); output.seek(0)
    return StreamingResponse(output, media_type='application/pdf', headers={'Content-Disposition': 'attachment; filename="ledgerlite-weekly.pdf"', 'Cache-Control': 'no-store'})


@router.get('/weekly-context', summary='Get latest weekly report status')
async def weekly_context(current_user: Annotated[User, Depends(get_current_user)], session: Annotated[AsyncSession, Depends(get_db_session)]) -> dict:
    row = (await session.execute(text('SELECT week_start, details FROM weekly_report_snapshots WHERE organization_id=:org ORDER BY week_start DESC LIMIT 1'), {'org': current_user.organization_id})).mappings().first()
    if row is None:
        raise HTTPException(status_code=404, detail='The first scheduled weekly report is not available yet.')
    return {'week_start': row['week_start'].isoformat(), 'has_overdue': row['details']['overdue_count'] > 0}


@router.get(
    "/summary",
    response_model=DashboardSummaryResponse,
    summary="Get the current organization's dashboard summary",
)
async def get_dashboard_summary(
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_db_session)],
) -> DashboardSummaryResponse:
    return await build_dashboard_summary(
        session=session,
        organization_id=current_user.organization_id,
    )
