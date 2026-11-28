import type { SkillGuide } from "@/features/notebook/skill-guide-types";

export type NotebookSource = { skill: number; title: string; href: string };
export type NotebookChunk = {
  source: NotebookSource;
  title: string;
  question: string;
  text: string;
};

const stopWords = new Set([
  "a", "about", "and", "app", "are", "can", "do", "does", "for", "from", "how", "i", "in", "is", "it", "me", "my", "of", "on", "or", "our", "the", "this", "to", "what", "when", "where", "which", "why", "with", "you", "your",
  "ap", "batao", "btao", "hai", "hain", "he", "ho", "hum", "ka", "kahan", "kaise", "ke", "ki", "kia", "ko", "kya", "main", "mein", "mujhe", "ne", "pe", "se", "ye",
]);

function terms(value: string): string[] {
  return [...new Set((value.toLowerCase().match(/[a-z0-9]+/g) ?? [])
    .filter((term) => term.length > 1 && !stopWords.has(term))
    .map((term) => term.length > 4 && term.endsWith("s") ? term.slice(0, -1) : term))];
}

export function buildNotebookChunks(guide: SkillGuide): NotebookChunk[] {
  return guide.skills.flatMap((skill) => {
    const source = { skill: skill.number, title: skill.title, href: `/notebook#skill-${skill.number}` };
    const summary = skill.sections
      .filter((section) => ["Define", "Problem", "LedgerLite solution", "Code", "Benefits", "Note"].includes(section.title))
      .map((section) => `${section.title}: ${section.body.slice(0, section.title === "Code" ? 450 : 300)}`)
      .join("\n")
      .slice(0, 1300);
    return [
      { source, title: skill.title, question: "", text: summary },
      ...skill.questions.map((item) => ({
        source,
        title: skill.title,
        question: item.question,
        text: `Q: ${item.question}\nA: ${item.answer.slice(0, 850)}`,
      })),
    ];
  });
}

function score(question: string, chunk: NotebookChunk): number {
  const queryTerms = terms(question);
  if (!queryTerms.length) return 0;
  const title = new Set(terms(chunk.title));
  const asked = new Set(terms(chunk.question));
  const body = new Set(terms(chunk.text));
  return queryTerms.reduce((total, term) =>
    total + (title.has(term) ? 7 : 0) + (asked.has(term) ? 5 : 0) + (body.has(term) ? 1 : 0), 0);
}

export function retrieveChunks(question: string, chunks: NotebookChunk[], limit = 3): NotebookChunk[] {
  const ranked = chunks
    .map((chunk) => ({ chunk, score: score(question, chunk) }))
    .filter((item) => item.score >= 5)
    .sort((a, b) => b.score - a.score);
  const counts = new Map<number, number>();
  const selected: NotebookChunk[] = [];
  for (const { chunk } of ranked) {
    const used = counts.get(chunk.source.skill) ?? 0;
    if (used >= 2) continue;
    selected.push(chunk);
    counts.set(chunk.source.skill, used + 1);
    if (selected.length >= limit) break;
  }
  return selected;
}

export function formatRetrievedContext(chunks: NotebookChunk[]): string {
  return chunks.map((chunk) =>
    `[Notebook Skill ${chunk.source.skill}: ${chunk.source.title}]\n${chunk.text}`,
  ).join("\n\n");
}
