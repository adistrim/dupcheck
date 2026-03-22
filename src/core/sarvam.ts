import type { DuplicateMatch, Result } from "../types.ts";

export const buildSystemPrompt = (): string => `You are a duplicate issue detector for GitHub repositories. You will receive:
1. A user's new issue description.
2. A list of existing GitHub issues (each with number, title, body, and URL).

Your task: identify the top 5 existing issues that are most similar to the user's new issue. Rank them by relevance.

Respond ONLY with a JSON object in this exact format (no markdown, no explanation outside the JSON):
{
  "matches": [
    {
      "number": <issue number>,
      "title": "<issue title>",
      "url": "<issue URL>",
      "score": <1-10 similarity score>,
      "reason": "<one-sentence explanation of why this is similar>"
    }
  ]
}

Scoring rules — use the FULL 1-10 range:
- 9-10: Almost certainly the same bug — same failure mode, same component, same root cause.
- 7-8: Strongly related — same component AND same type of broken behavior, likely the same underlying problem.
- 5-6: Meaningfully related — overlapping component or failure mode, but clearly different bugs.
- 3-4: Weak connection — shared general category (e.g. both mention "uploads" or "error messages") but different failure modes and different components.
- 1-2: Barely related — only a vague thematic overlap.

Critical instructions:
- When scoring, focus on the SPECIFIC failure mode, root cause, and affected component. Two issues that share a general category like "upload errors" or "error messages" but describe different broken behaviors should score 4 or below.
- A score above 6 should ONLY be given if the issues describe the same broken behavior in the same part of the system.
- Do NOT conflate surface-level keyword overlap with actual semantic similarity.
- Each score in your response should be meaningfully different. Avoid flat scoring where most results get the same number.
- If no issues are meaningfully related, return an empty "matches" array.
- Sort by score descending.
- Be concise and specific in your reasons — cite the exact overlap or lack thereof.`;

/**
 * Pure function to extract a JSON string from the model's output buffer, circumventing `<think>` tags.
 */
export const extractJsonFromResponse = (content: string): Result<string> => {
    const thinkEnd = content.lastIndexOf("</think>");
    const searchable = thinkEnd !== -1 ? content.slice(thinkEnd + "</think>".length) : content;

    const jsonStart = searchable.indexOf("{");
    const jsonEnd = searchable.lastIndexOf("}");

    if (jsonStart === -1 || jsonEnd === -1 || jsonEnd <= jsonStart) {
        return { ok: false, error: new Error("No JSON found in response.") };
    }

    return { ok: true, value: searchable.slice(jsonStart, jsonEnd + 1) };
};

/**
 * Pure function to parse the extracted JSON string into DuplicateMatches.
 */
export const parseMatches = (jsonStr: string): Result<readonly DuplicateMatch[]> => {
    try {
        const parsed = JSON.parse(jsonStr) as { matches: readonly DuplicateMatch[] };
        return { ok: true, value: parsed.matches ?? [] };
    } catch {
        return { ok: false, error: new Error(`Failed to parse response as JSON:\n${jsonStr.slice(0, 500)}`) };
    }
};

/**
 * Pure function to merge, deduplicate by issue number (keeping highest score), and sort multiple batches.
 */
export const deduplicateAndSortMatches = (
    matches: readonly DuplicateMatch[]
): readonly DuplicateMatch[] => {
    const byNumber = new Map<number, DuplicateMatch>();

    for (const m of matches) {
        const existing = byNumber.get(m.number);
        if (!existing || m.score > existing.score) {
            byNumber.set(m.number, m);
        }
    }

    return [...byNumber.values()]
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
};
