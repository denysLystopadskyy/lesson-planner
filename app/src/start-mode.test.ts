import { describe, expect, it } from "vitest";
import { startMode, type StartInput, type StartMode } from "./start-mode";

/**
 * C8. The start decision — plan batch 6.3.
 *
 * The decision table has five rules. Each rule is given as a name, and every
 * cell is written out by hand below (all 16 combinations of the four inputs),
 * so the table is checked cell by cell and not by a second copy of the rule.
 *
 * | Rule | Auth available | Pending | Signed in | Local empty | Mode     |
 * | ---- | -------------- | ------- | --------- | ----------- | -------- |
 * | R1   | no             | any     | any       | any         | local    |
 * | R2   | yes            | yes     | any       | any         | loading  |
 * | R3   | yes            | no      | yes       | any         | remote   |
 * | R4   | yes            | no      | no        | no          | local    |
 * | R5   | yes            | no      | no        | yes         | sign-in  |
 */

type Cell = [
  rule: string,
  authAvailable: boolean,
  isPending: boolean,
  signedIn: boolean,
  localIsEmpty: boolean,
  expected: StartMode,
];

const cells: Cell[] = [
  // R1: no auth URL (a local development build). Nothing else matters.
  // DEF-042: `authAvailable` is also false when the sign-in server could not
  // answer (`useSession` in `auth-client.ts`). So the rows with `localIsEmpty`
  // open an empty planner for a teacher whose planner is in her account. These
  // rows assert what `startMode` does today. Batch 7.5 gives it a third result
  // and changes them. The desired behaviour is pinned in
  // `e2e/features/sign-in-screen.spec.ts`.
  ["R1", false, false, false, false, "local"],
  ["R1", false, false, false, true, "local"],
  ["R1", false, false, true, false, "local"],
  ["R1", false, false, true, true, "local"],
  ["R1", false, true, false, false, "local"],
  ["R1", false, true, false, true, "local"],
  ["R1", false, true, true, false, "local"],
  ["R1", false, true, true, true, "local"],
  // R2: the session is still being read — including with local data.
  ["R2", true, true, false, false, "loading"],
  ["R2", true, true, false, true, "loading"],
  ["R2", true, true, true, false, "loading"],
  ["R2", true, true, true, true, "loading"],
  // R3: signed in. The gate then decides what to load.
  ["R3", true, false, true, false, "remote"],
  ["R3", true, false, true, true, "remote"],
  // R4: signed out, and this browser holds planner data.
  ["R4", true, false, false, false, "local"],
  // R5: signed out, and nothing here.
  ["R5", true, false, false, true, "sign-in"],
];

describe("startMode — decision table testing", () => {
  it.each(cells)(
    "%s: auth %s, pending %s, signed in %s, local empty %s → %s",
    (_rule, authAvailable, isPending, signedIn, localIsEmpty, expected) => {
      const input: StartInput = {
        authAvailable,
        isPending,
        signedIn,
        localIsEmpty,
      };
      expect(startMode(input)).toBe(expected);
    },
  );

  it("writes out all 16 combinations of the four inputs, once each", () => {
    const keys = new Set(cells.map((cell) => cell.slice(1, 5).join()));
    expect(keys.size).toBe(16);
  });
});
