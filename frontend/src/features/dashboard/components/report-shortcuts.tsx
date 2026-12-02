"use client";

import { useState } from "react";
import { LEDGERBOT_OPEN_EVENT } from "@/lib/ledgerbot-client-session";
import { downloadReport } from "@/lib/download-report";
import { REPORT_DOWNLOADS, type ReportDownload } from "@/lib/report-actions";

export function ReportShortcuts() {
  const [busy, setBusy] = useState<ReportDownload | null>(null);
  const [error, setError] = useState("");

  async function download(kind: ReportDownload) {
    setError(""); setBusy(kind);
    try { await downloadReport(kind); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not download the report."); }
    finally { setBusy(null); }
  }

  return <section className="mt-6 rounded-3xl border-2 border-[#b7dff2] bg-white p-5 sm:p-6" aria-label="Reports">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-black text-[#082d63]">Need a report?</h2><p className="mt-1 text-sm text-[#58718c]">Ask LedgerBot about overdue invoices, balances or your forecast.</p></div><button type="button" onClick={() => window.dispatchEvent(new Event(LEDGERBOT_OPEN_EVENT))} className="rounded-xl bg-[#1267c9] px-4 py-3 font-bold text-white">Ask LedgerBot</button></div>
    <details className="mt-4"><summary className="cursor-pointer text-sm font-bold text-[#1267c9]">Download a report directly</summary><div className="mt-3 flex flex-wrap gap-2">{(["weekly", "summary", "excel"] as const).map((kind) => <button key={kind} type="button" disabled={busy !== null} onClick={() => void download(kind)} className="rounded-lg border border-[#a7cde2] px-3 py-2 text-sm font-bold text-[#0759a8] disabled:opacity-50">{busy === kind ? "Downloading…" : REPORT_DOWNLOADS[kind].label}</button>)}</div></details>
    {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700">{error}</p>}
  </section>;
}
