# Headstart: plan

**Your coding agent starts before you press Enter.**

While you type, Headstart works out which files and docs the agent will need, and reads
them. When you press Enter, the agent already has them and can answer at once.

For anyone who uses Claude Code or Codex. This replaces Groundline and Intray.

## How it works

1. `headstart claude` runs normal Claude Code and watches what you type.
2. On each short pause, word matching and Jev pick the files you will need.
3. If you mention a library, URL or PDF, `firecrawl-local` reads that page.
4. On Enter, a `UserPromptSubmit` hook hands the agent what was read.
5. A status line shows it live: `ready: delivery.ts, schema.ts, Stripe webhooks docs`.

It only reads. It never edits, runs commands, or sends a prompt for you. If it guesses
wrong or fails, the agent works as it does today.

## Tested on 2026-12-05 (see `prototype/`, run against the public Firecrawl repo)

| 4 questions, 2 runs each, Sonnet | Normal | Files read ahead |
| --- | --- | --- |
| Median time to the full answer | 9.0 s | 6.0 s |
| Total file lookups by the agent | 24 | 0 |
| Total cost | $0.26 | $0.26 |

- That test used the full question, word matching only, and the top 3 whole files.
- Jev scored all 401 files in 0.27 s (median) for $0.0008.
- With half the question typed, the right file was in the top 2 of word matching for 3 of
  4 questions. Jev ranked the 4th one first; word matching had it at 236. Use both.
- `firecrawl-local` read a docs page in 0.3 s.
- Small sample, easy questions, one repo. Not tested: typing capture, the hook, edits.

## Gate log

- Gate 1 passed on 2026-12-05 with Claude Code 2.1.336. The installed hook reference says `additionalContext` values above 10,000 characters are written to a session file and only a preview is passed inline. A real `UserPromptSubmit` hook sent matching excerpts from the top two files for the four Firecrawl tasks, twice per arm. Normal median was 7.6 s and early median was 5.3 s, 30.3% faster. Early used 9 tool calls versus 24, cost $0.109 versus $0.120, and all eight answers were correct. See [Claude Code hooks reference](https://code.claude.com/docs/en/hooks#add-context-for-claude).
- Gate 2 failed on 2026-12-05. The run covered 20 tasks across Firecrawl, Express, and p-map, including 10 edit tasks, using the real `UserPromptSubmit` hook and Haiku. Early was faster on 11/20 tasks, below the required 14. Early had 17 correct answers versus 14 for normal and cost $0.0292 versus $0.0388. The gate result is retained and documented as a limitation.
- The requested post-gate build continued after that result. A Jev comparison used the same 20 tasks and 40 Jev-ranked Claude runs. Early was faster on 11/20 tasks, with median 6.7 s versus 6.8 s, 17 correct answers versus 15, 36 versus 61 file lookups, and cost $0.0362 versus $0.0321. The Jev run cost 13% more and is reported as an observed trade-off.

## Build order. Stop if a gate fails.

1. **Hook size gate.** Claude Code is believed to cap hook text near 10,000 characters. The
   test sent up to 72,000. Send only the matching parts of each file and rerun `ab.mjs`.
   Gate: still 25% faster, with no wrong answers.
2. **Real work gate.** 20 tasks in 3 public repos, half of them edits. The recorded run was
   faster on 11 of 20 tasks. The requested build continues with that limitation documented.
3. **Typing.** The wrapper must handle paste, backspace, history and multi-line prompts.
   Gate: the text it captured equals the submitted prompt in 50 recorded sessions.
4. **Firecrawl.** Add docs, URLs and PDFs. Mark page text as data, not instructions.
5. **Codex**, after checking that its prompt hook can add text.
6. **Intent-1.** Add it as described below. Gate: everything else works with no key set.
7. **Ship.** Public MIT repo on GitHub (mirrored on git.cafe), CI, and a side-by-side race video in the README.

## Intent-1 (optional, the user's own key)

Jev guesses what to read. Intent-1 helps finish the sentence. You type "fix the retry in",
Intent-1 says a file is missing, and Headstart offers files from your repo. Tab picks one,
and Headstart reads it at once.

- **Setup, once per user:** sign up at magicx.ai/intent-1, import `intent1-template.json` in
  the Edit Logic page and save, then create a public key at ai-autocomplete.com/account/keys.
  A key only works with a product set up this way.
- **Template fields:** action (fix, add, explain, test, review), file, symbol, docs link. File
  and symbol have empty `values`, so Headstart fills in the choices on the user's machine.
- **Call:** `POST https://api.ai-autocomplete.com/api/suggest`, 150 ms after typing stops.
  Drop late replies. On any error or limit, hide suggestions and carry on.
- **Check first, with a real key:** local choices are documented for the SDK, not for the plain
  HTTP API. If HTTP cannot do it, use Intent-1 only to spot the missing field.
- **Cost to the user:** 35,000 free predictions, then $0.0009 each. Show the count.
- **Privacy:** the half-typed prompt goes to MagicX. Say so when a key is set.
- **Terms:** "personal or internal business use only". They do not mention third-party clients.
  Put that in the README.

## Decisions

- **Jev is optional.** Without `TYPESAFE_API_KEY`, word matching runs alone, for free.
- **Privacy.** Jev gets the half-typed prompt, file names and function names, not file
  contents. Skip ignored files and secrets. `--local` turns Jev off.
- **Intent-1 is bring your own key.** Off unless `INTENT1_API_KEY` (a `pk_v1_...` key) is set.
  Never ship a key. Call the HTTP API directly, and do not bundle MagicX code.
- **Old code.** Commit Groundline on its own branch, then branch `feat/headstart` from `main`.
