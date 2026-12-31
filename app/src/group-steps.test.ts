import { describe, expect, it } from "vitest";
import { nextStep } from "./group-steps";

/**
 * The steps of the group dialog — plan batch 8.7, test condition C27. Every
 * transition of the table in decision 5 of docs/plan/p8-07-lesson-times.md,
 * each by itself.
 */
describe("8.7 C27 the steps of the group dialog — state transition testing", () => {
  it.each([
    ["open", "summary", "edit", "editor"],
    ["open", "summary", "schedule", "calendar"],
    ["open", "editor", "done", "summary"],
    ["open", "editor", "cancel", "summary"],
    ["open", "editor", "schedule", "calendar"],
    ["open", "calendar", "done", "summary"],
    ["open", "calendar", "cancel", "summary"],
    ["add", "details", "done", "calendar"],
    ["add", "calendar", "done", "editor"],
    ["add", "editor", "done", "closed"],
    ["add", "details", "cancel", "closed"],
    ["add", "calendar", "cancel", "closed"],
    ["add", "editor", "cancel", "closed"],
    ["setup", "editor", "done", "next group"],
    ["setup", "editor", "skip", "next group"],
  ] as const)("%s: %s, %s → %s", (use, step, action, next) => {
    expect(nextStep(use, step, action)).toBe(next);
  });
});
