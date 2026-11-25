---
description: Create the per-user tulpar store (~/tulpar, or $TULPAR_HOME) if it doesn't exist yet.
---

Run `tulpar init` with the Bash tool and show its output to the user verbatim. If `tulpar` is
not found on `PATH`, run `"${CLAUDE_PLUGIN_ROOT}/bin/tulpar" init` instead. It creates the
per-user tulpar store (`$TULPAR_HOME`, default `~/tulpar`) the first time it runs, and is
idempotent — safe to run again later. Do not pass any arguments or flags.
