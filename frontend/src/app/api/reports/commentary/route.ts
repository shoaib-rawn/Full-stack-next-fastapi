import { cookies } from "next/headers";
import { NextResponse } from "next/server";

// Only a yes/no status is sent to Gemini; monetary values and identities stay in LedgerLite.
export async function POST() {
  const token = (await cookies()).get("access_token")?.value;
  if (!token) return NextResponse.json({ detail: "Sign in to use report commentary." }, { status: 401 });
  const key = process.env.GOOGLE_GEMINI_API_KEY;
  if (!key) return NextResponse.json({ detail: "AI commentary is unavailable." }, { status: 503 });
  try {
    const result = await fetch(`${process.env.API_URL ?? "http://127.0.0.1:8000"}/reports/weekly-context`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(12000) });
    if (!result.ok) return NextResponse.json({ detail: result.status === 404 ? "The first weekly report is not available yet." : "Could not read the weekly report." }, { status: result.status === 404 ? 404 : 503 });
    const data = await result.json() as { has_overdue: boolean };
    const status = data.has_overdue ? "The report contains overdue invoices." : "The report has no overdue invoices.";
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(process.env.GOOGLE_GEMINI_MODEL ?? "gemini-3.5-flash-lite")}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: "Write one short, cautious accounting report comment based only on the provided status. Give a practical next step. Do not invent numbers, names, invoice details, guarantees, advice about tax, or facts. No markdown." }] }, contents: [{ parts: [{ text: status }] }], generationConfig: { temperature: 0.1, maxOutputTokens: 100 } }),
      cache: "no-store", signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return NextResponse.json({ detail: "AI commentary is temporarily unavailable." }, { status: 503 });
    const answer = await response.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const commentary = answer.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();
    if (!commentary || /\d/.test(commentary) || commentary.length > 500) return NextResponse.json({ detail: "AI commentary could not be verified." }, { status: 503 });
    return NextResponse.json({ commentary }, { headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ detail: "AI commentary is temporarily unavailable." }, { status: 503 }); }
}
