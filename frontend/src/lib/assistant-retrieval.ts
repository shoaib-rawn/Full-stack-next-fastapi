import "server-only";

import { neon } from "@neondatabase/serverless";
import { readSkillGuide } from "@/features/notebook/skill-guide-parser";
import { buildNotebookChunks, formatRetrievedContext, retrieveChunks } from "@/lib/assistant-retrieval-core";

const embeddingModel = "gemini-embedding-2";
const embeddingSize = 768;

function languageFor(question: string): "ur" | "en" {
  return /\b(kya|kia|kyun|kaise|kahan|batao|btao|samjha|mujhe|mein|hai|hain)\b/i.test(question) ? "ur" : "en";
}

const guideChunks = {
  ur: buildNotebookChunks(readSkillGuide("ur")),
  en: buildNotebookChunks(readSkillGuide("en")),
};

function lexicalNotebook(question: string) {
  const chunks = retrieveChunks(question, guideChunks[languageFor(question)]);
  const seen = new Set<number>();
  const sources = chunks.map((chunk) => chunk.source).filter((source) => {
    if (seen.has(source.skill)) return false;
    seen.add(source.skill);
    return true;
  });
  return { context: formatRetrievedContext(chunks), sources, retrieval: "keyword" as const };
}

type VectorRow = {
  skill_number: number;
  title: string;
  content: string;
  similarity: number;
};

export async function retrieveNotebook(question: string) {
  const key = process.env.GOOGLE_GEMINI_API_KEY;
  const url = process.env.NOTEBOOK_DATABASE_URL;
  if (!key || !url) return lexicalNotebook(question);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${embeddingModel}:embedContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          model: `models/${embeddingModel}`,
          content: { parts: [{ text: `task: question answering | query: ${question}` }] },
          output_dimensionality: embeddingSize,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
      },
    );
    if (!response.ok) throw new Error(`embedding_http_${response.status}`);
    const body = await response.json() as { embedding?: { values?: number[] } };
    const values = body.embedding?.values;
    if (!values || values.length !== embeddingSize || values.some((value) => !Number.isFinite(value))) {
      throw new Error("invalid_embedding");
    }

    const db = neon(url);
    const rows = await db`
      SELECT skill_number, title, content,
             1 - (embedding <=> ${JSON.stringify(values)}::vector) AS similarity
      FROM notebook_vectors
      WHERE language = ${languageFor(question)}
        AND embedding_model = ${embeddingModel}
      ORDER BY embedding <=> ${JSON.stringify(values)}::vector
      LIMIT 6
    ` as VectorRow[];
    const seen = new Set<number>();
    const selected = rows.filter((row) => {
      if (Number(row.similarity) < 0.35 || seen.has(row.skill_number)) return false;
      seen.add(row.skill_number);
      return true;
    }).slice(0, 3);
    if (!selected.length) return lexicalNotebook(question);
    return {
      context: selected.map((row) => `[Notebook Skill ${row.skill_number}: ${row.title}]\n${row.content}`).join("\n\n"),
      sources: selected.map((row) => ({
        skill: row.skill_number,
        title: row.title,
        href: `/notebook#skill-${row.skill_number}`,
      })),
      retrieval: "vector" as const,
    };
  } catch (error) {
    console.error("ledgerbot.vector_retrieval_failed", { reason: error instanceof Error ? error.message : "unknown" });
    return lexicalNotebook(question);
  }
}
