import type { GroupItem } from "./types.ts";

/** What tells a group apart on the calendar. */
export type GroupSign = {
  /** 1 to 8: the place in the list of the design system, "Group colours". */
  color: number;
  /** One or two capital letters or digits. */
  letters: string;
};

export type GroupToSign = Pick<GroupItem, "id" | "name" | "position"> &
  Partial<GroupSign>;

export const lettersOf = (_name: string): string => {
  throw new Error("not implemented");
};

export const withSigns = <T extends GroupToSign>(
  _groups: readonly T[],
): (T & GroupSign)[] => {
  throw new Error("not implemented");
};
