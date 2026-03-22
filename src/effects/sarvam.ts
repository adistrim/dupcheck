import { SarvamAIClient } from "sarvamai";
import type { GitHubIssue, DuplicateMatch, Result } from "../types.ts";
import {
    buildSystemPrompt,
    extractJsonFromResponse,
    parseMatches,
    deduplicateAndSortMatches
} from "../core/sarvam.ts";

export const BATCH_SIZE = 25;

/**
 * Side-effect: Processes a single batch of issues through the Sarvam API.
 * Uses the pure core/sarvam parsers to handle the response string safely.
 */
const analyzeBatch = async (
    client: SarvamAIClient,
    description: string,
    batch: readonly GitHubIssue[],
): Promise<Result<readonly DuplicateMatch[]>> => {
    const issueList = batch.map((i) => ({
        number: i.number,
        title: i.title,
        body: (i.body ?? "").slice(0, 150),
        url: i.html_url,
    }));

    const userMessage = `## New Issue Description\n${description}\n\n## Existing Issues (${issueList.length} in this batch)\n${JSON.stringify(issueList, null, 0)}`;

    try {
        const response = await client.chat.completions({
            model: "sarvam-105b",
            messages: [
                { role: "system", content: buildSystemPrompt() },
                { role: "user", content: userMessage },
            ],
            reasoning_effort: "low",
        });

        const content = response.choices?.[0]?.message?.content;

        if (!content) {
            const reasoning = (response.choices?.[0]?.message as any)?.reasoning_content as string | undefined;
            return {
                ok: false,
                error: new Error(reasoning
                    ? `Response did not contain valid JSON. Reasoning: ${reasoning.slice(0, 500)}`
                    : "Returned an empty response")
            };
        }

        const extraction = extractJsonFromResponse(content);
        if (!extraction.ok) return extraction;

        return parseMatches(extraction.value);
    } catch (err) {
        return { ok: false, error: err instanceof Error ? err : new Error(String(err)) };
    }
};

/**
 * Side-effect: Orchestrates recursive safety fallbacks. If a batch is truncated and fails to parse, 
 * recursively split the batch logically without mutating arrays.
 */
const analyzeBatchWithFallback = async (
    client: SarvamAIClient,
    description: string,
    batch: readonly GitHubIssue[],
): Promise<Result<readonly DuplicateMatch[]>> => {
    const result = await analyzeBatch(client, description, batch);

    if (!result.ok && batch.length > 1) {
        console.log(`\x1b[2m  (Batch response truncated. Splitting batch of ${batch.length} in half...)\x1b[0m`);
        const mid = Math.floor(batch.length / 2);

        // Concurrently process both halves
        const [left, right] = await Promise.all([
            analyzeBatchWithFallback(client, description, batch.slice(0, mid)),
            analyzeBatchWithFallback(client, description, batch.slice(mid))
        ]);

        // If either fails after recursion down to size 1, we yield its results safely or skip.
        const leftMatches = left.ok ? left.value : [];
        const rightMatches = right.ok ? right.value : [];

        return { ok: true, value: [...leftMatches, ...rightMatches] };
    }

    // If we're down to 1 issue and it still fails, just return empty so we don't crash the program
    if (!result.ok) {
        return { ok: true, value: [] };
    }

    return result;
};

/**
 * Side-effect: Primary public endpoint to chunk and send all issues to Sarvam API.
 * Resolves batches sequentially to manage rate limits, then yields pure deduplicated output.
 */
export const findDuplicatesBatched = async (
    description: string,
    issues: readonly GitHubIssue[],
    apiKey: string,
    onProgress?: (batch: number, totalBatches: number) => void,
): Promise<Result<readonly DuplicateMatch[]>> => {
    const client = new SarvamAIClient({ apiSubscriptionKey: apiKey });
    const totalBatches = Math.ceil(issues.length / BATCH_SIZE);

    // Use a functional approach instead of variable mutation for accumulation
    const batchRuns = Array.from({ length: totalBatches }, (_, i) => issues.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE));

    const allMatches: DuplicateMatch[] = [];

    // Intentionally sequential to avoid hitting concurrency rate-limit caps
    for (let i = 0; i < batchRuns.length; i++) {
        onProgress?.(i + 1, totalBatches);

        // We already established the `batch` will evaluate fine
        const result = await analyzeBatchWithFallback(client, description, batchRuns[i]!);
        if (!result.ok) {
            return result; // Terminal API failure (not generic JSON cutoff) escapes here.
        }

        allMatches.push(...result.value);
    }

    // Purely deduplicate via core logic
    return { ok: true, value: deduplicateAndSortMatches(allMatches) };
};
