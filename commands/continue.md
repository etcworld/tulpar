---
description: Resume orchestrating an existing sefer in this session.
argument-hint: <S-n>
---

The sefer is: $ARGUMENTS

If no sefer id was given above, run `tulpar sefer list` with the Bash tool
(`"${CLAUDE_PLUGIN_ROOT}/bin/tulpar"` if `tulpar` isn't on `PATH`) and ask the user which one.

Run `tulpar sefer show <id>`. If it is `done`/`cancelled`, ask the user before reopening it
(`tulpar sefer reopen <id> --note-file <path>`, verbatim reason file first).

Otherwise run `tulpar sefer lease <id>` first. If it says `live` and names a different session,
ask the user once "this sefer is already being worked on by another session — take over
anyway?"; on yes (or for any other lease state) run `tulpar sefer take <id>` — it always
succeeds, releases any other sefer this session held, and warns rather than blocking if someone
else held it. Then run `tulpar sefer status <id>` (the exact state block a fresh session gets
at startup) and `tulpar sefer render <id>` and print its folder's `summary.md` for the full
picture. A sefer is `waiting_owner` only while a blocking owner decision is pending (answering the
last one returns it by itself), and a `blocked run` line in the state block is yours to act on, not
the user's; plans are reviewed and approved by you, not asked of the user. Read
`${CLAUDE_PLUGIN_ROOT}/docs/orchestrator.md` and follow it, starting with its post-ingest step:
run `tulpar sefer triage <id>`, empty the orchestrator's queue of held questions and settle the
claims an answer made moot, before any new dispatch.
