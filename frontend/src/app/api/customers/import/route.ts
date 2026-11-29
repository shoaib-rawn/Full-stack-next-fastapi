import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const token = (await cookies()).get("access_token")?.value;
  if (!token) return NextResponse.json({ detail: "Authentication required." }, { status: 401 });
  const body = await request.text();
  if (body.length > 150_000) return NextResponse.json({ detail: "File is too large." }, { status: 413 });
  try {
    const response = await fetch(`${process.env.API_URL ?? "http://127.0.0.1:8000"}/customers/import`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body, cache: "no-store", signal: AbortSignal.timeout(20000),
    });
    return NextResponse.json(await response.json(), { status: response.status });
  } catch {
    return NextResponse.json({ detail: "Could not reach the import service." }, { status: 503 });
  }
}
