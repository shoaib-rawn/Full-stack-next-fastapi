import { createHash, timingSafeEqual } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { NextRequest, NextResponse } from "next/server";
import { readSkillGuide } from "@/features/notebook/skill-guide-parser";
import { buildNotebookChunks } from "@/lib/assistant-retrieval-core";

export const maxDuration = 60;

const model = "gemini-embedding-2";
const dimensions = 768;

function authorized(request: NextRequest): boolean {
  const expected = process.env.NOTEBOOK_INDEX_TOKEN;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!expected || !supplied) return false;
  const left = Buffer.from(expected);
  const right = Buffer.from(supplied);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ detail: "Not found." }, { status: 404 });
  const key = process.env.GOOGLE_GEMINI_API_KEY;
  const url = process.env.NOTEBOOK_DATABASE_URL;
  if (!key || !url) return NextResponse.json({ detail: "Index configuration is missing." }, { status: 503 });

  let offset: number;
  try {
    const body = await request.json() as { offset?: unknown };
    offset = body.offset as number;
  } catch {
    return NextResponse.json({ detail: "Invalid request." }, { status: 400 });
  }
  if (!Number.isInteger(offset) || offset < 0 || offset > 200) {
    return NextResponse.json({ detail: "Invalid offset." }, { status: 400 });
  }

  const chunks = (["en", "ur"] as const).flatMap((language) =>
    buildNotebookChunks(readSkillGuide(language))
      .filter((chunk) => !chunk.question)
      .map((chunk) => ({ language, ...chunk })),
  );
  const db = neon(url);
  let indexed = 0;
  let unchanged = 0;

  for (const chunk of chunks.slice(offset, offset + 4)) {
    const chunkKey = `${chunk.language}:skill:${chunk.source.skill}`;
    const contentHash = createHash("sha256").update(chunk.text).digest("hex");
    const existing = await db`
      SELECT content_hash FROM notebook_vectors
      WHERE chunk_key = ${chunkKey} AND embedding_model = ${model}
    `;
    if (existing[0]?.content_hash === contentHash) {
      unchanged++;
      continue;
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          model: `models/${model}`,
          content: { parts: [{ text: `title: ${chunk.title} | text: ${chunk.text}` }] },
          output_dimensionality: dimensions,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!response.ok) {
      console.error("ledgerbot.index_embedding_rejected", { status: response.status, chunk: chunkKey });
      return NextResponse.json({ detail: "Embedding service failed.", offset, indexed, unchanged }, { status: 502 });
    }
    const result = await response.json() as { embedding?: { values?: number[] } };
    const values = result.embedding?.values;
    if (!values || values.length !== dimensions || values.some((value) => !Number.isFinite(value))) {
      return NextResponse.json({ detail: "Invalid embedding dimensions.", offset, indexed, unchanged }, { status: 502 });
    }
    const vector = JSON.stringify(values);
    await db`
      INSERT INTO notebook_vectors
        (chunk_key, language, skill_number, title, content, content_hash, embedding_model, embedding)
      VALUES
        (${chunkKey}, ${chunk.language}, ${chunk.source.skill}, ${chunk.title}, ${chunk.text}, ${contentHash}, ${model}, ${vector}::vector)
      ON CONFLICT (chunk_key) DO UPDATE SET
        title = EXCLUDED.title,
        content = EXCLUDED.content,
        content_hash = EXCLUDED.content_hash,
        embedding_model = EXCLUDED.embedding_model,
        embedding = EXCLUDED.embedding,
        updated_at = now()
    `;
    indexed++;
  }

  return NextResponse.json({ nextOffset: Math.min(offset + 4, chunks.length), total: chunks.length, indexed, unchanged });
}
