import {
  DEFAULT_USUAL_MINUTES,
  type DateKey,
  type GroupItem,
  type Id,
} from "../../shared/planner/types";
import {
  WEEKDAYS,
  weekdayOn,
  type GroupTimes,
  type Weekday,
} from "./lesson-times";
import { minutesRefusal, participantsRefusal } from "./limits";
import { DAY_NAMES, FULL_DAY_NAMES } from "./schedule";
import { addDays } from "./week";

/**
 * What the forms hold while she types a group's participants, usual times and
 * usual length (batch 8.7). Every field is the text of its input, so a value
 * that is not allowed stays on the screen until she corrects it.
 */
export type TimesDraft = {
  /** Empty means "not entered yet"; it is never read as 1. */
  participants: string;
  minutes: string;
  /** "17:00", or empty for no usual time on that day. */
  times: Record<Weekday, string>;
};

export type TimesField = "participants" | "minutes" | Weekday;

/** Why a form was refused, and the field she has to correct. */
export type TimesRefusal = { field: TimesField; text: string };

/** What the form of a new group starts with, besides its length. */
const NEW_GROUP = { participants: null, usualTimes: {} } as const;

/** What the conversion wrote on every group before batch 8.7. */
const CONVERTED_MINUTES = 60;

/**
 * The length a form proposes. A group that she never set up and that holds 60
 * has it from the conversion, and nobody chose it, so the form shows the usual
 * 90 and her Save writes it (the owner, 2026-12-31). A form must therefore
 * show the length of every group that it saves.
 *
 * Not when her own default is 60 (batch 10.2): then a new group has it from
 * her. Another default of hers is not proposed here, because it is only for
 * groups that she adds later.
 */
const proposedMinutes = (
  group: Omit<GroupTimes, "id">,
  defaultMinutes: number,
): number =>
  defaultMinutes !== CONVERTED_MINUTES &&
  group.usualMinutes === CONVERTED_MINUTES &&
  group.participants === null &&
  Object.keys(group.usualTimes).length === 0
    ? DEFAULT_USUAL_MINUTES
    : group.usualMinutes;

/**
 * A group's values as the form shows them; `null` is a new group, which starts
 * with her default length.
 */
export const draftOfTimes = (
  group: GroupTimes | null,
  defaultMinutes: number,
): TimesDraft => {
  const shown: Omit<GroupTimes, "id"> = group ?? {
    ...NEW_GROUP,
    usualMinutes: defaultMinutes,
  };
  const { participants, usualTimes } = shown;
  return {
    participants: participants === null ? "" : String(participants),
    minutes: String(proposedMinutes(shown, defaultMinutes)),
    times: Object.fromEntries(
      WEEKDAYS.map((day) => [day, usualTimes[day] ?? ""]),
    ) as Record<Weekday, string>,
  };
};

/** What the form saves. Call it only after `timesRefusal` said `null`. */
export const timesOfDraft = (id: string, draft: TimesDraft): GroupTimes => ({
  id,
  participants:
    draft.participants.trim() === "" ? null : Number(draft.participants),
  usualTimes: Object.fromEntries(
    WEEKDAYS.filter((day) => draft.times[day] !== "").map((day) => [
      day,
      draft.times[day],
    ]),
  ),
  usualMinutes: Number(draft.minutes),
});

export const dayName = (day: Weekday): string =>
  FULL_DAY_NAMES[Number(day) - 1] ?? "";

/** "Mon 17:00, Thu 18:30", or "None", for the summary of a group. */
export const usualTimesText = (group: GroupTimes | null): string => {
  const times = WEEKDAYS.flatMap((day) => {
    const time = group?.usualTimes[day];
    return time === undefined
      ? []
      : [`${DAY_NAMES[Number(day) - 1] ?? ""} ${time}`];
  });
  return times.length === 0 ? "None" : times.join(", ");
};

/**
 * The first value the form refuses, or null. `unreadable` is the field whose
 * browser check says `badInput`: it hands the app an empty text for what it
 * cannot read, and saving that as "none" would be a silent change (DEF-044).
 */
export const timesRefusal = (
  name: string,
  draft: TimesDraft,
  unreadable: TimesField | null,
): TimesRefusal | null => {
  const participants = participantsRefusal(
    name,
    draft.participants,
    unreadable === "participants",
  );
  if (participants !== null) {
    return { field: "participants", text: participants };
  }
  const minutes = minutesRefusal(name, draft.minutes, unreadable === "minutes");
  if (minutes !== null) return { field: "minutes", text: minutes };
  if (
    unreadable === null ||
    unreadable === "participants" ||
    unreadable === "minutes"
  ) {
    return null;
  }
  return {
    field: unreadable,
    text: `“${name}”: the time for ${dayName(unreadable)} is not complete. Type a time such as 17:00, or leave it empty.`,
  };
};

/** How far back a lesson still belongs to what the group does now. */
const DAYS_BACK = 56;

/**
 * The lessons of the last eight weeks or later. **The one window** (batch
 * 8.7): it decides on which weekdays a group meets, and whether the group is
 * an old one. `today` is the date in the time zone of the account.
 */
const recentOf = (dates: readonly DateKey[], today: DateKey): DateKey[] => {
  const from = addDays(today, -DAYS_BACK);
  return dates.filter((date) => date >= from);
};

/**
 * The weekdays the editor asks for (batch 8.7): those with a lesson of the
 * group in the last eight weeks or later, and those that have a usual time.
 * The draft always holds all seven, so a day that is not shown loses nothing.
 */
export const daysToShow = (
  {
    dates,
    usualTimes,
  }: { dates: readonly DateKey[]; usualTimes: GroupTimes["usualTimes"] },
  today: DateKey,
): Weekday[] => {
  const taught = new Set(recentOf(dates, today).map((date) => weekdayOn(date)));
  return WEEKDAYS.filter(
    (day) => taught.has(day) || usualTimes[day] !== undefined,
  );
};

/** A group with the dates of its lessons, as the setup needs it. */
export type SetupGroup = GroupItem & { dates: readonly DateKey[] };

/**
 * A group with no number of participants or no usual time, that is not an old
 * one. A group whose lessons are all older than eight weeks is left alone (the
 * owner, 2026-12-31: "Ignore old groups"). A group with no lesson at all is
 * not old but new, for example one that she left before she ticked a date.
 */
const needsDetails = (group: SetupGroup, today: DateKey): boolean =>
  (group.participants === null ||
    WEEKDAYS.every((day) => group.usualTimes[day] === undefined)) &&
  (group.dates.length === 0 || recentOf(group.dates, today).length > 0);

/** How many groups need details. */
export const groupsToSetUp = (
  groups: readonly SetupGroup[],
  today: DateKey,
): number => groups.filter((group) => needsDetails(group, today)).length;

/**
 * The next group of the setup: the first one after `after` that needs details,
 * or the first of all when `after` is null. It never goes back, so a group
 * that she saved with no number of participants does not come up again.
 */
export const nextToSetUp = (
  ordered: readonly SetupGroup[],
  after: Id | null,
  today: DateKey,
): SetupGroup | null => {
  const at = ordered.findIndex((group) => group.id === after);
  if (after !== null && at === -1) return null;
  return (
    ordered.slice(at + 1).find((group) => needsDetails(group, today)) ?? null
  );
};
