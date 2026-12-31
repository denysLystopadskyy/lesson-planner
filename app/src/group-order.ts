/**
 * The groups in the order of the group list: by name, and numbers in a name
 * count as numbers. Groups with one name keep the order they came in. The
 * setup of batch 8.7 leads her through the groups in the same order.
 */
export const inListOrder = <T extends { name: string }>(
  groups: readonly T[],
): T[] =>
  [...groups].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, {
      numeric: true,
      sensitivity: "base",
    }),
  );
