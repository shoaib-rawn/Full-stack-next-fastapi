"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { httpClient } from "@/lib/http-client";
import { MonthlyTrendChart } from "./monthly-trend-chart";

type Insights = { forecast: { currency: string; estimated_monthly_invoiced: string; invoice_count: number; period_start: string; period_end_exclusive: string }[]; forecast_method: string; anomaly_count: number; anomaly_method: string; anomalies: { invoice_id: number; invoice_number: string; days_overdue: number; balance_due: string; currency: string }[]; monthly_trend: { currency: string; months: {month: string; invoiced: string}[]; latest_zscore: number | null; unusual: boolean }[] };

export function ReportInsights() {
  const [commentary, setCommentary] = useState("");
  const [commentaryBusy, setCommentaryBusy] = useState(false);
  const query = useQuery({ queryKey: ["report-insights"], queryFn: async () => (await httpClient.get<Insights>("/reports/insights")).data });
  async function explainWeeklyReport() {
    setCommentaryBusy(true); setCommentary("");
    try {
      const response = await fetch("/api/reports/commentary", { method: "POST" });
      const data = await response.json() as { commentary?: string; detail?: string };
      setCommentary(response.ok ? data.commentary ?? "No commentary returned." : data.detail ?? "AI commentary is unavailable.");
    } catch { setCommentary("AI commentary is unavailable."); }
    finally { setCommentaryBusy(false); }
  }
  return <section className="mt-6 rounded-3xl border-2 border-[#72c8f1] bg-white p-5 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-black text-[#082d63]">Reports and insights</h2><div className="flex flex-wrap gap-2"><a href="/api/reports/weekly.pdf" className="rounded-xl border-2 border-[#1267c9] px-4 py-3 font-bold text-[#1267c9]">Weekly report (PDF)</a><a href="/api/reports/summary.pdf" className="rounded-xl border-2 border-[#1267c9] px-4 py-3 font-bold text-[#1267c9]">Download summary (PDF)</a><a href="/api/reports/export.xlsx" className="rounded-xl bg-[#1267c9] px-4 py-3 font-bold text-white">Download invoices (Excel)</a></div></div>
    {query.isPending && <p className="mt-4">Loading insightsâ€¦</p>}
    {query.isError && <p role="alert" className="mt-4 text-red-700">Could not load insights. <button className="underline" onClick={() => void query.refetch()}>Try again</button></p>}
    <div className="mt-4"><button type="button" disabled={commentaryBusy} onClick={explainWeeklyReport} className="rounded-xl bg-[#e5f6ff] px-4 py-2 font-bold text-[#0759a8] disabled:opacity-50">{commentaryBusy ? "Preparing AI comment…" : "Explain weekly report with AI"}</button><p className="mt-1 text-xs text-[#58718c]">Sends only whether overdue invoices exist to Google AI; no amounts or names.</p>{commentary && <p role="status" className="mt-2 rounded-xl bg-[#f4f9fd] p-3 text-sm">{commentary}</p>}</div>
    {query.data && <><div className="mt-4 grid gap-4 md:grid-cols-2"><article className="rounded-xl bg-[#f4f9fd] p-4"><h3 className="font-bold">Estimated monthly invoicing</h3><p className="mt-1 text-sm text-[#58718c]">Average of the previous three complete months. An estimate, not guaranteed income.</p>{query.data.forecast.length ? query.data.forecast.map((item) => <p key={item.currency} className="mt-2 font-bold">{item.currency} {item.estimated_monthly_invoiced} <span className="font-normal">({item.invoice_count} invoices)</span></p>) : <p className="mt-2">No invoice history in the previous three complete months.</p>}</article><article className="rounded-xl bg-[#fff9e9] p-4"><h3 className="font-bold">Overdue invoices: {query.data.anomaly_count}</h3><p className="mt-1 text-sm text-[#58718c]">Invoices past their due date with an unpaid balance.</p><ul className="mt-2 space-y-1">{query.data.anomalies.slice(0, 5).map((item) => <li key={item.invoice_id}><a className="underline" href={`/invoices/${item.invoice_id}`}>{item.invoice_number}</a> Â· {item.days_overdue} days Â· {item.currency} {item.balance_due}</li>)}</ul>{query.data.anomaly_count > 5 && <p className="mt-2 text-sm">Showing first 5.</p>}</article></div>{query.data.monthly_trend.map((trend) => <article key={trend.currency} className="mt-4 rounded-xl border border-[#c5e6f7] p-4"><h3 className="font-bold">Monthly invoicing Â· {trend.currency}</h3><MonthlyTrendChart currency={trend.currency} months={trend.months} /><div className="mt-2 flex flex-wrap gap-2">{trend.months.map((month) => <span key={month.month} className="rounded-lg bg-[#f4f9fd] p-2 text-sm">{month.month}: {month.invoiced}</span>)}</div><p className="mt-2 text-sm">{trend.latest_zscore === null ? "Not enough variation to calculate a z-score." : `Latest month z-score: ${trend.latest_zscore}. ${trend.unusual ? "Unusual movement: review this amount." : "No unusual movement flagged."}`}</p></article>)}</>}
  </section>;
}
