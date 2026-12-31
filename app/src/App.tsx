import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AccountView } from "./AccountView";
import { ConflictDialog } from "./ConflictDialog";
import { EraseAccountDialog } from "./EraseAccountDialog";
import { withToken } from "./documents-api";
import { eraseAccount } from "./erase-account";
import {
  deleteAuthUser,
  getAccessToken,
  signOut,
  useSession,
} from "./auth-client";
import { CalendarIcon } from "./icons";
import { GroupList } from "./GroupList";
import { GroupSetup } from "./GroupSetup";
import { GroupModal } from "./GroupModal";
import type { GroupDraft } from "./GroupEditor";
import { LessonDialog } from "./LessonDialog";
import { ImportUndo } from "./StorageError";
import { SyncIndicator, SyncNotice } from "./SyncIndicator";
import { Toolbar } from "./Toolbar";
import { ReviewModal } from "./ReviewModal";
import { SetupCard } from "./SetupCard";
import { TemplateModal } from "./TemplateModal";
import { countsLine, type BackupData } from "./backup";
import {
  fromDocument,
  refusalsOf,
  withCurrencies,
} from "../../shared/planner/convert.ts";
import { deletePlanner } from "./planner-api";
import {
  createPlannerBackup,
  parsePlannerBackup,
  serializePlannerBackup,
} from "./planner-backup";
import {
  screenGroupsOf,
  withScreenGroups,
  type ScreenGroup,
} from "./planner-screen";
import type { PlannerItems } from "./planner-sync";
import { deserializeCsv, serializeCsv } from "./csv";
import {
  importedDefaultCurrency,
  importRefusal,
  messageRefusal,
} from "./limits";
import { backupFilename, downloadFile } from "./download";
import { DEFAULT_TEMPLATE, generateMonthlyPaymentMessage } from "./message";
import {
  todayIn,
  withGroupTimes,
  withLessonTime,
  withTimeZone,
  type GroupTimes,
} from "./lesson-times";
import { cascadeDefaultPrice, monthKeyOf, overridesOf } from "./schedule";
import { currencyOf } from "./storage";
import {
  useGroups,
  useItems,
  usePlannerDispatch,
  useLoadsFromElsewhere,
  useRemoteControls,
  useSettings,
  useSync,
  useTemplate,
  useUnsaved,
} from "./StoreProvider";
import { useHashRoute } from "./useHashRoute";
import { WeekView } from "./WeekView";
import { groupsToSetUp, timesOfDraft, type TimesDraft } from "./times-draft";
import { TimeZoneDialog } from "./TimeZoneDialog";
import { canChangeTime, mondayOf } from "./week";
import { MAIN, type Route } from "./route";
import {
  DEFAULT_CURRENCY,
  type DateKey,
  type MonthKey,
  type Settings,
} from "./types";

/** A new id for a group or a lesson: a lower-case UUID (DM-7). */
const newId = (): string => crypto.randomUUID();

/** The planner as the counts line and the limit checks read it. */
const backupDataOf = (items: PlannerItems): BackupData => ({
  groupLessonPlannerData: screenGroupsOf(items),
  groupLessonPlannerSettings: items.settings,
  paymentTemplate: items.template,
});

/**
 * The application shell: the state, the handlers, and the three dialogs.
 *
 * Batch 2b.2 moved the pieces that only draw things into their own files —
 * `Toolbar`, `GroupList` with `GroupCard`, and `StorageError`. Batch 2b.10 then
 * moved the state out into `store.ts`, so what is left here is the handlers:
 * each one reads the current data through a hook and dispatches one action.
 * The `<header>` stays here because the banner landmark is the page's, not the
 * toolbar's.
 *
 * Three defects are reproduced rather than fixed, each with a note at the site:
 * **DEF-004** (import replaces without asking), **DEF-011** (`ReviewModal.tsx`)
 * and **DEF-013** (`storage.ts`). The CSV format carries three more, listed in
 * `csv.ts`. Fixing any of them inside the batch that ports them would make the
 * cutover impossible to reason about; Phase 3 owns them.
 */

export const App = () => {
  const groups = useGroups();
  const items = useItems();
  const settings = useSettings();
  const template = useTemplate();
  const unsaved = useUnsaved();
  const dispatch = usePlannerDispatch();
  // The planner lives in her account (batch 6.2), and nothing of it is
  // written to `localStorage`. Since batch 7.5 there is no other mode: the
  // planner that kept its data in this browser is gone.
  const remote = useRemoteControls();
  const sync = useSync();
  // The "Delete my account and data" confirmation is open (batch 6.5).
  const [erasing, setErasing] = useState(false);
  // The undo of the last import (batch 6.3): the planner as it was before it,
  // **in memory** for this page's life. Nothing of it reaches `localStorage`,
  // and an empty planner is a planner like any other, so Undo works on one
  // (DEF-029). Since batch 8.6b it holds the items, ids included, and the
  // undo is a replacement like the import. Since batch 8.6c it also holds
  // how many loads from another device the tab had taken then: once another
  // load from elsewhere arrives, Undo would replace that device's changes,
  // so it is no longer offered (DEF-062).
  const elsewhere = useLoadsFromElsewhere();
  const [undoMemory, setUndoMemory] = useState<{
    items: PlannerItems;
    elsewhere: number;
  } | null>(null);
  const undoItems =
    undoMemory !== null && undoMemory.elsewhere === elsewhere
      ? undoMemory.items
      : null;
  // Which dialog is open is a route now, so a view has a URL and the Back
  // button closes what it opened — see `route.ts` for why the routes are in
  // the hash and what the index-based group link cannot promise.
  const { route, go, replace, close } = useHashRoute();
  // The clock, read again whenever the page becomes visible: a tab left open
  // overnight must show the new day, not the day it was opened. Today is the
  // date in the zone of the **account** (batch 8.7), worked out in the render,
  // so another zone moves it at once.
  const [now, setNow] = useState(() => new Date());
  const today = todayIn(now, items.timeZone);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        setNow(new Date());
      }
    };
    document.addEventListener("visibilitychange", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  // The Monday of the last week route she was on. While a dialog is open the
  // route is the dialog's, and the page behind it must stay on that week. It is
  // set during render, from the route, as React advises for state that follows
  // props; the main route clears it, so the main page shows this week.
  const [rememberedMonday, setRememberedMonday] = useState<DateKey | null>(
    null,
  );
  const routeMonday = route.view === "week" ? route.monday : null;
  if (route.view === "main" && rememberedMonday !== null) {
    setRememberedMonday(null);
  } else if (routeMonday !== null && routeMonday !== rememberedMonday) {
    setRememberedMonday(routeMonday);
  }
  const shownMonday = routeMonday ?? rememberedMonday ?? mondayOf(today);
  // Sign-in is not in the store. The session is a cookie read through the auth
  // client's own hook, and the store only learns whether to run in remote
  // mode, from `RemoteGate`. The rule is in
  // .claude/context/state-management.md.
  const session = useSession();
  /** Non-null while the review dialog is open, holding the generated message. */
  const [reviewMessage, setReviewMessage] = useState<string | null>(null);
  // The unload warning is the store's (batch 6.2): it warns while the screen
  // holds anything the server has not taken. The warning that the local
  // planner bound here went with that planner (batch 7.5).

  // Signed out, `#/account` is not a place: the planner renders instead, the
  // way every other unrecognised hash does. `route.ts` already falls through to
  // the main screen for anything it cannot read; this is the same rule one
  // level up, where the route is real but the session is not.
  const showAccount =
    (route.view === "account" || route.view === "timeZone") &&
    session.isSignedIn &&
    session.email !== null;

  // The route of an editor that was closed because its copy got old
  // (`dropOldCopies`). `close` is the browser's Back, which changes the route
  // in a later task, and the editor must be gone at once. Every route is an
  // object of its own, so opening the same group again is another route.
  const [droppedRoute, setDroppedRoute] = useState<Route | null>(null);
  const editorRoute = route === droppedRoute ? MAIN : route;
  const isAdding = editorRoute.view === "newGroup";
  const openId = editorRoute.view === "group" ? editorRoute.id : null;
  const dialogOpen = isAdding || openId !== null;
  // An open editor holds a copy of what it edits, so no load may replace the
  // screen under it (final review of 8.6b, finding 1): its Done is sent on
  // the versions it was opened on, and a change made on another device
  // meanwhile comes back as a conflict, never as a silent overwrite.
  const changingTimeZone = showAccount && editorRoute.view === "timeZone";
  const setupGroups = groups.flatMap(({ id, dates }) => {
    const item = items.groups.find((group) => group.id === id);
    return item === undefined ? [] : [{ ...item, dates }];
  });
  const toSetUp = groupsToSetUp(setupGroups, today);
  // The setup opens while a group needs details, and then it stays open for
  // its route: the count can fall to none under it, at midnight for example,
  // when a group gets old, and what she has typed must not go with it.
  const [setupRoute, setSetupRoute] = useState<Route | null>(null);
  if (route.view === "setup" && toSetUp > 0 && route !== setupRoute) {
    setSetupRoute(route);
  }
  const settingUp = editorRoute.view === "setup" && editorRoute === setupRoute;
  // The address of a lesson that is not there, or whose time the week does not
  // let her change, shows the page behind it.
  const openLesson =
    editorRoute.view === "lesson"
      ? items.lessons.find(
          (lesson) =>
            lesson.id === editorRoute.id &&
            canChangeTime(
              lesson,
              items.groups.find((group) => group.id === lesson.groupId),
            ),
        )
      : undefined;
  const editing =
    dialogOpen ||
    openLesson !== undefined ||
    editorRoute.view === "template" ||
    changingTimeZone ||
    settingUp;
  // A layout effect runs before any answer of the network can: a passive
  // one left a few milliseconds in which a load could still reach the
  // screen under the editor that had just opened (scoped review 2,
  // finding 2).
  useLayoutEffect(() => {
    remote?.setEditing(editing);
  }, [remote, editing]);
  // A link to a group that is not there (deleted on another device, say)
  // opens the dialog with no group, as an out-of-range index did before.
  const openGroup =
    openId !== null
      ? (groups.find((group) => group.id === openId) ?? null)
      : null;

  // What is on screen now, for the callbacks that run later than the render
  // that made them: a file is read in a task of its own, and a load can be
  // drawn before it ends. They must import into the planner she sees.
  const latest = useRef({ items, elsewhere });
  useLayoutEffect(() => {
    latest.current = { items, elsewhere };
  }, [items, elsewhere]);

  /**
   * Closes everything that was made from the values on screen, when the
   * conflict dialog replaces them (DEF-064): an editor, whose Save would
   * write its old copy on the new versions, and a payment message with the
   * old prices. In the same render as the new values, so there is no moment
   * in which an old copy stands uncovered.
   */
  const dropOldCopies = () => {
    setReviewMessage(null);
    if (editing) setDroppedRoute(route);
  };
  // The address of a dropped editor goes after that render: it is a change of
  // the browser's history, which a render must not make.
  useLayoutEffect(() => {
    if (route === droppedRoute) close();
  }, [route, droppedRoute, close]);

  // "Use the saved version" replaces the screen at her click. Reload does it
  // when its load is drawn, and she can open an editor until then, with the
  // browser's Forward for example. So it is not her click that closes them
  // but the render that shows the loaded planner: the first one without the
  // conflict that offers only Reload (hers was refused, or another device
  // replaced the planner), which only that load ends. A load
  // that fails replaces nothing and closes nothing. Set during render, like
  // `rememberedMonday`: React draws only the result.
  const [drawnConflict, setDrawnConflict] = useState(sync.conflict);
  if (sync.conflict !== drawnConflict) {
    setDrawnConflict(sync.conflict);
    if (drawnConflict !== null && drawnConflict.kind !== "items") {
      dropOldCopies();
    }
  }

  /**
   * An edit of the groups on screen, as the items to save (batch 8.6b): a
   * lesson is matched by its group and day, so a kept day keeps its lesson
   * (`withScreenGroups`). The settings go first, so a new group without a
   * currency would take the new default. `times` are the participants and
   * usual times of groups in `next` (batch 8.7): the planned lessons from
   * today on follow them.
   */
  const commitGroups = (
    next: ScreenGroup[],
    nextSettings?: Settings,
    times: GroupTimes[] = [],
  ) => {
    dispatch({
      type: "items/edit",
      items: withGroupTimes(
        withScreenGroups(
          nextSettings === undefined
            ? items
            : { ...items, settings: nextSettings },
          next,
          newId,
        ),
        times,
        todayIn(new Date(), items.timeZone),
      ),
    });
  };

  /** A replacement of the whole planner: sent with `PUT /api/planner`. */
  const replaceItems = (next: PlannerItems) => {
    dispatch({ type: "items/replace", items: next });
  };

  /** The old document of a file (CSV, backup version 1) as items. */
  const itemsOfDocument = (
    data: BackupData["groupLessonPlannerData"],
    nextSettings: Settings,
    { timeZone, template: nextTemplate }: PlannerItems,
  ): PlannerItems => {
    const document = withCurrencies(data, nextSettings.defaultCurrency);
    const reasons = refusalsOf(document);
    if (reasons.length > 0) {
      throw new Error(`${reasons.join(" ")} Nothing has been changed.`);
    }
    const converted = fromDocument(document, timeZone, newId);
    return {
      timeZone,
      groups: converted.groups,
      lessons: converted.lessons,
      settings: nextSettings,
      template: nextTemplate,
    };
  };

  const saveDraft = (draft: GroupDraft) => {
    const price = Number(draft.price) || 0;
    const next = [...groups];
    const savedId = openGroup?.id ?? newId();

    if (isAdding) {
      next.push({
        id: savedId,
        // Blank falls back to "Untitled Group" on create and to "Untitled" on
        // edit. The two differ in the legacy app and the port keeps both; which
        // one is right is an open question for the owner, listed on the batch
        // page.
        name: draft.name.trim() || "Untitled Group",
        price,
        currency: draft.currency,
        dates: [],
        monthlyOverrides: {},
      });
      // Stay open on the new group: the dialog goes on to the calendar (batch
      // 8.7, the approved design). And replace the
      // history entry rather than pushing, so Back returns to the list instead
      // of to the add form the group was just created from.
      replace({ view: "group", id: savedId });
    } else if (openGroup !== null) {
      const openIndex = next.findIndex((group) => group.id === openGroup.id);
      const existing = next[openIndex];
      if (existing !== undefined) {
        const currentMonthKey = monthKeyOf(todayIn(new Date(), items.timeZone));
        next[openIndex] = {
          ...existing,
          name: draft.name.trim() || "Untitled",
          price,
          currency: draft.currency,
          // Raising the default carries current and future months that were
          // still on the old one with it. The legacy app does this from the
          // price field's `change` event, which is also how it manages to show
          // a price it has not saved (DEF-008); here it happens on Save, so
          // the stored result is the same and the defect is not inherited.
          monthlyOverrides: cascadeDefaultPrice(
            overridesOf(existing),
            existing.price,
            price,
            currentMonthKey,
          ),
        };
      }
    }

    // DEF-026. This used to send the settings every time, so saving a group's
    // details reset the **app-wide** default currency to that group's currency
    // whether or not the select had been touched — a teacher with one PLN group
    // among her UAH ones flipped the default every time she renamed it.
    //
    // `store.ts` already documented the intended rule: "A group edit carries
    // settings only when the currency select changed." The reducer honoured it;
    // this call site did not. What counts as changed is the currency the dialog
    // opened with — the group's own, or the app default when it has none.
    const previousCurrency = isAdding
      ? settings.defaultCurrency
      : (openGroup?.currency ?? settings.defaultCurrency);

    commitGroups(
      next,
      draft.currency === previousCurrency
        ? undefined
        : { defaultCurrency: draft.currency },
      [timesOfDraft(savedId, draft.times)],
    );
  };

  /** People and times alone, from the setup and the last step of Add Group. */
  const saveTimes = (id: string, times: TimesDraft) => {
    commitGroups(groups, undefined, [timesOfDraft(id, times)]);
  };

  const exportCsv = () => {
    if (groups.length === 0) {
      window.alert("There are no groups to export yet.");
      return;
    }
    const blob = new Blob([serializeCsv(groups)], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const timestamp =
      new Date().toISOString().replace(/[:T]/g, "-").split(".")[0] ?? "";
    const link = document.createElement("a");
    link.href = url;
    link.download = `lesson-planner-${timestamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const currentBackupData = (): BackupData => backupDataOf(items);

  const exportBackup = () => {
    // No "nothing to export" guard, unlike the CSV. An empty planner is a
    // legitimate thing to back up — it is exactly the state after a mistaken
    // "Clear all data", and the moment she most wants a file.
    //
    // Version 2 since batch 8.6b: the items with their ids, statuses and the
    // time zone (`planner-backup.ts`). The app still reads version 1.
    const now = new Date();
    const backup = createPlannerBackup(items, now, window.location.origin);
    downloadFile(
      serializePlannerBackup(backup),
      backupFilename(now),
      "application/json",
    );
  };

  /** The both-sides preview from RP-07 §3 step 5.2, as one confirm. */
  const importPreview = (current: BackupData, incoming: BackupData): string => {
    const here = countsLine(current);
    const there = countsLine(incoming);
    return [
      "Replace everything in this planner with the backup file?",
      "",
      `Now:  ${here}`,
      `File: ${there}`,
      "",
      "This replaces the planner in your account: all groups, settings and the payment template.",
      "You can undo it straight afterwards, until you close this page. Save a backup first if you may want it back later.",
    ].join("\n");
  };

  const importBackup = (file: File, input: HTMLInputElement) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === "string" ? reader.result : "";
        const now = latest.current;
        const current = backupDataOf(now.items);
        const restored = parsePlannerBackup(text, {
          timeZone: now.items.timeZone,
          newId,
        });
        const incoming = backupDataOf(restored);
        const refused = importRefusal(
          {
            groups: current.groupLessonPlannerData,
            settings: now.items.settings,
          },
          {
            groups: incoming.groupLessonPlannerData,
            settings: incoming.groupLessonPlannerSettings,
          },
        );
        if (refused !== null) throw new Error(refused);
        // The dry run: nothing has been written at this point, and saying no
        // leaves the planner exactly as it was.
        if (!window.confirm(importPreview(current, incoming))) return;
        // The undo is the previous state, in memory.
        setUndoMemory(now);
        replaceItems(restored);
        close();
      } catch (error) {
        window.alert(error instanceof Error ? error.message : String(error));
      } finally {
        input.value = "";
      }
    };
    reader.readAsText(file);
  };

  const undoImport = () => {
    if (undoItems === null) return;
    replaceItems(undoItems);
    setUndoMemory(null);
  };

  const importCsv = (file: File, input: HTMLInputElement) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === "string" ? reader.result : "";
        const now = latest.current;
        const current = backupDataOf(now.items);
        const parsed = deserializeCsv(text);
        const defaultCurrency = importedDefaultCurrency(
          parsed.defaultCurrency,
          now.items.settings.defaultCurrency,
        );
        const refused = importRefusal(
          {
            groups: current.groupLessonPlannerData,
            settings: now.items.settings,
          },
          { groups: parsed.groups, settings: { defaultCurrency } },
        );
        if (refused !== null) throw new Error(refused);
        const imported = itemsOfDocument(
          parsed.groups,
          { defaultCurrency },
          now.items,
        );
        // DEF-004. The file picker used to be the only step between a mis-click
        // and losing every group. The same three steps the backup import uses —
        // preview both sides, ask, snapshot — apply here, because the
        // consequence is identical: import replaces everything.
        //
        // The CSV carries no template, so the preview says so rather than
        // letting a restore look complete when it is not (DEF-005's shape).
        if (
          !window.confirm(
            [
              "Replace everything in this planner with the CSV file?",
              "",
              `Now:  ${countsLine(current)}`,
              `File: ${countsLine({
                groupLessonPlannerData: parsed.groups,
                groupLessonPlannerSettings: { defaultCurrency },
                paymentTemplate: null,
              })}`,
              "",
              "A CSV never carries the payment template, so yours is kept.",
              "A CSV holds no lesson times, statuses or participants: they will be lost.",
              "This replaces the planner in your account. You can undo it straight afterwards, until you close this page.",
            ].join("\n"),
          )
        ) {
          return;
        }
        setUndoMemory(now);
        replaceItems(imported);
        close();
      } catch (error) {
        window.alert(
          `Unable to load CSV: ${error instanceof Error ? error.message : String(error)}`,
        );
      } finally {
        // Reset, so re-choosing the same file fires `change` again.
        input.value = "";
      }
    };
    reader.readAsText(file);
  };

  const clearAllData = () => {
    // DEF-013: "and says so". Clearing removes the payment template as well as
    // the groups, and the template is the one thing here she typed by hand and
    // cannot reconstruct from memory. A warning that lists less than it deletes
    // is how someone loses their bank details believing they kept them.
    if (
      !window.confirm(
        "Clear all groups, schedules and the payment template? This cannot be undone.",
      )
    )
      return;
    replaceItems({
      timeZone: items.timeZone,
      groups: [],
      lessons: [],
      settings: { defaultCurrency: DEFAULT_CURRENCY },
      template: null,
    });
    close();
  };

  const copyMessageFor = (monthKey: MonthKey) => {
    if (openGroup === null) return;
    // A currency the amount cannot be formatted with gets no message, and she
    // is told why instead of nothing happening (DEF-045).
    const refused = messageRefusal(
      openGroup.name,
      currencyOf(openGroup, settings),
    );
    if (refused !== null) {
      window.alert(refused);
      return;
    }
    setReviewMessage(
      generateMonthlyPaymentMessage(
        template ?? DEFAULT_TEMPLATE,
        overridesOf(openGroup),
        monthKey,
        currencyOf(openGroup, settings),
      ),
    );
  };

  /**
   * Signing out, with the confirmation RP-07 §4 asks for.
   *
   * The cost of the accidental version is real: on a borrowed or shared machine
   * she is locked out of her own planner until she can reach her Google account
   * again. The wording says what is *not* lost, because the honest fear on
   * seeing a sign-out prompt is that the data goes with it — and it does not:
   * signed in, the planner is saved in her account (batch 6.2).
   *
   * The page then loads again, without the hash: that is the one way back to
   * the sign-in screen (`RemoteGate` keeps her planner open otherwise, so a
   * session that ends elsewhere cannot drop her unsaved edits). An unsaved
   * edit makes the browser warn first.
   */
  const signOutWithConfirmation = () => {
    if (
      !window.confirm(
        "Sign out of this planner? Your planner stays saved in your account.",
      )
    )
      return;
    void signOut().then(
      () => {
        window.location.replace(
          window.location.pathname + window.location.search,
        );
      },
      () => {
        // The session did not end. Say so, and stay where she is.
        window.alert("You could not be signed out. Please try again.");
      },
    );
  };

  const deleteOpenGroup = () => {
    if (openGroup === null) return;
    if (!window.confirm(`Delete group "${openGroup.name}"?`)) return;
    commitGroups(groups.filter((group) => group.id !== openGroup.id));
    close();
  };

  return (
    <>
      <header>
        <h1>
          {/* Slightly larger than the text, and spaced: at a flat 1em beside
              22px bold type the mark reads as a small grey box. */}
          <CalendarIcon size="1.1em" />
          <span>Group Lesson Planner</span>
        </h1>
        <Toolbar
          onAddGroup={() => {
            go({ view: "newGroup" });
          }}
          onEditTemplate={() => {
            go({ view: "template" });
          }}
          onExportCsv={exportCsv}
          onImportCsv={importCsv}
          onExportBackup={exportBackup}
          onImportBackup={importBackup}
          onClearAll={clearAllData}
          syncIndicator={<SyncIndicator sync={sync} unsaved={unsaved} />}
        />
        {/* The account lives in the banner, beside the toolbar rather than in
            it: the toolbar is about the planner's data, and this is about who
            is using it. The planner opens only with a session (batch 7.5), so
            the button always has her address. The header's "Sign in with
            Google" went with the planner that worked signed out. */}
        {session.email !== null && (
          <button
            type="button"
            className="account-button"
            data-testid="account-link"
            onClick={() => {
              go({ view: "account" });
            }}
          >
            {session.email}
          </button>
        )}
      </header>

      {undoItems !== null && <ImportUndo onUndo={undoImport} />}
      <SyncNotice sync={sync} />

      {/* The account view replaces the list rather than floating over it: it is
          a place she goes, not an interruption.

          `showAccount` is one value used by both branches on purpose. Written
          as two separate conditions it was possible for neither to be true —
          signed out at `#/account` rendered no account view *and* no planner,
          which is a blank page reachable from a stale bookmark. One value
          cannot disagree with itself. */}
      {showAccount && (
        <AccountView
          email={session.email ?? ""}
          timeZone={items.timeZone}
          onChangeTimeZone={() => {
            go({ view: "timeZone" });
          }}
          onSignOut={signOutWithConfirmation}
          onDeleteAccount={() => {
            setErasing(true);
          }}
          onClose={close}
        />
      )}
      {changingTimeZone && (
        <TimeZoneDialog
          timeZone={items.timeZone}
          onSave={(timeZone) => {
            const at = new Date();
            setNow(at);
            dispatch({
              type: "items/edit",
              items: withTimeZone(items, timeZone, at),
            });
            close();
          }}
          onClose={close}
        />
      )}
      {erasing && (
        <EraseAccountDialog
          summary={countsLine(currentBackupData())}
          onBackup={exportBackup}
          onErase={() =>
            eraseAccount({
              deleteRows: () => withToken(getAccessToken, deletePlanner),
              deleteAuthUser,
              signOut,
            })
          }
          onCancel={() => {
            setErasing(false);
          }}
          onFinished={() => {
            window.location.replace(
              window.location.pathname + window.location.search,
            );
          }}
        />
      )}

      {!showAccount && toSetUp > 0 && (
        <SetupCard
          toGo={toSetUp}
          onStart={() => {
            go({ view: "setup" });
          }}
        />
      )}

      {!showAccount && groups.length > 0 && (
        <WeekView
          items={items}
          monday={shownMonday}
          today={today}
          onShowWeek={(monday) => {
            go({ view: "week", monday });
          }}
          onShowThisWeek={() => {
            go(MAIN);
          }}
          onChangeTime={(id) => {
            go({ view: "lesson", id });
          }}
        />
      )}

      {!showAccount && (
        <GroupList
          groups={groups}
          settings={settings}
          onOpen={(index) => {
            const group = groups[index];
            if (group !== undefined) go({ view: "group", id: group.id });
          }}
        />
      )}

      {settingUp && (
        <GroupSetup
          groups={groups}
          setupGroups={setupGroups}
          today={today}
          settings={settings}
          timeZone={items.timeZone}
          onSave={saveTimes}
          onClose={close}
        />
      )}

      {openLesson !== undefined && (
        <LessonDialog
          lesson={openLesson}
          groupName={
            items.groups.find((group) => group.id === openLesson.groupId)
              ?.name ?? ""
          }
          onSave={(startTime) => {
            dispatch({
              type: "items/edit",
              items: withLessonTime(items, openLesson.id, startTime),
            });
            close();
          }}
          onClose={close}
        />
      )}

      {dialogOpen && (
        <GroupModal
          use={isAdding ? "add" : "open"}
          group={openGroup ?? null}
          times={items.groups.find((group) => group.id === openId) ?? null}
          settings={settings}
          timeZone={items.timeZone}
          onSave={saveDraft}
          onSaveTimes={(times) => {
            if (openId !== null) saveTimes(openId, times);
          }}
          onDelete={deleteOpenGroup}
          onClose={close}
          onScheduleSave={(next) => {
            if (openGroup === null) return;
            commitGroups(
              groups.map((group) =>
                group.id === openGroup.id ? { ...next, id: group.id } : group,
              ),
            );
          }}
          onCopyMessage={copyMessageFor}
          escapeCloses={reviewMessage === null}
        />
      )}

      {editorRoute.view === "template" && (
        <TemplateModal
          template={template ?? DEFAULT_TEMPLATE}
          onSave={(next) => {
            dispatch({
              type: "items/edit",
              items: { ...items, template: next },
            });
            close();
          }}
          onClose={close}
        />
      )}

      {remote !== null && sync.conflict !== null && (
        <ConflictDialog
          conflict={sync.conflict}
          items={items}
          onKeep={remote.keepMine}
          onUseSaved={() => {
            // The undo would send the planner from before the import over the
            // newer version she has just chosen to keep (review of batch 6.3,
            // I4). Taking the account's version ends the offer.
            setUndoMemory(null);
            dropOldCopies();
            remote.useSaved();
          }}
          onReload={() => {
            setUndoMemory(null);
            return remote.reload();
          }}
        />
      )}

      {reviewMessage !== null && (
        <ReviewModal
          message={reviewMessage}
          onClose={() => {
            setReviewMessage(null);
          }}
        />
      )}
    </>
  );
};
