/**
 * The planner's names, used by the app and by the server (batch 8.3).
 *
 * The names and shapes are fixed in the lesson tracking plan, "Names that
 * several batches share", so that batches written at different times fit
 * together. Change them there first.
 *
 * The stored shapes of the old `data` document (`Group`, `MonthOverride`) and
 * the settings live here too, because the conversion in `convert.ts` reads
 * them and `shared/` imports nothing from the app. `app/src/types.ts`
 * re-exports them, so the app keeps one definition.
 */

/** "YYYY-MM" */
export type MonthKey = string;
/** "YYYY-MM-DD" */
export type DateKey = string;

/** One month row of a group in the old document. */
export type MonthOverride = {
  price: number;
  dates: DateKey[];
};

/** One group of the old `data` document, exactly as the app writes it. */
export type Group = {
  name: string;
  price: number;
  /** Absent in data written by older versions — see DEF-003. */
  currency?: string;
  dates: DateKey[];
  /** Absent in data written by older versions. */
  monthlyOverrides?: Record<MonthKey, MonthOverride>;
};

/**
 * The settings document: what a new group starts with. The price and the
 * length came with batch 10.2. **A document without them means 0 and 90**, and
 * `fullSettings` (`app/src/settings.ts`) is the one place that reads it so.
 */
export type Settings = {
  defaultCurrency: string;
  /** For each person, in the smallest unit of the currency (DM-13). */
  defaultPriceMinor?: number;
  defaultMinutes?: number;
};

export const DEFAULT_CURRENCY = "UAH";

/**
 * The usual length of a new group, in minutes. **Decided by the owner on
 * 2026-12-31** (batch 8.7): "Lesson has stable duration in context of 1
 * group. Default is 90 min." Until then it was 60. The conversion of an old
 * document and a new group on the screen both use it.
 */
export const DEFAULT_USUAL_MINUTES = 90;

/** A UUID in lower case, made in the browser (DM-7). */
export type Id = string;
/** "17:00" */
export type TimeKey = string;

/**
 * `postponed`: owed, and waits for a new day. `written_off` (batch 8.11): "no
 * longer owed". `cancelled` with `stillPaid` counts as completed; without it,
 * it is a lesson from before batch 8.11, and no step makes one any more.
 */
export type LessonStatus =
  "planned" | "completed" | "cancelled" | "postponed" | "moved" | "written_off";

/**
 * Who called a lesson off its day, and when (batch 8.11, DM-47). The short ones
 * mean "in time": 24 hours before the lesson, or earlier.
 */
export type CalledOff =
  "participants" | "participants-late" | "teacher" | "teacher-late";

export type GroupItem = {
  id: Id;
  name: string;
  priceMinor: number;
  currency: string;
  participants: number | null;
  /** "1" is Monday. */
  usualTimes: Partial<Record<"1" | "2" | "3" | "4" | "5" | "6" | "7", TimeKey>>;
  usualMinutes: number;
  position: number;
  /** The price of each month that has its own, in minor units. */
  months: Record<MonthKey, number>;
  /*
   * The sign on the calendar (batch 10.4, DM-45): its place among the eight
   * colours, and one or two letters. Each is missing, never `null`, on a group
   * that has none yet. **In a save, a missing one means "keep what is stored"**:
   * a tab from before this batch does not know them.
   */
  color?: number;
  letters?: string;
};

export type LessonItem = {
  id: Id;
  groupId: Id;
  localDate: DateKey;
  startTime: TimeKey | null;
  minutes: number;
  timeZone: string;
  status: LessonStatus;
  movedTo: Id | null;
  chargedMonth: MonthKey;
  stillPaid: boolean;
  closedAt: string | null;
  earned: { priceMinor: number; participants: number; currency: string } | null;
  /*
   * Batch 8.11, the cancel rule. Each field is there only when it says
   * something, never as `null`, `false` or `undefined` (DM-42). So a lesson that
   * was never called off looks as it did before, also in a backup file.
   */
  /**
   * Missing on a lesson that is off its day: nobody knows who it was. Such a
   * lesson is from before batch 8.11.
   */
  calledOff?: CalledOff;
  /** This is the free lesson for that lesson, which she called off late. */
  freeFor?: Id;
  /** The free lesson for this one never got a day, and is no longer owed. */
  freeWrittenOff?: true;
};

export type Versioned<T> = { value: T; updatedAt: string };

export type Planner = {
  revision: number;
  /**
   * The number of the last replacement of the whole planner (batch 8.6c,
   * DEF-059). It rises by one with each and starts at a random number, so
   * only "the same or not" means something. A device sends back the number
   * that came with the planner it holds.
   */
  replacedRevision: number;
  timeZone: Versioned<string>;
  confirmFrom: DateKey | null;
  groups: Versioned<GroupItem>[];
  lessons: Versioned<LessonItem>[];
  settings: Versioned<Settings> | null;
  template: Versioned<string | null> | null;
};

/**
 * The body of `POST /api/planner/open` (batch 8.3). `confirmFrom` is sent from
 * batch 8.9 on, and saved only when the server has none.
 */
export type OpenRequest = { timeZone: string; confirmFrom?: DateKey };
