import "server-only";

import { readSkillGuide } from "@/features/notebook/skill-guide-parser";
import { buildNotebookChunks, formatRetrievedContext, retrieveChunks } from "@/lib/assistant-retrieval-core";

function languageFor(question: string): "ur" | "en" {
  return /\b(kya|kia|kyun|kaise|kahan|batao|btao|samjha|mujhe|mein|hai|hain)\b/i.test(question) ? "ur" : "en";
}

const guideChunks = {
  ur: buildNotebookChunks(readSkillGuide("ur")),
  en: buildNotebookChunks(readSkillGuide("en")),
};

export function retrieveNotebook(question: string) {
  const chunks = retrieveChunks(question, guideChunks[languageFor(question)]);
  const seen = new Set<number>();
  const sources = chunks.map((chunk) => chunk.source).filter((source) => {
    if (seen.has(source.skill)) return false;
    seen.add(source.skill);
    return true;
  });
  return { context: formatRetrievedContext(chunks), sources };
}
