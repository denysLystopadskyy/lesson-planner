# Batch DEF-040 — Specs wait for the save they made

Phase 7 · [Plan home](README.md) · Defect: [DEF-040](def-registry.md) ·
Prev: [7.3](p7-03-vite-and-neon-auth.md) · Next: none ·
Issue: [#140](https://github.com/denysLystopadskyy/lesson-planner/issues/140)

The issue holds the status. This page holds the cause, the test conditions and
the test evidence.

## Goal

The intermittent test is explained and repaired. No spec reads the server after
an edit on the strength of the indicator's text alone.

## Test basis

- **DEF-040** ([def-registry.md](def-registry.md)): "Not now after a
  half-finished move opens her account as it really is" fails now and then.
- The save loop and the indicator: `app/src/StoreProvider.tsx`,
  `app/src/SyncIndicator.tsx`.
- [state-management.md](../../.claude/context/state-management.md), "The status
  turns to `saving` as soon as an edit is pending".

## Cause

**The test was at fault.** Three facts make the failure:

1. An account that holds data opens with "Saved hh:mm" on screen. Here the
   half-finished move had written `data` and `settings`. So the text was on
   screen before the edit.
2. The app turns the indicator to "Saving…" one render after the edit is on
   screen, because `StoreProvider.tsx` dispatches `remote/saving` from an
   effect. React documents that the browser may repaint before it processes a
   state update made in an effect.
3. The test's `toHaveText(/^Saved \d\d:\d\d$/)` could pass in that gap. Then it
   read the server about one second before the save left (the debounce).

The app did **not** say "Saved" for the new edit before the server had it.
Three things show this. The code sends `remote/saved` only after every `PUT`
has answered. The standing test "Saving… shows while the server has not
answered, and Saved only after" checks it. And in 28 runs that held the `PUT`
unanswered, "Saved" did not come back once "Saving…" was shown.

**A smaller app defect is in fact 2: [DEF-043](def-registry.md).** For that one
render, the screen shows an unsent edit beside "Saved". It is rated low. The
gap was 4 to 25 ms in the unchanged app. The app's `beforeunload` guard already
warns inside it, so closing the tab at that moment is not silent.

## Existing solutions

Looked at before the repair, on 2026-12-18:

- [Playwright, network events](https://playwright.dev/docs/network#network-events):
  start `waitForResponse` before the action, and await it after. **Chosen.**
- [Playwright, `expect.poll`](https://playwright.dev/docs/test-assertions#expectpoll):
  retries a check of any value. Other specs here already poll the server's copy.
  Used for the `401` test, which has a list of sent requests to poll.
- [React, `useEffect` caveats](https://react.dev/reference/react/useEffect#caveats)
  and [`useLayoutEffect` caveats](https://react.dev/reference/react/useLayoutEffect#caveats):
  explain the one-render gap. For an app fix in
  [8.5](https://github.com/denysLystopadskyy/lesson-planner/issues/123).
- [React, "You Might Not Need an Effect"](https://react.dev/learn/you-might-not-need-an-effect#updating-state-based-on-props-or-state):
  calculate a value during rendering instead of setting it in an effect. For 8.5.
- Autosave libraries: a web search found some that derive "saved" from "no
  unsent change and nothing in flight" instead of storing it (for example
  `draft-js-autosave-plugin`, read only as a search summary). No source that
  describes this race was found. For 8.5.

## Product risks

| Risk                                     | Likelihood | Impact | Risk level | Effect on testing                                            |
| ---------------------------------------- | ---------- | ------ | ---------- | ------------------------------------------------------------ |
| R4 — an edit is lost and nothing says so | 2–3        | 3      | 6–9 high   | Order of requests measured; seeded faults on repaired tests. |
| New: a repaired wait hides a broken save | low        | medium | medium     | Seeded faults F1 to F3 must fail.                            |

## Entry criteria

- [x] The batch depends on no unmerged batch.
- [x] The test basis above is written down.
- [x] This batch can pass its own exit criteria with only what it ships.

## Test conditions

| ID  | Test condition                                                  | Test level | Test type  | Technique                | Coverage items                               | File                      |
| --- | --------------------------------------------------------------- | ---------- | ---------- | ------------------------ | -------------------------------------------- | ------------------------- |
| C1  | After a half-finished move and **Not now**, the next edit saves | system     | functional | scenario-based           | 1 scenario                                   | `move-local-data.spec.ts` |
| C2  | A refused token gets one fresh token and one retry              | system     | functional | error guessing           | 1 sequence: `PUT`, `get-session`, `PUT`      | `remote-save.spec.ts`     |
| C3  | Once everything is saved, closing the tab does not warn         | system     | functional | state transition testing | 1 state: saved                               | `remote-save.spec.ts`     |
| C4  | An edit on screen is never beside "Saved" (DEF-043, `fixme`)    | system     | functional | state transition testing | every rendered state from the edit to saving | `remote-save.spec.ts`     |

## Tasks

- [x] Reproduce the failure and record the order of the page's events.
- [x] Repair the three waits that relied on the indicator alone.
- [x] Pin the one-render gap (DEF-043) without the move dialog, which
      [7.5](https://github.com/denysLystopadskyy/lesson-planner/issues/104)
      removes.
- [x] Seed faults, measure, and write the records.

## TDD log

**Exception: tests for existing behaviour.** No production code changes. The
tests describe behaviour that exists, so they cannot fail first. Each repaired
test was shown to detect a defect (Fault seeding below).

## Acceptance criteria

- [x] **Given** a move that stopped halfway, **When** she chooses **Not now** and
      adds a group, **Then** the group is saved in her account.

## Exit criteria

- [ ] `format:check`, `lint`, `typecheck`, `typecheck:app`, `typecheck:api`,
      `check:pii`, `test:unit`, `test:e2e` exit 0 in CI.
- [x] Coverage: C1 to C3 pass; C4 is `fixme` for DEF-043.
- [x] The TDD log is complete.
- [x] Every new anomaly has a DEF row or an explanation on this page.
- [ ] Counts: `test:unit` 938, `test:e2e` 311 (306 pass, 5 skipped), locally. One test title is
      new: "From the moment her edit is on screen, the indicator does not say
      Saved".

## Confirmation and regression testing

Only specs and one spec helper change. The full end-to-end suite is the
regression test. The confirmation test for DEF-040 is the repeated run below.

## Fault seeding

Each fault was put into the app alone, then removed.

| Defect put in on purpose                                               | Result                                                             |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------ |
| F1: after **Not now**, the account opens with a stale stamp for `data` | C1 fails: expected status 200, received 409                        |
| F2: `withToken` gives up on the first `401`                            | C2 fails: the list of requests stays `["PUT"]`                     |
| F3: `beforeunload` always warns                                        | C3 fails: a dialog appears                                         |
| None; the `fixme` flag of the DEF-043 pin set to `false`               | C4 fails 20 of 20: `{cards: 2, indicator: "Saved hh:mm"}` recorded |

## Results

Measured on 2026-12-18 on macOS with 10 processors. "Before" is `cafc868`, the
head of `main`.

**Command:** `npx playwright test e2e/features/move-local-data.spec.ts
e2e/features/remote-save.spec.ts -g "Not now after a half-finished move|A 401
gets one fresh token|Once everything is saved, closing the tab" --repeat-each 150`

| Test                 | Before           | After           |
| -------------------- | ---------------- | --------------- |
| C1, the DEF-040 test | 10 of 150 failed | 0 of 150 failed |
| C2, the `401` retry  | 0 of 150 failed  | 0 of 150 failed |
| C3, closing the tab  | 0 of 150 failed  | 0 of 150 failed |

C2 and C3 never failed. They were repaired because they had the same wait and
were safe only by timing.

**What proves the cause.** A temporary probe recorded the page's events. It is
not in the repository.

| Run                                                                                | Result                                                                                          |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| One natural failure in 40 runs of the unchanged app                                | New group beside "Saved" at 5 ms after the submit, "Saving…" at 30 ms, no `PUT` before the read |
| The `data` `PUT` held unanswered, the test's own three steps, 30 runs              | The indicator check passed 2 times with no `PUT` sent                                           |
| React's scheduled render held from the test side, 10 runs                          | 10 failures, each the DEF-040 failure                                                           |
| React's scheduled render held for 1.5 s, then released; 10 runs for each wait      | Old wait: 10 DEF-040 failures. Repaired wait: 10 passes                                         |
| 60 runs in this test's setting, and 60 on a seeded account (`remote-save.spec.ts`) | Escape reached the page before "Saving…" in 23 of 60, and in 0 of 60                            |

The last row says why only this test failed: the same wait had a narrower
margin here. Why the two settings differ in timing was not analysed. Slowing the
processor by 4 and by 20 gave 0 false passes of 30, so load on the processor
alone does not show the defect.

An earlier measurement at `650feac` (batch [8.1](p8-01-week-schedule.md))
gave 3 failures in 20 runs. A first run of 20 at `cafc868` gave none, so the
rate differs from run to run. **Not verified:** the rate on Linux in CI.

## Merge order and dependencies

Depends on nothing. Deployable: yes — specs and records only, so the deployed
app does not change.

The pull request description ends with `Closes #140`.
