import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!["insights", "export.xlsx", "summary.pdf", "weekly.pdf"].includes(kind)) return NextResponse.json({ detail: "Not found" }, { status: 404 });
  const token = (await cookies()).get("access_token")?.value;
  if (!token) return NextResponse.json({ detail: "Authentication required" }, { status: 401 });
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://127.0.0.1:8000"}/reports/${kind}`, {
      headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) return NextResponse.json(await response.json(), { status: response.status });
    return new NextResponse(response.body, { headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/json",
      "Content-Disposition": response.headers.get("content-disposition") ?? "inline",
      "Cache-Control": "no-store",
    } });
  } catch { return NextResponse.json({ detail: "Report service unavailable" }, { status: 503 }); }
}
