import * as readline from "readline/promises";
import type { DuplicateMatch } from "../types.ts";

const RESET = "\x1b[0m";
const BOLD = "\x1b[1m";
const DIM = "\x1b[2m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const CYAN = "\x1b[36m";
const RED = "\x1b[31m";

export const printInfo = (message: string): void => console.log(`${DIM}${message}${RESET}`);
export const printError = (message: string): void => console.error(`\n${RED}✗ Error:${RESET} ${message}\n`);
export const printSuccess = (message: string): void => console.log(`\n${GREEN}✓ ${message}${RESET}\n`);

/**
 * Evaluates match arrays functionally without nested loops.
 */
export const renderResults = (matches: readonly DuplicateMatch[]): void => {
    const strong = matches.filter((m) => m.score >= 4);

    if (strong.length === 0) {
        printSuccess("No close duplicates found. Your issue appears to be new.");
        return;
    }

    console.log(`\n${BOLD}Top matches for your issue:${RESET}\n`);

    matches.forEach((m, i) => {
        const scoreColor = m.score >= 7 ? RED : m.score >= 4 ? YELLOW : DIM;
        console.log(`${BOLD}${i + 1}. [#${m.number}] ${m.title}${RESET} ${scoreColor}(score: ${m.score}/10)${RESET}`);
        console.log(`   ${CYAN}URL:${RESET} ${m.url}`);
        console.log(`   ${DIM}Reason: ${m.reason}${RESET}\n`);
    });
};

/**
 * Side-effect: Asynchronously reads single-line inputs using node's `readline/promises`.
 * Completely replaces the buggy `fs.readSync` hack with standardized promises natively accessible.
 */
export const promptUser = async (question: string): Promise<string> => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
        const answer = await rl.question(question);
        return answer.trim();
    } finally {
        rl.close();
    }
};

/**
 * Side-effect: Recursively loops asynchronously until empty line is hit. 
 * Avoids the internal mutable `while(true)` loops replacing it with pure reduction.
 */
export const promptMultiLine = async (question: string): Promise<string> => {
    console.log(question);
    printInfo("(Enter your description. Press Enter on an empty line to finish.)\n");

    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

    const lines: string[] = [];

    try {
        for await (const line of rl) {
            if (line.trim() === "") break;
            lines.push(line);
        }
    } finally {
        rl.close();
    }

    return lines.join("\n").trim();
};
