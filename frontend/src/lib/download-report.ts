"use client";

import { httpClient } from "@/lib/http-client";
import { REPORT_DOWNLOADS, type ReportDownload } from "@/lib/report-actions";
import { ApiError } from "@/lib/api-error";

export async function downloadReport(kind: ReportDownload): Promise<void> {
  try {
    const report = REPORT_DOWNLOADS[kind];
    const response = await httpClient.get<Blob>(report.path, { responseType: "blob", timeout: 45000 });
    const url = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = report.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404 && kind === "weekly") {
      throw new Error("Your first weekly report is not available yet. Please try after the next scheduled run.");
    }
    throw new Error("Could not download the report. Please try again.");
  }
}
