import type { GitHubIssue, Result } from "../types.ts";

interface GitHubAPIError {
    message: string;
    documentation_url?: string;
}

/**
 * Pure function: parse the relative URL from the messy GitHub `Link` header.
 */
const getNextPageUrl = (linkHeader: string | null): string | null => {
    if (!linkHeader) return null;
    const match = linkHeader.match(/<([^>]+)>;\s*rel="next"/);
    return match ? match[1]! : null;
};

/**
 * Side-effect: Recursive pagination logic for GitHub's issue endpoint. 
 * Replaces the imperative `while(url)` loop with a recursive state accumulator, maintaining immutability.
 */
const fetchIssuesRecursive = async (
    url: string,
    headers: Record<string, string>,
    acc: readonly GitHubIssue[],
): Promise<Result<readonly GitHubIssue[]>> => {
    try {
        const response = await fetch(url, { headers });

        if (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0") {
            const resetTime = response.headers.get("x-ratelimit-reset");
            const resetDate = resetTime ? new Date(Number(resetTime) * 1000).toLocaleTimeString() : "soon";
            return {
                ok: false,
                error: new Error(
                    `GitHub API rate limit exceeded. Resets at ${resetDate}.\nSet the GITHUB_TOKEN environment variable to increase your rate limit.`
                ),
            };
        }

        if (!response.ok) {
            const errorBody = (await response.json().catch(() => null)) as GitHubAPIError | null;
            const msg = errorBody?.message ?? response.statusText;
            return { ok: false, error: new Error(`GitHub API error (${response.status}): ${msg}`) };
        }

        const rawIssues = (await response.json()) as readonly GitHubIssue[];

        // Purely filter PRs and map into strict structure representation without mutative push
        const issuesList: readonly GitHubIssue[] = rawIssues
            .filter((issue) => !(issue as unknown as { pull_request: unknown }).pull_request)
            .map((issue) => ({
                number: issue.number,
                title: issue.title,
                body: issue.body,
                html_url: issue.html_url,
            }));

        const nextUrl = getNextPageUrl(response.headers.get("Link"));
        const combined = [...acc, ...issuesList];

        // Recurse cleanly if next page exists
        if (nextUrl) {
            return fetchIssuesRecursive(nextUrl, headers, combined);
        }

        return { ok: true, value: combined };
    } catch (err) {
        return { ok: false, error: err instanceof Error ? err : new Error(String(err)) };
    }
};

/**
 * Side-effect: Bootstraps the recursive fetching of issue states.
 */
export const fetchAllIssues = (
    owner: string,
    repo: string,
    state: "open" | "closed",
    token: string,
): Promise<Result<readonly GitHubIssue[]>> => {
    const url = `https://api.github.com/repos/${owner}/${repo}/issues?state=${state}&per_page=100`;
    const headers: Record<string, string> = {
        Accept: "application/vnd.github+json",
        "User-Agent": "dupcheck-cli",
        Authorization: `Bearer ${token}`
    };

    return fetchIssuesRecursive(url, headers, []);
};
