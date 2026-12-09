# Batch T.2 — Project settings and the SessionStart hook

Phase T · [Plan home](README.md) · Prev: [T.1](pt-01-test-strategy.md) · Next: [T.3](pt-03-tdd-evidence-check.md)

**Merged** on 2026-10-17 in #85 (`33f66c1`). Shortened on 2026-12-09; the
full page is `39106ad:docs/plan/pt-02-project-settings-hook.md`.

## Goal

A session that opens this repository gets the ISTQB, superpowers and vercel
plugins from a tracked project setting, and a SessionStart hook puts the
testing rule into its context.

## What landed

- `.gitignore`: `!.claude/settings.json` and `!.claude/hooks/`.
  `settings.local.json` and the worktrees under `.claude/` stay ignored.
- `.claude/settings.json`: `enabledPlugins` for six plugins (four ISTQB
  plugins from the `aqa-instructions` marketplace, and `superpowers` and
  `vercel` from `claude-plugins-official`), and one `SessionStart` hook.
- `.claude/hooks/session-start.md`: the reminder text. It repeats CLAUDE.md
  rule 1, the fallback, the red commit rule and the template, and says that
  CLAUDE.md is the full rule.
- No `extraKnownMarketplaces` entry: the `aqa-instructions` source is private.
- Test conditions: C1 the hook prints and exits 0, C2 `settings.json` is
  valid, C3 only the intended files leave `.gitignore`, C4 a new session gets
  the reminder.
- **Acceptance test (2026-10-17):** a new `claude -p` process with no tools
  quoted the reminder word for word and named the three skills. It found that
  the first reminder lacked a trigger and the fallback; both were added.

## Decisions

- The rule reaches a session in three ways, and the reminder changes in the
  same pull request as CLAUDE.md rule 1
  ([agentic-setup.md](../../.claude/context/agentic-setup.md), owner,
  2026-10-17).
- The private marketplace name in the public repository is accepted by the
  owner; no source URL is written.

## Defects and lessons

None.

## TDD log

**Exception: configuration only.** The checks are the test conditions above.
