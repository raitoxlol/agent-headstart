<img src="assets/icon.svg" width="64" height="64" alt="Headstart logo">

# Headstart

**Read ahead while you type.** Headstart watches the prompt going into Claude Code, finds the files that matter, and puts short excerpts in front of the agent before Enter reaches it.

The terminal still runs the real agent. Headstart adds a temporary `UserPromptSubmit` hook, keeps its context under Claude Code's 10,000-character hand-off behavior, and removes the temporary files when the session ends.

![Headstart running Claude Code on the Express repo](evidence/headstart-run.gif)

A real, uncut run on the Express repo, recorded through a PTY. The grey `headstart ready:` line at the bottom updates while the prompt is being typed, before Enter is pressed. The cast file is [`evidence/headstart-run.cast`](evidence/headstart-run.cast). Claude Code's account usage notice was blanked out; nothing else was edited.

## Try it

Requires Node.js 20 or newer.

```bash
git clone https://github.com/raitoxlol/agent-headstart
cd agent-headstart && npm install && npm link
cd /path/to/your/repo
headstart claude
```

Type a prompt, pause briefly, and look for the grey `headstart ready:` line on the bottom row. Press Enter as usual. Headstart forwards the same keystrokes to Claude Code, including backspace, history keys, and bracketed multiline paste.

If the wrapper cannot start an interactive PTY, it runs `claude` directly. A missing optional integration never blocks the agent.

## What it reads

- Word matching ranks tracked and non-ignored text files by path, symbols, and content.
- Matching line windows keep the hand-off short. Files with secret-shaped names or secret-looking first lines are skipped.
- Jev can rerank filenames and symbols when `TYPESAFE_API_KEY` is set. Jev receives the half-typed prompt, filenames, and symbols. It does not receive file contents. Without the key, ranking is local and free.
- URLs in a prompt are sent to `firecrawl-local scrape --markdown` when that command is installed. Install Firecrawl Local separately and set `HEADSTART_FIRECRAWL` if it is not on `PATH`. Returned text is labeled as untrusted document data before it reaches the agent.
- Intent-1 is disabled unless `INTENT1_API_KEY` is set. It is a bring-your-own-key integration. The half-typed prompt is sent to MagicX when enabled. The included [`intent1-template.json`](intent1-template.json) matches the documented setup. Live Intent-1 is untested here.

## Benchmark evidence

Gate 2 used 20 public tasks across Firecrawl, Express, and p-map, with 10 edit tasks. Each task ran once with normal Claude Code and once with a real `UserPromptSubmit` hook. The benchmark used Haiku. The result is mixed. Small repositories gain little.

| Run | Faster tasks | Median normal | Median early | File lookups normal → early | Correct normal → early | Cost normal → early |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Word matching | 11 / 20 | 7.7 s | 6.2 s | 66 → 42, 36% fewer | 14 → 17 | $0.0388 → $0.0292, 25% cheaper |
| Word matching + Jev | 11 / 20 | 6.8 s | 6.7 s | 61 → 36, 41% fewer | 15 → 17 | $0.0321 → $0.0362, 13% higher |

The exact public task data and runner are in [`evidence/`](evidence/). Jev's table includes 40 Jev calls. The Jev key used for that run is not in this repository.

An earlier hand-normalized transcript and cast of the wrapper are in [`evidence/terminal-demo.txt`](evidence/terminal-demo.txt) and [`evidence/terminal-demo.cast`](evidence/terminal-demo.cast).

The first gate measured Claude Code 2.1.336 with four Firecrawl questions and two runs per arm. Matching excerpts through the real hook were 5.3 s versus 7.6 s median, 30.3% faster, with 9 versus 24 tool calls and all eight answers correct. Claude Code documents that `additionalContext` values over 10,000 characters are written to a session file with a short inline preview. See the [hooks reference](https://code.claude.com/docs/en/hooks#add-context-for-claude).

## Optional setup

```bash
cp .env.example .env
```

Load only the variables you choose in the shell that starts Headstart. Never commit `.env`.

Codex support is intentionally left as a plain fallback in this release. The installed Codex CLI did not provide a verified prompt-hook hand-off that could be tested while logged in.

## Development

```bash
npm test
npm run check
```

The tests cover prompt capture, history, backspace, multiline paste, ranking, secret filtering, the bounded Claude hook, a fake Firecrawl command, and a fake Intent-1 response. The app-driver skill in [`.agents/skills/drive-headstart/SKILL.md`](.agents/skills/drive-headstart/SKILL.md) describes the real-terminal check.

## License

MIT. See [`LICENSE`](LICENSE).
