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

You'll only be asked for real decisions (money, publishing, taste, growing the scope of what you
agreed), asked one at a time in plain words, with the background, what each option means, a
recommendation and what happens if nobody answers; a question an agent addresses to you goes to
the orchestrator first, which answers it or rewrites it for you. Everything else the orchestrator decides and tells you about — including the plan, which
is how the work gets done, not something you approve. The record lives in your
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
- Before anything is created, `tulpar feedback scan` checks the title and body files, and `gh`
  runs only if it exits 0 (both are one command line). On a match it refuses and prints only the
  category and line of each hit (exit 1), never the value; you then fix the text and approve
  again. It is a safety net, not a guarantee: you still read the whole issue first. Text is
  normalised before matching (case, spacing, punctuation, line breaks, full-width and look-alike
  letters, accents and combining marks, so a note in Turkish matches in capitals, without its
  diacritics and in decomposed form), then it looks for:
  - a home directory or user path in any spelling (macOS, Linux, Windows and WSL forms, an
    export home or a mounted volume, `~name/`, URL-encoded, or dash-encoded as in Claude Code's
    project folder names, also when nested in another path); a placeholder user name such as
    `you` or `...`, and a web API path that follows an HTTP method (`GET`, `POST`...), are fine;
  - an e-mail address (not a version pin such as `pkg@1.2.3`), a UUID, or the first 7 characters
    of a session id the store knows;
  - the store path (also with `~` or `$HOME` for the home directory, whatever its length, and its
    last directory name, unless that is a generic word) and a `sefers/S-<n>/` path;
  - the title or slug of a sefer in the store: it needs at least two significant words, and any
    run of them holding at least half of the words matches (a one-word title never does);
    likewise the name of a run or branch (all its words, two or more, 4 letters together at
    least: `rho-fix` and `fix/tau` match; a branch is also matched without its `feature/` or
    `fix/` prefix, a run without its step word such as `-impl`, either without a ticket key,
    and a ticket key such as `PAY-1234` alone; a name made only of generic words or of tulpar's
    own, such as `web-api` or `feedback-scan`, is skipped), a Jira key of any length (`QA-7`) or
    `owner/repo` that `sefer import` recorded, and the project path of a run: in full, with `~`
    or `$HOME` for the home directory, and its last directory name alone when that has 4 or more
    characters and is not a generic word such as `src`, `app`, `docs` or `work` (a name of two
    or more words such as `zeta-api` matches from 4 letters together; a generic last directory
    is matched together with the directory above it, so `democorp/api` matches, with or without
    the home part). A project directory name is reported as `project-name`;
  - text copied from the store: owner notes, decisions, claims with their resolutions and
    amendments, goals, missions, event details, plan items, subtasks and gate evidence, and the
    text inside the report and brief files below `sefers/*/reports` and `sefers/*/briefs`, and the same two folders of archived
    sefers under `archive/` (newest first across both, at most 4000 files, 1 MiB per file and 24 MiB in all; the rest is not read): any run
    of 8 consecutive words matches, even with one word added or dropped, and from 9 words on even
    with one word changed; a pasted JSON string counts its `\n` escapes as spaces; a stored text
    of 3 to 7 words (20 characters or more) only when quoted whole. The template's own fixed
    wording does not count as a quote: the line `Filed on the owner's behalf by the orchestrating session.`,
    the section headings and the four Environment labels. Nor do the Environment lines exactly
    as the command writes them (an Environment section with any other text in it is read in
    full), the fixed answers of the enumerated fields (always, sometimes, once, blocks my work,
    annoying, cosmetic, high, medium, low, none, not sure) and the lines of the example body
    in the command file. A match never runs across a `### ` heading: each section is read on
    its own. Everything else is, tulpar's own messages included (paraphrase them);
  - your Jira site (`TULPAR_JIRA_SITE`), `atlassian.net`, `atlassian.com` and `jira.com` hosts;
  - any URL or host other than `github.com/etcworld/tulpar`, `github.com/anthropics/claude-code`,
    `docs.anthropic.com`, `docs.claude.com`, `code.claude.com`, `claude.ai`, `sqlite.org` and
    `cli.github.com`: also `user@host:path` clone and copy addresses (only
    `git@github.com:etcworld/tulpar.git` is fine), a bare host name with a known top-level domain
    (a name ending in `.internal`, `.local` or `.corp` included; code such as `console.info(`,
    `process.env.HOME` or `self.store` is not read as a host), a single name with a common service port such as
    `devbox:8080`, and a network share such as `\\server\share`;
  - a token or key that looks like a secret, including PEM headers, a secret-looking name (key,
    token, secret, password, auth...) followed by `=` or `:` and 16 or more hex or base64
    characters (or 12 or more that mix three of upper case, lower case, digits and punctuation),
    the same values after a flag such as `--token` or `-p` or after `the token is`, and any
    32-character string that looks random;
  - this machine's account name and host name as whole words (names under 3 characters and
    generic ones such as `root` are ignored; the account name inside `etcworld/tulpar` is fine);
  - a reserved internal name.

  The scan never changes what the store holds and sends nothing anywhere. It can still miss a
  spelling or a paraphrase it does not know, such as a one-word client name, a short quote of a
  note, or a two-label host name under a country code or a file-like ending such as `democorp.in` or
  `democorp.app`. If it cannot run (exit
  2, an older binary without the command, or a platform without a binary) nothing is created.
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

## The dashboard

A read-only page that shows your sefers opens at http://127.0.0.1:27413. There is no command to
run: it starts by itself with a Claude Code session, refreshes itself, and stops by itself when no
session has used it for a while. It is local (it answers only on your own machine) and it never
changes anything in the store.

The band above the prompt shows the address while the dashboard is running. If another program
already holds the port, tulpar says so in the session-start status and in the band, and never
touches that program. If another program takes the port after the dashboard has started, the
dashboard stops by itself and says the same.

The port can be changed in the dashboard's `config.json` in the store (`~/tulpar/dashboard/config.json`,
or under `$TULPAR_HOME`): `{"port": 27500}`. A running dashboard notices the change within a
second and stops; the next Claude session you start brings it back on the new port.

To turn auto-start off, set `{"autostart": false}` in the same file. With auto-start off the
dashboard does not run at all, and there is no command that starts it. To get it back, remove
the setting (or set it to `true`) and start a new Claude session.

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
