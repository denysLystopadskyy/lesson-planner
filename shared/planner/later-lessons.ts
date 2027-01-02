import type { LifePlanner, Refusal } from "./lesson-life.ts";
import type { DateKey, GroupItem, Id, LessonItem, TimeKey } from "./types.ts";

/**
 * This lesson, or this and all later ones (batch 8.12): a new weekday, a new
 * time, and Remove. The rules are "Part 1" of the design of 2027-01-02. The
 * builder's calls are on docs/plan/p8-12-later-lessons.md.
 *
 * **No screen uses them yet.** The screens are batch 8.13 (issue #200).
 *
 * "Later lessons" are worked out and never stored (DM-52). A schedule change
 * gives the same lesson a new day, and a lesson that is called off gives the
 * group a new lesson (DM-51).
 *
 * Everything is a plain function of its arguments: the caller passes the
 * moment, and nothing is changed in place. So **Undo** is the planner of before.
 */

/** Her answer to "who wanted the new day?", for a picked lesson that is late. */
export type LateAnswer =
  /** "I did": called off by her, late. 1 free lesson is owed. */
  | "teacher"
  /** The participants, and the lesson counts as completed on its old day. */
  | "count-as-completed"
  /** The participants, and it is held on the new day. No free lesson. */
  | "move-anyway"
  /** Agreed 24 hours before or earlier: it changes like the others. */
  | "agreed-in-time";

export type NewSchedule = {
  /** The new day of the picked lesson. Its own day means: only a new time. */
  to: DateKey;
  /** The start time of the picked lesson after the change. */
  startTime: TimeKey | null;
  /** `null` when the picked lesson is not late. */
  late: LateAnswer | null;
  /** The id of the lesson that a late move makes. */
  newId: Id;
};

/** One lesson; this and the later ones of its weekday; or of every weekday. */
export type RemoveScope = "lesson" | "weekday" | "group";

/** Why a step is refused. The words for the screen belong to batch 8.13. */
export type LaterRefusal =
  | Refusal
  /** A called-off lesson points to it, or it is a free lesson. */
  | "placed-by-hand"
  | "past-day"
  /** No later lesson is planned, and the weekday is no usual day. */
  | "nothing-later"
  | "no-change"
  | "more-than-6-days"
  | "before-today"
  /** The group already meets on the new weekday. */
  | "already-a-usual-day"
  /** "All later" cannot take a start time away. */
  | "needs-a-time"
  /** The picked lesson is late, or may be late: she must say who. */
  | "late-answer-missing"
  /** It is not late, or only the time changes: nobody is asked. */
  | "late-answer-not-needed"
  /** Remove never takes a late lesson: she cancels it. */
  | "late"
  /** Today or tomorrow with no start time: the app cannot know. */
  | "maybe-late"
  | "nothing-to-remove";

export type Slot = { localDate: DateKey; startTime: TimeKey | null };

export type WhyItStays =
  | "given"
  /** It waits, was moved, was counted as completed, or is no longer owed. */
  | "called-off"
  | "placed-by-hand"
  /** The group has an active lesson on its new day. */
  | "day-taken"
  /** Only the time changes, and this one has a time of its own. */
  | "own-time"
  /** Only the time changes, and this one starts then already. */
  | "has-this-time"
  | "late"
  | "maybe-late";

/** What happens to one lesson, for the list that she sees before the step. */
export type LessonLine = { lessonId: Id; from: Slot } & (
  | { what: "moves"; to: Slot }
  | { what: "gets-new-time"; to: Slot }
  /** The late picked lesson. `newId` is the lesson on the new day. */
  | { what: "is-called-off"; to: Slot; newId: Id }
  | { what: "is-counted-as-completed" }
  | { what: "goes" }
  | { what: "stays"; why: WhyItStays }
);

export type LaterResult =
  | {
      ok: true;
      /** All groups and all lessons after the step: one edit. */
      groups: GroupItem[];
      lessons: LessonItem[];
      lines: LessonLine[];
    }
  | { ok: false; reason: LaterRefusal };

export type LaterLessons =
  { ok: true; lessons: LessonItem[] } | { ok: false; reason: LaterRefusal };

export const laterLessonsOf: (
  planner: LifePlanner,
  pickedId: Id,
  now: Date,
) => LaterLessons = () => {
  throw new Error("not implemented");
};

export const changeSchedule: (
  planner: LifePlanner,
  pickedId: Id,
  change: NewSchedule,
  now: Date,
) => LaterResult = () => {
  throw new Error("not implemented");
};

export const removeLater: (
  planner: LifePlanner,
  pickedId: Id,
  scope: RemoveScope,
  now: Date,
) => LaterResult = () => {
  throw new Error("not implemented");
};
