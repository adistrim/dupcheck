import type { Config, Result } from "./types.ts";

/**
 * Pure function to validate process environment variables into a strongly-typed Config.
 * Returns an explicit Error-typed failure state on invalid environment rather than throwing.
 */
export const validateConfig = (env: Readonly<Record<string, string | undefined>>): Result<Config> => {
    const { GITHUB_TOKEN, SARVAM_API_KEY } = env;

    if (!GITHUB_TOKEN) {
        return {
            ok: false,
            error: new Error(
                "GITHUB_TOKEN is not set.\nCreate a personal access token at https://github.com/settings/tokens and add it to your .env file."
            ),
        };
    }

    if (!SARVAM_API_KEY) {
        return {
            ok: false,
            error: new Error(
                "SARVAM_API_KEY is not set.\nGet your API key at https://dashboard.sarvam.ai and add it to your .env file."
            ),
        };
    }

    return {
        ok: true,
        value: {
            githubToken: GITHUB_TOKEN,
            sarvamApiKey: SARVAM_API_KEY,
        },
    };
};
