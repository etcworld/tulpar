---
description: List every sefer as a tree, with lease holder, pending-decision, and running-run counts.
---

Run `tulpar sefer list` with the Bash tool (`"${CLAUDE_PLUGIN_ROOT}/bin/tulpar"` if `tulpar`
isn't on `PATH`); add `--all` if the user asks to also see closed/cancelled ones. Each line
also shows who currently holds the sefer's lease (a short session id and how long since it
was last renewed), or `—` if nobody does. The decision column reads `dec N` (N questions put to the owner) or
`dec N+Mh` (M more are held, asked for the owner but not yet triaged). Closed sefers show without
`--all` while either number is above zero. Show the output to the user as-is — this command
never writes anything.
