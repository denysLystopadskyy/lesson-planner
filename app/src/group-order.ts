/** Stub of the Red commit. */
export const inListOrder = <T extends { name: string }>(
  groups: readonly T[],
): T[] => [...groups];
