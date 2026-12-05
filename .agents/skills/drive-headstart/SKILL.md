---
name: drive-headstart
description: Start Headstart in a real terminal, submit a prompt through Claude Code, and keep evidence of the read-ahead state and hook handoff.
---

# Drive Headstart

## Start

From a checkout with Node.js 20 or newer:

```bash
npm install
npx headstart claude
```

The wrapper must be started from the repository you want Claude Code to inspect. It uses a temporary settings file and removes it when the child exits. It never edits `~/.claude/settings.json`.

## Check

Before typing, confirm the process is the child Claude Code session by running `claude --version` in a separate terminal. The wrapper should show a small `headstart ready:` status line as the prompt changes.

## Drive

1. Type a prompt that names a real symbol or behavior, such as `explain the retry path in src/client.ts`.
2. Pause for at least 250 ms and confirm the status line names one or more matching files.
3. Press Enter and let Claude answer.
4. If a URL is in the prompt and `firecrawl-local` is installed, confirm the status line includes its hostname.
5. Use backspace, Up, Down, a multiline paste, and Ctrl-W in separate prompts. The wrapper forwards every byte to Claude Code while using the same input stream to update read-ahead.

## Evidence

Save a terminal transcript and the state file path printed by a debug run. The hook output must be JSON with `hookEventName: "UserPromptSubmit"` and `additionalContext` at most 9,000 characters. The response should show Claude using the supplied excerpts or skipping tools when they are enough.

## Clean up

Exit Claude Code with its normal quit command or Ctrl-C. The wrapper restores raw mode and deletes its temporary state and settings directory. Confirm no `headstart-*` process remains.
