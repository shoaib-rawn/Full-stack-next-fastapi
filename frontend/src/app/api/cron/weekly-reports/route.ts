import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET ?? "";
  const supplied = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const actualBytes = Buffer.from(supplied);
  const expectedBytes = Buffer.from(expected);
  if (secret.length < 32 || actualBytes.length !== expectedBytes.length || !timingSafeEqual(actualBytes, expectedBytes)) {
    return NextResponse.json({ detail: "Unauthorized" }, { status: 401 });
  }
  try {
    const response = await fetch(`${process.env.API_URL}/reports/cron/weekly`, { headers: { Authorization: expected }, cache: "no-store", signal: AbortSignal.timeout(50000) });
    return NextResponse.json({ status: response.ok ? "completed" : "failed" }, { status: response.ok ? 200 : 502 });
  } catch { return NextResponse.json({ status: "failed" }, { status: 502 }); }
}
