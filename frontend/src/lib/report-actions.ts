export type ReportDownload = "weekly" | "summary" | "excel";

export const REPORT_DOWNLOADS: Record<ReportDownload, { label: string; path: string; filename: string }> = {
  weekly: { label: "Download weekly report (PDF)", path: "/reports/weekly.pdf", filename: "ledgerlite-weekly.pdf" },
  summary: { label: "Download summary (PDF)", path: "/reports/summary.pdf", filename: "ledgerlite-summary.pdf" },
  excel: { label: "Download invoices (Excel)", path: "/reports/export.xlsx", filename: "ledgerlite-invoices.xlsx" },
};

export function reportDownloadIntent(question: string): ReportDownload | null {
  const text = question.toLowerCase();
  const wantsFile = /\b(download|export|save|file|pdf|excel|xlsx|downloadable)\b/.test(text) || /\b(download|export)\s*(kar|karo|karden|kr)/.test(text);
  if (!wantsFile) return null;
  if (/\b(excel|xlsx|spreadsheet)\b/.test(text)) return "excel";
  if (/\b(weekly|week|hafta|haftay|haftawar|hafta\w*)\b/.test(text)) return "weekly";
  if (/\b(export)\b/.test(text) && /\b(invoice|invoices)\b/.test(text)) return "excel";
  if (/\b(pdf|report|summary)\b/.test(text)) return "summary";
  return null;
}
