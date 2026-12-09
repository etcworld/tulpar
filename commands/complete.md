---
description: Close (or cancel) a sefer, with the owner's explicit say-so.
argument-hint: <S-n> [--cancel]
---

The sefer is: $ARGUMENTS

Never close or cancel without an explicit statement from the user in this conversation. Run
`tulpar sefer close <id> --check` with the Bash tool (`"${CLAUDE_PLUGIN_ROOT}/bin/tulpar"` if
`tulpar` isn't on `PATH`) — a dry run that writes nothing — and show the user exactly what it
found, including any question still held for you (answer, withdraw or escalate it first) and each
open claim with the command that closes it. Ask them to confirm completion (or cancellation, with a reason) in this conversation;
record their exact words with `tulpar sefer note <id> --author owner --text-file <path>`, then
run `tulpar sefer close <id>` (add `--cancel --reason-file <path>` for a cancellation). This
moves the sefer's folder into an archive and is final.

Once closed, ask the user whether to dispatch `tulpar:curator` on it for a few learned-check
lessons; if yes, see `${CLAUDE_PLUGIN_ROOT}/docs/orchestrator.md`'s "Learned checks" section
for the full flow (show each proposed lesson as a diff, append only what the user approves in
chat). See the rest of `${CLAUDE_PLUGIN_ROOT}/docs/orchestrator.md` for the full protocol.
