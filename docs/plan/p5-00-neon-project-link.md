# Batch 5.0 — The Neon project, linked

Phase 5 · [Plan home](README.md) · Prev: [4.3a](p4-03a-moved-banner.md) · Next: [5.1](p5-01-neon-database-plumbing.md)

**Merged** on 2026-09-17 in #63 (`1204469`). Shortened on 2026-12-09; the full
page is `39106ad:docs/plan/p5-00-neon-project-link.md`.

## Goal

The repository knows its Neon project, the maintainer's machine has the
connection strings, and the Neon CLI (command-line interface) is set up. No
schema, no database client, no change to the app or the API.

## What landed

- The Neon CLI 4.21.0, signed in by browser OAuth. The seven Neon agent skills
  for `claude-code`, under `.claude/skills/`, which git ignores.
- The Neon MCP (Model Context Protocol) server at **user level** in
  `~/.claude.json`, not in a project `.mcp.json`, and with `--oauth`, so no
  long-lived Neon API key sits in a config file.
- `neon link --project-id square-lab-10400131 --branch production` with
  `--no-env-pull`; `.neon` and `skills-lock.json` are ignored.
- `neon.ts` holds an empty policy, `defineConfig({})`; `neon config plan`
  reported no changes. `@neon/config` and `@neon/env` are devDependencies.
  `neon.ts` joined the root `tsconfig.json`.
- 339 unit tests; 188 end-to-end tests, with and without `.env.local`.
  No Neon host or `DATABASE_URL` in `app/dist`.

## Decisions

- MCP servers stay at user scope, "global, not project":
  [agentic-setup.md](../../.claude/context/agentic-setup.md).
- The second recorded exception to the merge order (after rows 42 and 43).

## Defects and lessons

None.

## TDD log

**Not recorded** (the batch is older than the TDD rule of batch T.3).

## Open after the merge

- **Owner:** approve the Neon MCP sign-in the first time an agent uses it.
  agentic-setup.md lists the Neon MCP and skills setup as open (hub Open
  items).
