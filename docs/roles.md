# tulpar agent roles

Each file in `agents/` is one dispatchable Claude Code plugin agent, `tulpar:<role>`,
with frontmatter (`name`, `description`, `model`, `effort`, `tools`) and a system prompt that
reads a `Brief: <absolute path>` (`tulpar-brief/1`) and writes back one `tulpar-report/1` to
the brief's `deliverable.report`. Roles are work shapes, not topics — topic knowledge is a
lens added to a brief, never a separate role.

## Roles

| role | model | effort | gate seat | shape |
|---|---|---|---|---|
| `scout` | claude-haiku-5-5 | low | no | mechanical retrieval/measurement; stops on any judgement call |
| `brief-check` | claude-sonnet-5-5 | medium | no | checks a brief's premises against reality before an expensive run |
| `plan` | claude-opus-5-5 | high | no | turns a sefer goal into plan items, emitted inside its own report (`report.plan`, the only role allowed to set it); never implements |
| `investigate` | claude-opus-5-5 | high | no | answers one ambiguous question with evidence; changes nothing |
| `research` | claude-fable-5-2 | high | no | follows an open question, may use the web, recommends with named uncertainty |
| `implement` | claude-sonnet-5-5 | medium | no | makes an already-decided change; the only role that edits the project |
| `verify` | claude-opus-5-5 | high | yes | adversarially re-checks one run against its own brief |
| `audit` | claude-fable-5-2 | high | yes | verify's method, held to the higher bar risk-bearing/shared/production work needs |
| `arbiter` | claude-fable-5-2 | high | yes | rules which of two disagreeing runs is right |
| `review` | claude-opus-5-5 | high | yes | judges any named work product (diff, PR, plan, research, sefer) |
| `claim-check` | claude-opus-5-5 | high | yes | proves or disproves backlog claims one at a time |
| `curator` | claude-sonnet-5-5 | medium | no | after a sefer closes, proposes one-line lessons; never edits role files |

Only the five gate-seat roles (`verify`, `audit`, `arbiter`, `review`, `claim-check`) may put
entries in a report's `gates[]` or use the `approve`/`reject` verdict. Every other role must
leave `gates` empty. A run can never gate its own work.

Only `plan` may put an entry in a report's `plan` field — every other role leaves it absent.
Approving a plan version (`tulpar plan approve`) is the orchestrator's own step after it
reviews the draft — the plan is how tulpar does the work, not an owner question; no agent, `plan`
included, ever runs it. Resuming a manually paused sefer (`tulpar sefer resume`) is an owner command.

A report's owner-audience decision is not shown to the owner: it is held in the orchestrator's
queue, which answers it, researches it or rewrites it in plain words and escalates it. Only an
escalated question that carries a non-empty `blocks` makes the sefer wait (`waiting_owner`) until
it is answered, and the sefer then returns to its earlier status by itself. A report with verdict
`blocked` goes to the orchestrator, not to the owner.

## Escalation rule

Start with the cheapest role that fits the question, and when it no longer does, escalate to a
**different role** — swapping in a pricier model under the same role name does not change what
that role is allowed to decide — only on an observable trigger:

- weak or missing evidence (a finding with no `file:line`, no reproduced command, or an
  INFERRED/UNKNOWN where a VERIFIED answer should have been reachable),
- a conflict between two reports, or a new finding that contradicts an already-gated claim →
  `arbiter`, not a re-run of the same role,
- `scout` stopping because the work needed a judgement call it is forbidden to make →
  `brief-check`, `investigate`, or `review`, whichever fits the question,
- ordinary work turning out to touch shared/production state or something expensive to undo →
  `audit` instead of `verify`, before a gate is recorded, not after.

No role is dispatched "just to be safe" one step up from where the work actually fits — the
cheapest role whose shape matches the question is always the right first dispatch.
