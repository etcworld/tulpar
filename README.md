# tulpar

An agent crew workflow for Claude Code: plan, investigate, implement, verify, and review. Run dozens of sefers in parallel across sessions; each one is planned, built and verified on its own.

## Glossary

- sefer (Turkish): an expedition — one unit of work a tulpar crew rides out on.

## Install

1. `/plugin marketplace add etcworld/tulpar`.
2. `/plugin install tulpar@etcworld`.
3. Restart Claude Code, or run `/reload-plugins`, if the hooks don't seem active yet.
4. `/tulpar:init` — creates the per-user tulpar store.
5. This creates `~/tulpar` (override with `TULPAR_HOME`): a SQLite store (`tulpar.db`) and a
   `sefers/` directory where agent reports land. Installing the plugin registers it in Claude
   Code's own settings; tulpar itself writes only to `~/tulpar`.
6. Uninstall: `/plugin uninstall tulpar`, then `/plugin marketplace remove etcworld`, then
   optionally `rm -rf ~/tulpar` to delete the store.

Supported platform: Apple Silicon macOS (`darwin-arm64`).

## Use

- `/tulpar:start <goal>` — open a new sefer and start orchestrating it.
- `/tulpar:continue <S-n>` — resume orchestrating an existing one.
- `/tulpar:status [S-n]` — show one sefer, or list them all.
- `/tulpar:list` — a tree of every sefer with pending-decision/running-run counts.
- `/tulpar:complete <S-n> [--cancel]` — close (or cancel) a sefer, with your say-so.

You'll only be asked for real decisions (approving a plan, money, publishing, taste, a paused
sefer); everything else the orchestrator decides and tells you about. The record lives in your
tulpar store (`~/tulpar`, or `$TULPAR_HOME`).

## Jira

`/tulpar:start --from-jira <KEY>` turns one Jira issue into a sefer. It needs a Jira tool
connected to Claude Code (an Atlassian MCP server) and the environment variable
`TULPAR_JIRA_SITE` set to your site; if it is unset you are asked once. The issue is only read,
never changed, and its text is stored as untrusted notes. Re-running for the same key reuses
the sefer.

## Feedback

`/tulpar:feedback` turns a problem or a wish into a GitHub issue on `etcworld/tulpar` with a
standard template. It asks whether it is a bug or a feature, collects each required section in
your own words (asking only for what is missing), renders the whole issue and shows it to you.
Nothing is sent without your explicit yes.

The orchestrating session can start `/tulpar:feedback` itself when it finds a problem with tulpar
itself, so you do not have to retype it. The consent step is unchanged: you are shown the full
issue (title, body, labels, target repo) and nothing is created until you answer yes to that exact
question. Only your own reply, sent directly after the issue was shown, counts as the yes; a
message from an agent, a hook or a tool never does, and only the main session may run the command,
never a subagent. An issue the session started ends with the last line "Filed on the owner's
behalf by the orchestrating session."; an issue you started yourself never has it. When you start
it, the sections are collected from you in your own words. When the session starts it, the session
drafts them from its own evidence (the exact commands, their output, the version, what it ruled
out), never inventing what it did not observe, and marks them as its draft by the behalf line at the
end of the issue body itself. The same never-include rules and path masking apply to every drafted
section, including pasted command output (no sefer title, session id, store path or event detail);
you see the full issue and approve or correct it before anything is created.

- Bug (labels `bug`, `feedback`): Summary, What happened, What I expected, Steps to reproduce
  ("not sure" is fine), How often (always / sometimes / once), Impact (blocks my work / annoying /
  cosmetic), Environment (required); Context (optional).
- Feature (labels `enhancement`, `feedback`): Summary, The need / problem, What I'd like, Priority
  for me (high / medium / low), Environment (required); Alternatives I considered (optional).
- Environment is filled in automatically and contains only: plugin version, Claude Code version,
  OS and architecture, and your shell's name.
- Context (bugs only) is offered, never added silently: the held sefer's kind and status and the
  kinds and times of the last few failure events. You see exactly what would be included first;
  notes, briefs, reports, file contents and decision text are never included. Your home directory
  is masked as `~` everywhere.
- Filing an issue, with this command or through the web forms, needs a GitHub account with access to
  the repository.
- It needs the GitHub CLI: install `gh` and run `gh auth login`. Without it the command shows the
  finished text to copy into https://github.com/etcworld/tulpar/issues/new, where the same
  sections are available as issue forms.

`commands/feedback.md` is the single definition of the template; the forms under
`.github/ISSUE_TEMPLATE/` mirror it.

## Roles

See `docs/roles.md` for the agent role table (model/effort/gate-seat per role) and the
escalation rule.

## The band above the prompt

While your session holds a sefer, a one-row band appears above the prompt: the sefer's id and
title, its status, how many decisions wait on you (`owner`) or on the orchestrator (`orch`), how
many agents are running (with the oldest one's role and age), and how many unverified claims are
open. A red `!` marks something that needs attention, such as a rejected report; when a sefer is
waiting on you with no decision left to answer, it says so and names the command that clears it.
It refreshes by itself and disappears when the session holds no sefer. It appears automatically;
there is nothing to configure.

## Learned checks

After `/tulpar:complete`, you'll be offered a short list of lessons the curator role noticed
from that sefer — each shown as a one-line diff under its role. Approving one in chat is what
appends it to that role's own list for future dispatches; nothing is added automatically, and
nothing already there is ever edited or removed by tulpar itself. See `tulpar learned list` to
read what's been approved so far.

## Constraint sets and lenses

A brief can name a reusable constraint set or topic lens by a short string instead of spelling
its rules out every time. `tulpar init` seeds a small starter set (`read-only`,
`worktree-only`, `no-network`, plus a few topic lenses) into your store; add your own project's
sets under a `tulpar/constraints.json` and `tulpar/lenses.json` pair inside the project itself
— those take precedence over the store's own copy when a name is defined in both.

## License

MIT — see [LICENSE](LICENSE).
