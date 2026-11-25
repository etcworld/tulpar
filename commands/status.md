---
description: Show one sefer's current state (or all sefers if no id is given).
argument-hint: <S-n>
---

The sefer is: $ARGUMENTS

Run `tulpar sefer status <id>` with the Bash tool (`"${CLAUDE_PLUGIN_ROOT}/bin/tulpar"` if
`tulpar` isn't on `PATH`) — the same state block a fresh/resumed session gets injected
automatically; this is the first thing to run after compaction or resume. Pass `<id>` if one
was given above; otherwise omit it (it resolves from this session's own held sefer, or prints
nothing if there isn't one — in that case fall back to `tulpar sefer list`). Also run
`tulpar sefer show <id>` and `tulpar sefer render <id>` and tell the user where its
`summary.md`/`notes.md` landed. Report the output to the user plainly; this command never
writes anything else.
