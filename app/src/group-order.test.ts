import { describe, expect, it } from "vitest";
import { inListOrder } from "./group-order";

describe("8.7 C26 the order of the group list — equivalence partitioning", () => {
  it("by name, with numbers as numbers and letters of either case", () => {
    const names = ["Group 10", "group 2", "Alpha", "Group 1"];
    expect(inListOrder(names.map((name) => ({ name })))).toEqual(
      ["Alpha", "Group 1", "group 2", "Group 10"].map((name) => ({ name })),
    );
  });

  it("two groups with one name keep their order, and the list it got stays as it was", () => {
    const groups = [
      { name: "B", id: 1 },
      { name: "A", id: 2 },
      { name: "A", id: 3 },
    ];
    expect(inListOrder(groups).map((group) => group.id)).toEqual([2, 3, 1]);
    expect(groups.map((group) => group.id)).toEqual([1, 2, 3]);
  });
});
