# dupcheck

A lean CLI tool that checks if your GitHub issue already exists. It fetches issues from any repo and uses [Sarvam-105b](https://www.sarvam.ai/) to find potential duplicates, ranked by similarity.

## Setup

```bash
bun install

# Configure environment
cp .env.example .env
# Edit .env and add your keys:
#   GITHUB_TOKEN  — GitHub personal access token (https://github.com/settings/tokens)
#   SARVAM_API_KEY — Sarvam AI API key (https://dashboard.sarvam.ai)
```

## Usage

```bash
bun run start
```

The CLI will walk you through:

1. Enter the GitHub repo (e.g. `facebook/react`)
2. Describe the issue you want to report (multi-line, end with empty line)
3. Optionally include closed issues in the search

## Sample Output

```
🔍 dupcheck — GitHub Issue Duplicate Finder

Enter the GitHub repository (e.g. owner/repo): facebook/react
Describe the issue you want to report:
(Enter your description. Press Enter on an empty line to finish.)

Memory leak when using WebSocket in useEffect cleanup
Component unmounts but socket stays open, RAM grows unbounded

Also check closed issues? (y/n): n

Checking 'facebook/react' for duplicates...
Fetched 143 open issues.
Analyzing 143 issues...

Top matches for your issue:

1. [#412] Memory leak in websocket handler (score: 9/10)
   URL: https://github.com/facebook/react/issues/412
   Reason: Both describe unbounded memory growth under persistent socket connections.

2. [#389] High RAM usage over time (score: 7/10)
   URL: https://github.com/facebook/react/issues/389
   Reason: Reports gradual memory increase which aligns with a leak pattern.

3. [#401] useEffect cleanup not firing on unmount (score: 6/10)
   URL: https://github.com/facebook/react/issues/401
   Reason: Cleanup lifecycle issue could cause the socket leak described.
```

If no close matches are found, you'll see:

```
✓ No close duplicates found. Your issue appears to be new.
```

## License

This project is licensed under the [MIT License](LICENSE).
