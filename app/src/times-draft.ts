import {
  DEFAULT_USUAL_MINUTES,
  type GroupItem,
} from "../../shared/planner/types";
import { WEEKDAYS, type GroupTimes, type Weekday } from "./lesson-times";
import { minutesRefusal, participantsRefusal } from "./limits";
import { DAY_NAMES, FULL_DAY_NAMES } from "./schedule";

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

/** What the form of a new group starts with. */
const NEW_GROUP: GroupTimes = {
  id: "",
  participants: null,
  usualTimes: {},
  usualMinutes: DEFAULT_USUAL_MINUTES,
};

/** A group's values as the form shows them; `null` is a new group. */
export const draftOfTimes = (group: GroupTimes | null): TimesDraft => {
  const { participants, usualTimes, usualMinutes } = group ?? NEW_GROUP;
  return {
    participants: participants === null ? "" : String(participants),
    minutes: String(usualMinutes),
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

/** How many groups have no number of participants or no usual time. */
export const groupsToSetUp = (groups: readonly GroupItem[]): number =>
  groups.filter(
    (group) =>
      group.participants === null ||
      WEEKDAYS.every((day) => group.usualTimes[day] === undefined),
  ).length;
