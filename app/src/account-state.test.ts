import { describe, expect, it } from "vitest";
import {
  NOTHING_TYPED,
  afterDefaultsSaved,
  afterTextSaved,
  afterUndo,
  hasTyped,
  isOnAccount,
  routeToShow,
  shownDefaults,
  shownText,
  withClearAnswered,
  withTypedDefaults,
  withTypedText,
  type AccountState,
} from "./account-state";
import { DEFAULT_TEMPLATE } from "./message";
import { MAIN, type Route } from "./route";

/**
 * What she types on the page Account — plan batch 10.2, part B (C15, C17, C20).
 * The values are invented.
 */

const stored = {
  settings: { defaultCurrency: "UAH", defaultPriceMinor: 30000 },
  template: "Stored text",
};
const SHOWN = { price: "300", currency: "UAH", minutes: "90" };
const TYPED = { ...SHOWN, price: "350" };
const ID = "aaaaaaaa-0000-4000-8000-aaaaaaaaaaa1";

describe("10.2 C20 what the two forms show — state transition testing", () => {
  it("An untouched form follows the stored values, also after a load", () => {
    expect(shownDefaults(NOTHING_TYPED, stored)).toEqual(SHOWN);
    expect(shownText(NOTHING_TYPED, stored)).toBe("Stored text");

    const loaded = {
      settings: { defaultCurrency: "PLN", defaultMinutes: 45 },
      template: "Loaded text",
    };
    expect(shownDefaults(NOTHING_TYPED, loaded)).toEqual({
      price: "0",
      currency: "PLN",
      minutes: "45",
    });
    expect(shownText(NOTHING_TYPED, loaded)).toBe("Loaded text");
  });

  it("With no text stored, the text that the app starts with is shown", () => {
    expect(shownText(NOTHING_TYPED, { ...stored, template: null })).toBe(
      DEFAULT_TEMPLATE,
    );
  });

  it("An empty stored text is a text, not a missing one", () => {
    expect(shownText(NOTHING_TYPED, { ...stored, template: "" })).toBe("");
  });

  it("A typed value is shown, and the other form stays untouched", () => {
    const defaults = withTypedDefaults(NOTHING_TYPED, TYPED, stored);
    expect(shownDefaults(defaults, stored)).toEqual(TYPED);
    expect(defaults.text).toBeNull();

    const text = withTypedText(NOTHING_TYPED, "Typed", stored);
    expect(shownText(text, stored)).toBe("Typed");
    expect(text.defaults).toBeNull();
  });

  it("An emptied text is shown empty", () => {
    const state = withTypedText(NOTHING_TYPED, "", stored);
    expect(shownText(state, stored)).toBe("");
    expect(hasTyped(state)).toBe(true);
  });

  // Found by fault seeding: the price alone did not show that each field counts.
  it.each([
    ["price", "350"],
    ["currency", "PLN"],
    ["minutes", "60"],
  ])("One changed field is enough: %s", (field, value) => {
    const typed = { ...SHOWN, [field]: value };
    const state = withTypedDefaults(NOTHING_TYPED, typed, stored);
    expect(shownDefaults(state, stored)).toEqual(typed);
    expect(hasTyped(state)).toBe(true);
  });

  // Without this, a form that she put back would hold an old copy, and the
  // next load would leave that copy on the screen as if she had typed it.
  it("A value typed back to the stored one is untouched again", () => {
    const typed = withTypedText(
      withTypedDefaults(NOTHING_TYPED, TYPED, stored),
      "Typed",
      stored,
    );
    const back = withTypedText(
      withTypedDefaults(typed, SHOWN, stored),
      "Stored text",
      stored,
    );
    expect(back).toEqual(NOTHING_TYPED);
  });
});

describe("10.2 C17 has she typed something — decision table testing", () => {
  const defaults: AccountState = { ...NOTHING_TYPED, defaults: TYPED };
  it.each([
    ["nothing", NOTHING_TYPED, false],
    ["the defaults", defaults, true],
    ["the text", { ...NOTHING_TYPED, text: "Typed" }, true],
    ["both", { ...defaults, text: "Typed" }, true],
    ["a saved form is not typed", { ...NOTHING_TYPED, textSaved: true }, false],
  ] as [string, AccountState, boolean][])("%s", (_name, state, typed) => {
    expect(hasTyped(state)).toBe(typed);
  });
});

describe("10.2 C15 after a save — state transition testing", () => {
  const both: AccountState = {
    ...NOTHING_TYPED,
    defaults: TYPED,
    text: "Typed",
  };

  it("Saving the defaults keeps the typed text, and says so beside its button", () => {
    expect(afterDefaultsSaved(both)).toEqual({
      ...NOTHING_TYPED,
      text: "Typed",
      defaultsSaved: true,
    });
  });

  it("Saving the text keeps the typed defaults", () => {
    expect(afterTextSaved(both)).toEqual({
      ...NOTHING_TYPED,
      defaults: TYPED,
      textSaved: true,
    });
  });

  it("The next typed value takes the words about the save away, in its form only", () => {
    const saved = afterTextSaved(afterDefaultsSaved(NOTHING_TYPED));
    expect(withTypedDefaults(saved, TYPED, stored)).toMatchObject({
      defaultsSaved: false,
      textSaved: true,
    });
    expect(withTypedText(saved, "Typed", stored)).toMatchObject({
      defaultsSaved: true,
      textSaved: false,
    });
  });

  it.each([
    ["clearing", "defaults", null],
    ["clearing", "text", null],
    ["cleared", "defaults", null],
    ["cleared", "text", null],
    ["older backup", "defaults", null],
    // It is about the defaults, and they are still 0 and 90.
    ["older backup", "text", "older backup"],
  ] as const)(
    "The message “%s” after a save of the %s: %s",
    (notice, form, after) => {
      const state = { ...NOTHING_TYPED, notice };
      const next =
        form === "text" ? afterTextSaved(state) : afterDefaultsSaved(state);
      expect(next.notice).toBe(after);
    },
  );
});

describe("10.2 C23 Clear All Data and its answer — state transition testing", () => {
  const clearing: AccountState = { ...NOTHING_TYPED, notice: "clearing" };

  it("It is not done while the screen holds what the server has not taken", () => {
    expect(withClearAnswered(clearing, true)).toBe(clearing);
  });

  it("The answer makes it done", () => {
    expect(withClearAnswered(clearing, false)).toEqual({
      ...NOTHING_TYPED,
      notice: "cleared",
    });
  });

  it("Done stays done: a later edit that is not saved yet does not take it back", () => {
    const done: AccountState = { ...NOTHING_TYPED, notice: "cleared" };
    expect(withClearAnswered(done, true)).toBe(done);
    expect(withClearAnswered(done, false)).toBe(done);
  });

  it.each([null, "older backup"] as const)(
    "No clear is out (%s): nothing changes",
    (notice) => {
      const state = { ...NOTHING_TYPED, notice };
      expect(withClearAnswered(state, false)).toBe(state);
    },
  );
});

describe("10.2 C23 after Undo the import — decision table testing", () => {
  const state: AccountState = {
    defaults: TYPED,
    text: "Typed",
    defaultsSaved: true,
    textSaved: true,
    notice: "older backup",
  };

  it("A CSV file: her saved defaults and text stay, and so do the words about it", () => {
    expect(afterUndo(state, "csv")).toEqual({ ...state, notice: null });
  });

  it("A backup: what she saved since went back too, so nothing says “saved”", () => {
    expect(afterUndo(state, "backup")).toEqual({
      ...NOTHING_TYPED,
      defaults: TYPED,
      text: "Typed",
    });
  });
});

describe("10.2 C17 leaving Account with the browser — decision table testing", () => {
  const onAccount: Route[] = [
    { view: "account" },
    { view: "accountText" },
    { view: "timeZone" },
  ];
  const elsewhere: Route[] = [
    MAIN,
    { view: "newGroup" },
    { view: "group", id: ID },
    { view: "week", monday: "2026-06-15" },
    { view: "lesson", id: ID },
    { view: "setup" },
  ];

  it("Three addresses are on the page, and the others are not", () => {
    expect(onAccount.map(isOnAccount)).toEqual([true, true, true]);
    expect(elsewhere.map(isOnAccount)).toEqual(elsewhere.map(() => false));
  });

  it("Nothing typed: the address decides", () => {
    for (const address of [...onAccount, ...elsewhere]) {
      expect(routeToShow(address, false)).toEqual({
        route: address,
        asksToDiscard: false,
      });
    }
  });

  it("Typed, and still on the page: no question", () => {
    for (const address of onAccount) {
      expect(routeToShow(address, true)).toEqual({
        route: address,
        asksToDiscard: false,
      });
    }
  });

  it("Typed, and the address is another one: Account stays, with the question", () => {
    for (const address of elsewhere) {
      expect(routeToShow(address, true)).toEqual({
        route: { view: "account" },
        asksToDiscard: true,
      });
    }
  });

  // The app compares routes by identity to know that an address is a new one.
  it("The page that stays is the same object each time", () => {
    expect(routeToShow(MAIN, true).route).toBe(
      routeToShow({ view: "setup" }, true).route,
    );
  });
});
