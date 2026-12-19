import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Every query on the documents tables and the planner tables is scoped to the
 * caller (plan batch 6.6, test condition C1; batch 8.3, test condition C15;
 * risk R6, the one account reading or changing another's data).
 *
 * This is a checklist, run as a test, so a later change cannot drop a
 * `WHERE user_id = …` without a failing build. It reads the source of the
 * entry as text. It is not a database test: `api/documents.test.ts` has the
 * isolation tests that run the queries. This file guards the thing those tests
 * cannot see, which is a *new* query that no test has been written for yet.
 *
 * The rule, per `sql` template that names one of the seven tables (`documents`,
 * `document_versions`, and since batch 8.3 `planners`, `groups`,
 * `group_months`, `lessons` and `row_history`):
 *
 * 1. Each `from`, `join` or `update` of one of the tables has a
 *    `user_id = ${…}` predicate beside it. A subquery counts as its own
 *    reference, so it needs its own predicate.
 * 2. Each `insert into` of one of them either gives `user_id` as its first
 *    value from the caller — `values (${userId}, …` or, for many rows from one
 *    JSON parameter, `select ${userId}, …` — or copies `user_id` from a source
 *    that rule 1 already scopes.
 * 3. The only expressions allowed as the user id are `userId` and
 *    `caller.userId`. And `userId` comes from `identify()` and nowhere else:
 *    the token's `sub`.
 *
 * The number of templates is pinned. A new query changes it, and the person who
 * adds one has to read this file and decide on purpose.
 *
 * Blind spots, on purpose: it sees only `sql` tagged templates (a query built
 * any other way is not read, except `sql.raw`, which is checked by name), and
 * it counts per template, not per table, so a template that reads both tables
 * needs a reviewer, not only this test.
 */

/**
 * Every source file of the server (batch 7.4), as one text.
 *
 * Until batch 7.4 the whole server was `api/[...all].ts`, and this read that
 * one file. The server is now split by subject under `server/`, so a query in
 * any of those files is read, and so is one in a file added later. Test files
 * are left out: they hold queries that set up data, not routes.
 */
const SERVER_FILES = globSync("server/**/*.ts").filter(
  (file) => !file.endsWith(".test.ts"),
);
const SOURCE = SERVER_FILES.map((file) => readFileSync(file, "utf8")).join(
  "\n",
);

/** One `sql` template: its text, with each `${…}` kept as written. */
type Template = { text: string; flat: string };

/**
 * Reads a template literal that starts just after its opening backtick. An
 * expression inside `${…}` may hold a template of its own, so this is a small
 * scanner and not a regular expression.
 */
const readTemplate = (
  source: string,
  start: number,
): { text: string; end: number } => {
  let text = "";
  let i = start;
  while (i < source.length) {
    const ch = source.charAt(i);
    if (ch === "`") return { text, end: i + 1 };
    if (ch === "\\") {
      text += source.slice(i, i + 2);
      i += 2;
    } else if (ch === "$" && source.charAt(i + 1) === "{") {
      let depth = 1;
      let j = i + 2;
      let expression = "";
      while (j < source.length && depth > 0) {
        const inner = source.charAt(j);
        if (inner === "`") {
          const nested = readTemplate(source, j + 1);
          expression += source.slice(j, nested.end);
          j = nested.end;
          continue;
        }
        if (inner === "{") depth += 1;
        if (inner === "}") depth -= 1;
        if (depth > 0) expression += inner;
        j += 1;
      }
      text += `\${${expression}}`;
      i = j;
    } else {
      text += ch;
      i += 1;
    }
  }
  throw new Error("an unterminated template literal in the entry");
};

/**
 * Every `sql` tagged template in the entry. A backtick or a word character
 * before `sql` means it is prose in a comment, such as "`sql` templates".
 */
const templates = (source: string): Template[] => {
  const found: Template[] = [];
  for (const match of source.matchAll(/(?<![`\w])sql`/g)) {
    const { text } = readTemplate(source, match.index + match[0].length);
    found.push({ text, flat: text.replace(/\s+/g, " ") });
  }
  return found;
};

const TABLE =
  "(?:documents|document_versions|planners|groups|group_months|lessons|row_history)";
/**
 * A table that is read, joined, changed or deleted from: after `from`, `join`,
 * `update` or `using`, or as the next table of a comma join
 * (`from lessons l, groups g`). Each counts as its own read.
 */
const READS = new RegExp(
  `(?:\\b(?:from|join|update|using)|,)\\s+${TABLE}\\b`,
  "gi",
);
const INSERTS = new RegExp(`\\binto\\s+${TABLE}\\b`, "gi");
const ANY_TABLE = new RegExp(`\\b${TABLE}\\b`, "i");
/** The caller's id, the only value allowed beside `user_id`. */
const CALLER = "\\$\\{(?:userId|caller\\.userId)\\}";
const SCOPED = new RegExp(`user_id = ${CALLER}`, "gi");
const ANY_USER_ID_COMPARISON = /user_id\s*=\s*\$\{/gi;
const VALUES_FROM_CALLER = new RegExp(`values \\(${CALLER}`, "i");
const SELECTS_CALLER = new RegExp(`\\bselect ${CALLER},`, "i");
const COPIES_USER_ID = /\bselect user_id\b/i;

const count = (pattern: RegExp, text: string): number =>
  text.match(pattern)?.length ?? 0;

const onDocuments = templates(SOURCE).filter(({ flat }) =>
  ANY_TABLE.test(flat),
);

describe("documents and planner queries are scoped to the caller — checklist-based testing", () => {
  it("reads the server's source files", () => {
    // A checklist over no files would pass silently.
    expect(SERVER_FILES.length).toBeGreaterThan(0);
  });

  it("finds every query on the seven tables (49 of them: the checklist's coverage items)", () => {
    // 9 on the documents (batch 6.1 to 8.2), 13 of the planner (batch 8.3),
    // 26 of saving the planner (batch 8.4), and 1 of batch 8.6: whether the
    // planner has moved (`server/documents/moved.ts`).
    expect(onDocuments).toHaveLength(49);
  });

  describe("checklist: one coverage item per query", () => {
    it.each(
      onDocuments.map((template, index) => [index + 1, template] as const),
    )(
      "query %i has a caller predicate for each table it reads, and a caller-owned insert",
      (_number, { flat }) => {
        const reads = count(READS, flat);
        const inserts = count(INSERTS, flat);

        expect(reads + inserts).toBeGreaterThan(0);
        expect(count(SCOPED, flat)).toBeGreaterThanOrEqual(reads);
        if (inserts > 0) {
          expect(
            VALUES_FROM_CALLER.test(flat) ||
              SELECTS_CALLER.test(flat) ||
              (COPIES_USER_ID.test(flat) && reads > 0),
          ).toBe(true);
        }
      },
    );

    it("compares user_id to nothing but the caller's id", () => {
      for (const { flat } of onDocuments) {
        expect(count(ANY_USER_ID_COMPARISON, flat)).toBe(count(SCOPED, flat));
      }
    });
  });

  describe("where the user id comes from", () => {
    it("is made in one place, from the token's sub", () => {
      const assignments = SOURCE.match(/\buserId:\s*[^,}\n]+/g) ?? [];
      const made = assignments
        .map((text) => text.trim())
        .filter((text) => !/userId:\s*string/.test(text));

      expect(made).toEqual(["userId: user.sub"]);
    });

    it("never builds a query from raw text that names the tables", () => {
      // A template literal or a quoted string: `sql.raw("…")` is the same.
      const raw = [...SOURCE.matchAll(/sql\.raw\(\s*(["'`])([\s\S]*?)\1/g)].map(
        (match) => match[2] ?? "",
      );

      expect(raw.length).toBeGreaterThan(0);

      for (const text of raw) expect(ANY_TABLE.test(text)).toBe(false);
    });
  });
});
