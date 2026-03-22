import { validateConfig } from "./config.ts";
import { fetchAllIssues } from "./effects/github.ts";
import { findDuplicatesBatched } from "./effects/sarvam.ts";
import {
    promptUser,
    promptMultiLine,
    printError,
    printInfo,
    printSuccess,
    renderResults
} from "./effects/cli.ts";

/**
 * Imperative Shell: Orchestrates side-effects through the functional core pipelines.
 * Explicitly terminates on `Result<Error>` conditions instead of catching generic throwables.
 */
const main = async (): Promise<void> => {
    console.log("\n\x1b[1m🔍 dupcheck — GitHub Issue Duplicate Finder\x1b[0m\n");

    // 1. Validate Config (Pure logic bound to Env Side-effects)
    const configResult = validateConfig(Bun.env);
    if (!configResult.ok) {
        return printError(configResult.error.message);
    }
    const { githubToken, sarvamApiKey } = configResult.value;

    // 2. I/O Input Prompts
    const repoInput = await promptUser("Enter the GitHub repository (e.g. owner/repo): ");
    const parts = repoInput.split("/");
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
        return printError(`Invalid repository format: "${repoInput}". Expected "owner/repo".`);
    }
    const [owner, repo] = parts as [string, string];

    const description = await promptMultiLine("\nDescribe the issue you want to report:");
    if (!description) {
        return printError("Issue description cannot be empty.");
    }

    const checkClosedStr = await promptUser("\nAlso check closed issues? (y/n): ");
    const checkClosed = checkClosedStr.toLowerCase() === "y";

    // 3. I/O Effect: Feeds to Pure Accumulator
    console.log(`\nChecking '${owner}/${repo}' for duplicates...`);

    const openIssuesResult = await fetchAllIssues(owner, repo, "open", githubToken);
    if (!openIssuesResult.ok) {
        return printError(openIssuesResult.error.message);
    }
    printInfo(`Fetched ${openIssuesResult.value.length} open issues.`);

    let allIssues = [...openIssuesResult.value];

    if (checkClosed) {
        const closedIssuesResult = await fetchAllIssues(owner, repo, "closed", githubToken);
        if (!closedIssuesResult.ok) {
            return printError(closedIssuesResult.error.message);
        }
        printInfo(`Fetched ${closedIssuesResult.value.length} closed issues.`);
        allIssues = [...allIssues, ...closedIssuesResult.value];
    }

    if (allIssues.length === 0) {
        return printSuccess("No existing issues found in this repository. Your issue is new.");
    }

    // 4. I/O Effect: Sarvam-M Parallel Batches Mapping to Pure Parsers
    printInfo(`\nAnalyzing ${allIssues.length} issues (in batches of 25)...`);

    const duplicatesResult = await findDuplicatesBatched(
        description,
        allIssues,
        sarvamApiKey,
        (batch, total) => printInfo(`  Analyzing batch ${batch}/${total}...`)
    );

    if (!duplicatesResult.ok) {
        return printError(`API failure: ${duplicatesResult.error.message}`);
    }

    // 5. I/O Effect: Print pure mapping representations
    renderResults(duplicatesResult.value);
};

main();
