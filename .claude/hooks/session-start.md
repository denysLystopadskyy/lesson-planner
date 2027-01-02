Lesson Planner — how we test and build (printed by the project's SessionStart hook):

- Read CLAUDE.md, "How we test and build", before any work. It is the full rule; this is a reminder.
- At the start of a batch, and before you plan, write or review a test, load istqb-foundation:istqb-foundation-level and istqb-test-design:istqb-advanced-level-test-analyst.
- Before you change a file in app/, api/, db/, scripts/ or e2e/, load superpowers:test-driven-development.
- Before you add or change a UI element, follow .claude/context/ui-design.md: research, a demo in Claude design, the owner's approval.
- Before you design or audit a screen, load the project skill applying-ui-rules (.claude/skills/). It checks the numbered rules UI-1 and up of ui-design.md.
- If a skill is not available, tell the owner and follow .claude/context/testing.md Part 1.
- Code batches: commit `Red:` (failing tests) before `Green:`, and record both in the batch page's TDD log — or name an exception from .claude/context/testing.md §1.5.
- Start every new batch page from docs/plan/batch-template.md.
