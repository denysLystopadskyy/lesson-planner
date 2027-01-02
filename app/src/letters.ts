import type { Id } from "../../shared/planner/types";

export const typedLetters = (_text: string): string => {
  throw new Error("not implemented");
};
export const lettersRefusal = (
  _text: string,
  _others: readonly { id: Id; name: string; letters: string }[],
): string | null => {
  throw new Error("not implemented");
};
