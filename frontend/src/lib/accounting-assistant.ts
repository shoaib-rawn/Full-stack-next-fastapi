import "server-only";

type Summary = { total_customers: number; total_invoices: number; issued_invoices: number; partially_paid_invoices: number; paid_invoices: number; void_invoices: number; currency_totals: { currency: string; total_invoiced: string; total_paid: string; total_outstanding: string }[] };
type Insights = { forecast: { currency: string; estimated_monthly_invoiced: string; invoice_count: number }[]; anomaly_count: number; anomalies: { invoice_number: string; days_overdue: number; currency: string; balance_due: string }[]; monthly_trend: { currency: string; latest_zscore: number | null; unusual: boolean; months: { month: string; invoiced: string }[] }[] };

async function selectTool(question: string): Promise<"summary" | "insights" | null> {
  const key = process.env.GOOGLE_GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GOOGLE_GEMINI_MODEL ?? "gemini-3.5-flash-lite";
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: "Choose a tool only if the user asks for their organization's actual accounting figures. Choose invoice_insights for forecasts, anomalies or overdue invoices; choose accounting_summary for customer or invoice counts and financial balances. For how-to questions do not call a tool. Never infer an organization ID." }] },
        contents: [{ role: "user", parts: [{ text: question }] }],
        tools: [{ functionDeclarations: [
          { name: "accounting_summary", description: "Read counts and totals for the authenticated organization", parameters: { type: "OBJECT", properties: {} } },
          { name: "invoice_insights", description: "Read overdue invoice alerts and a three-month forecast for the authenticated organization", parameters: { type: "OBJECT", properties: {} } },
        ] }],
        generationConfig: { temperature: 0, maxOutputTokens: 100 },
      }), cache: "no-store", signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return null;
    const result = await response.json() as { candidates?: { content?: { parts?: { functionCall?: { name?: string } }[] } }[] };
    const name = result.candidates?.[0]?.content?.parts?.find((part) => part.functionCall)?.functionCall?.name;
    return name === "accounting_summary" ? "summary" : name === "invoice_insights" ? "insights" : null;
  } catch { return null; }
}

// Money and counts are returned directly from authenticated backend tools;
// user text never becomes SQL, a tenant identifier, or a URL.
export async function accountingAnswer(question: string, token: string): Promise<string | null> {
  const normalized = question.toLowerCase();
  const report = /\b(forecast|prediction|predict|anomal\w*|overdue|late|past due|late payment|trend|z.score)\b/i.test(normalized);
  const summary = /\b(how many|kitn[aeiy]|count|total|balance|outstanding|unpaid|paid|revenue|receivable|customer count)\b/i.test(normalized)
    && /\b(invoice|invoices|customer|customers|payment|payments|balance|outstanding|revenue|receivable|unpaid)\b/i.test(normalized);
  if (!report && !summary) return null;
  const selected = await selectTool(question);
  const path = selected ?? (report ? "insights" : "summary");
  const response = await fetch(`${process.env.API_URL ?? "http://127.0.0.1:8000"}/reports/${path}`, {
    headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Report data is unavailable right now.");
  if (path === "insights") {
    const data = await response.json() as Insights;
    if (/forecast|prediction|predict/i.test(normalized)) {
      const lines = data.forecast.map((item) => `${item.currency}: ${item.estimated_monthly_invoiced} per month (${item.invoice_count} invoices in the previous three complete months).`);
      return lines.length ? `Estimated monthly invoicing, based on the previous three complete months:\n${lines.join("\n")}\nThis estimate is not guaranteed income.` : "There is no invoice history in the previous three complete months, so I cannot estimate monthly invoicing yet.";
    }
    if (/trend|z.score|anomal/i.test(normalized)) {
      const lines = data.monthly_trend.map((trend) => {
        const latest = trend.months.at(-1);
        return `${trend.currency}: ${latest ? `${latest.month} invoiced ${latest.invoiced}. ` : ""}${trend.latest_zscore === null ? "No z-score is available because the baseline has no variation." : `Latest z-score ${trend.latest_zscore}; ${trend.unusual ? "unusual movement flagged" : "no unusual movement flagged"}.`}`;
      });
      return lines.length ? `Monthly invoicing trend:\n${lines.join("\n")}\nThis is a statistical signal, not proof of an error.` : "There is no completed-month invoice history to assess a trend yet.";
    }
    const rows = data.anomalies.slice(0, 5).map((item) => `${item.invoice_number}: ${item.currency} ${item.balance_due}, ${item.days_overdue} days overdue.`);
    return `Your organization has ${data.anomaly_count} overdue invoice(s).${rows.length ? `\n${rows.join("\n")}` : ""}\nThese are rule-based alerts, not proof of an error.`;
  }
  const data = await response.json() as Summary;
  const totals = data.currency_totals.map((item) => `${item.currency}: invoiced ${item.total_invoiced}, paid ${item.total_paid}, outstanding ${item.total_outstanding}.`);
  return `Your organization has ${data.total_customers} customers and ${data.total_invoices} invoices. Invoice status: ${data.issued_invoices} issued, ${data.partially_paid_invoices} partially paid, ${data.paid_invoices} paid, ${data.void_invoices} void.${totals.length ? `\n${totals.join("\n")}` : "\nThere are no invoice amounts yet."}`;
}
