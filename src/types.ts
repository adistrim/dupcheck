/**
 * Algebraic representation of a success or failure state.
 * Eliminates the need to `throw` exceptions for expected error paths.
 */
export type Result<T, E = Error> =
    | { readonly ok: true; readonly value: T }
    | { readonly ok: false; readonly error: E };

export interface Config {
    readonly githubToken: string;
    readonly sarvamApiKey: string;
}

export interface GitHubIssue {
    readonly number: number;
    readonly title: string;
    readonly body: string | null;
    readonly html_url: string;
}

export interface DuplicateMatch {
    readonly number: number;
    readonly title: string;
    readonly url: string;
    readonly score: number;
    readonly reason: string;
}
