import { describe, expect, it } from "vitest";
import { startMode, type StartInput, type StartMode } from "./start-mode";

/**
 * C1 of batch 7.5. The start decision, with three results and a wait.
 *
 * Batch 6.3 had five rules, and two of them (R1 and R4) opened an editable
 * planner with no session: when sign-in could not be reached (DEF-042), and
 * when a signed-out browser held planner data. Batch 7.5 removes both. The
 * browser's own contents are no longer an input.
 *
 * Every cell is written out by hand (all 8 combinations of the three inputs),
 * so the table is checked cell by cell and not by a second copy of the rule.
 *
 * | Rule | Pending | Signed in | Unavailable | Mode                 |
 * | ---- | ------- | --------- | ----------- | -------------------- |
 * | A1   | yes     | –         | –           | loading              |
 * | A2   | no      | yes       | –           | planner              |
 * | A3   | no      | no        | yes         | cannot reach sign-in |
 * | A4   | no      | no        | no          | sign-in screen       |
 *
 * "Unavailable" is no sign-in URL, or a session request that failed with
 * anything but a 401 (`useSession` in `auth-client.ts`).
 */

type Cell = [
  rule: string,
  isPending: boolean,
  signedIn: boolean,
  unavailable: boolean,
  expected: StartMode,
];

const cells: Cell[] = [
  // A1: the session request is on its way. The library sets `isPending` only
  // when it holds no session, and clears the error when a request starts, so
  // three of these four cells cannot happen. They still get a defined result.
  ["A1", true, false, false, "loading"],
  ["A1", true, false, true, "loading"],
  ["A1", true, true, false, "loading"],
  ["A1", true, true, true, "loading"],
  // A2: a session is held. A failed later check does not take it away
  // (ruling 3 on the batch page); the gate then reads her account.
  ["A2", false, true, false, "planner"],
  ["A2", false, true, true, "planner"],
  // A3: no session, and sign-in cannot be reached. DEF-042: this was an
  // empty planner she could edit.
  ["A3", false, false, true, "cannot-reach-sign-in"],
  // A4: no session, and sign-in can be reached.
  ["A4", false, false, false, "sign-in"],
];

describe("startMode — decision table testing", () => {
  it.each(cells)(
    "%s: pending %s, signed in %s, unavailable %s → %s",
    (_rule, isPending, signedIn, unavailable, expected) => {
      const input: StartInput = { isPending, signedIn, unavailable };
      expect(startMode(input)).toBe(expected);
    },
  );

  it("writes out all 8 combinations of the three inputs, once each", () => {
    const keys = new Set(cells.map((cell) => cell.slice(1, 4).join()));
    expect(keys.size).toBe(8);
  });
});
