import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ClearDataQuestion,
  DiscardQuestion,
  LoadFileQuestion,
  SignOutQuestion,
} from "./AccountQuestions";
import { AccountView } from "./AccountView";
import {
  backupQuestion,
  clearWords,
  csvQuestion,
  defaultsSavedText,
  groupsAndLessons,
  isFromBeforeDefaults,
} from "./account-questions";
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
} from "./account-state";
import { ConflictDialog } from "./ConflictDialog";
import { DefaultsForm } from "./DefaultsForm";
import { settingsOfDraft } from "./defaults-draft";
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
import { MessageTextForm } from "./MessageTextForm";
import { ImportUndo } from "./StorageError";
import { SyncIndicator, SyncNotice, syncText } from "./SyncIndicator";
import {
  clearedItems,
  itemsOfCsv,
  undoneImport,
  withSavedGroup,
} from "./planner-edits";
import { ReviewModal } from "./ReviewModal";
import type { SaveWords } from "./SavedLine";
import { SetupCard } from "./SetupCard";
import { countsLine, type BackupData } from "./backup";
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
import { importRefusal, messageRefusal } from "./limits";
import { backupFilename, downloadFile } from "./download";
import { DEFAULT_TEMPLATE, generateMonthlyPaymentMessage } from "./message";
import {
  todayIn,
  withGroupTimes,
  withLessonTime,
  withTimeZone,
  type GroupTimes,
} from "./lesson-times";
import { overridesOf } from "./schedule";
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
import { type DateKey, type Group, type MonthKey } from "./types";

/** A new id for a group or a lesson: a lower-case UUID (DM-7). */
const newId = (): string => crypto.randomUUID();

/** The planner as the counts line and the limit checks read it. */
const backupDataOf = (items: PlannerItems): BackupData => ({
  groupLessonPlannerData: screenGroupsOf(items),
  groupLessonPlannerSettings: items.settings,
  paymentTemplate: items.template,
});

/** What the page Account asks before it does it (batch 10.2). */
type Question =
  | { kind: "clear"; backupSaved: boolean }
  | { kind: "backup"; file: PlannerItems }
  | { kind: "csv"; file: Group[] }
  | { kind: "sign out" }
  /** She leaves with something typed; `then` is where she was going. */
  | { kind: "discard"; then: () => void };

/**
 * The application shell: the state, the handlers, and the three dialogs.
 *
 * Batch 2b.2 moved the pieces that only draw things into their own files —
 * `GroupList` with `GroupCard`, and `StorageError`. Batch 2b.10 then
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
    from: "backup" | "csv";
  } | null>(null);
  const undo =
    undoMemory !== null && undoMemory.elsewhere === elsewhere
      ? undoMemory
      : null;
  // The page Account (batch 10.2): what she typed there, its open question,
  // and how often the whole planner was replaced from it.
  const [account, setAccount] = useState(NOTHING_TYPED);
  const [question, setQuestion] = useState<Question | null>(null);
  const [replacements, setReplacements] = useState(0);
  // Which dialog is open is a route now, so a view has a URL and the Back
  // button closes what it opened — see `route.ts` for why the routes are in
  // the hash and what the index-based group link cannot promise.
  const { route: address, go, replace, close } = useHashRoute();
  // With something typed on Account the page stays when the address leaves it,
  // and the app asks (`routeToShow`).
  const { route, asksToDiscard } = routeToShow(address, hasTyped(account));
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
  // Her address as the planner opened with it. The session can end somewhere
  // else while the planner stays open (`RemoteGate`), and Account must still
  // open then: the backup is there, and it is what saves her unsaved work.
  const [email, setEmail] = useState(session.email);
  if (session.email !== null && session.email !== email) {
    setEmail(session.email);
  }
  /**
   * The payment message under review, by its group and month. The dialog shows
   * over that group only, and **Edit the text** leaves it set: back at the
   * group, by the button or the browser's Back, the message is made again with
   * the new text (batch 10.2).
   */
  const [review, setReview] = useState<{
    groupId: string;
    monthKey: MonthKey;
  } | null>(null);
  // The unload warning is the store's (batch 6.2): it warns while the screen
  // holds anything the server has not taken. The warning that the local
  // planner bound here went with that planner (batch 7.5).

  // `RemoteGate` shows the planner only after a sign-in, so there is always an
  // account here. The page keeps its own state only while she is on it.
  const showAccount = isOnAccount(route);
  if (!showAccount && (account !== NOTHING_TYPED || question !== null)) {
    setAccount(NOTHING_TYPED);
    setQuestion(null);
  }
  if (
    review !== null &&
    !showAccount &&
    !(route.view === "group" && route.id === review.groupId)
  ) {
    setReview(null);
  }
  const answered = withClearAnswered(account, unsaved);
  if (answered !== account) setAccount(answered);

  // The route of an editor that was closed because its copy got old
  // (`dropOldCopies`). `close` is the browser's Back, which changes the route
  // in a later task, and the editor must be gone at once. Every route is an
  // object of its own, so opening the same group again is another route.
  const [droppedRoute, setDroppedRoute] = useState<Route | null>(null);
  const editorRoute = route === droppedRoute ? MAIN : route;
  const isAdding = editorRoute.view === "newGroup";
  // The address of a group that is not there (deleted on another device, or
  // replaced by a file) shows the page behind it, as that of a lesson does.
  const openGroup =
    editorRoute.view === "group"
      ? (groups.find((group) => group.id === editorRoute.id) ?? null)
      : null;
  const openId = openGroup?.id ?? null;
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
  /** A dialog with an address of its own. */
  const editorOpen =
    dialogOpen || openLesson !== undefined || changingTimeZone || settingUp;
  // What she typed on Account is a copy too, and a question is about the
  // planner on screen. The browser's own question stopped the page, so nothing
  // could be drawn under it; this one does not.
  const editing = editorOpen || hasTyped(account) || question !== null;
  // A layout effect runs before any answer of the network can: a passive
  // one left a few milliseconds in which a load could still reach the
  // screen under the editor that had just opened (scoped review 2,
  // finding 2).
  useLayoutEffect(() => {
    remote?.setEditing(editing);
  }, [remote, editing]);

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
   * write its old copy on the new versions, a payment message with the old
   * prices, and on Account what she typed and an open question. In the same
   * render as the new values, so there is no moment
   * in which an old copy stands uncovered.
   */
  const dropOldCopies = () => {
    setReview(null);
    setAccount(NOTHING_TYPED);
    setQuestion(null);
    // A group that the loaded planner does not have shows no dialog any more,
    // and its address must go like that of an open editor.
    if (editorOpen || route.view === "group") setDroppedRoute(route);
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
   * (`withScreenGroups`). `times` are the participants and
   * usual times of groups in `next` (batch 8.7): the planned lessons from
   * today on follow them.
   */
  const commitGroups = (next: ScreenGroup[], times: GroupTimes[] = []) => {
    dispatch({
      type: "items/edit",
      items: withGroupTimes(
        withScreenGroups(items, next, newId),
        times,
        todayIn(new Date(), items.timeZone),
      ),
    });
  };

  /** A replacement of the whole planner: sent with `PUT /api/planner`. */
  const replaceItems = (next: PlannerItems) => {
    dispatch({ type: "items/replace", items: next });
  };

  /**
   * The form of a group. Her defaults stay as they are (batch 10.2): they are
   * set on the page Account, and until then the currency of the last saved
   * group became the default (DEF-026 was one case of it).
   */
  const saveDraft = (draft: GroupDraft) => {
    const id = openGroup?.id ?? newId();
    // Stay open on a new group: the dialog goes on to the calendar (batch
    // 8.7, the approved design). And replace the history entry rather than
    // pushing, so Back returns to the list instead of to the add form the
    // group was just created from.
    if (isAdding) replace({ view: "group", id });
    dispatch({
      type: "items/edit",
      items: withSavedGroup(
        items,
        { id, draft },
        todayIn(new Date(), items.timeZone),
        newId,
      ),
    });
  };

  /** People and times alone, from the setup and the last step of Add Group. */
  const saveTimes = (id: string, times: TimesDraft) => {
    commitGroups(groups, [timesOfDraft(id, times)]);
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

  /**
   * Reads a chosen file and opens its question. A file that the app refuses
   * has no question: she is told why, and nothing was touched.
   */
  const askAboutFile = (
    file: File,
    questionOf: (text: string) => Question,
    refusal: (reason: string) => string,
  ) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        setQuestion(
          questionOf(typeof reader.result === "string" ? reader.result : ""),
        );
      } catch (error) {
        window.alert(
          refusal(error instanceof Error ? error.message : String(error)),
        );
      }
    };
    reader.readAsText(file);
  };

  const askAboutBackup = (file: File) => {
    askAboutFile(
      file,
      (text) => {
        const { items: now } = latest.current;
        const restored = parsePlannerBackup(text, {
          timeZone: now.timeZone,
          newId,
        });
        const refused = importRefusal(
          { groups: screenGroupsOf(now), settings: now.settings },
          { groups: screenGroupsOf(restored), settings: restored.settings },
        );
        if (refused !== null) throw new Error(refused);
        return { kind: "backup", file: restored };
      },
      (reason) => reason,
    );
  };

  const askAboutCsv = (file: File) => {
    askAboutFile(
      file,
      (text) => {
        const { items: now } = latest.current;
        const parsed = deserializeCsv(text);
        const refused = importRefusal(
          { groups: screenGroupsOf(now), settings: now.settings },
          { groups: parsed.groups, settings: now.settings },
        );
        if (refused !== null) throw new Error(refused);
        // The dry run: what the tables cannot hold is refused here, and not
        // after her yes.
        itemsOfCsv(now, parsed.groups, newId);
        return { kind: "csv", file: parsed.groups };
      },
      (reason) => `Unable to load CSV: ${reason}`,
    );
  };

  /** What she answered yes to: the whole planner is another one now. */
  const replaceFromAccount = (next: PlannerItems) => {
    replaceItems(next);
    setQuestion(null);
    // A message under review was made from the groups that went.
    setReview(null);
    setReplacements((count) => count + 1);
  };

  // The undo is the planner that the question was about, in memory.
  const loadBackup = (file: PlannerItems) => {
    setUndoMemory({ items, elsewhere, from: "backup" });
    // The file has its own defaults and its own text.
    setAccount({
      ...NOTHING_TYPED,
      notice: isFromBeforeDefaults(file.settings) ? "older backup" : null,
    });
    replaceFromAccount(file);
  };

  const loadCsv = (file: Group[]) => {
    setUndoMemory({ items, elsewhere, from: "csv" });
    // Hers stay, and so does what she typed.
    setAccount({ ...account, notice: null });
    replaceFromAccount(itemsOfCsv(items, file, newId));
  };

  const undoImport = () => {
    if (undo === null) return;
    replaceItems(undoneImport(items, undo.items, undo.from, new Date()));
    setUndoMemory(null);
    setAccount(afterUndo(account, undo.from));
    setReview(null);
  };

  // DEF-013: the question names everything that goes, the text and the
  // defaults too. It says that there is no way back, so an offer to undo an
  // earlier import goes with it.
  const clearAllData = () => {
    setUndoMemory(null);
    setAccount({ ...NOTHING_TYPED, notice: "clearing" });
    replaceFromAccount(clearedItems(items));
  };

  /**
   * A way off Account that the app itself offers: with something typed it asks
   * first, and goes only then, so that "Keep editing" changes no history.
   */
  const leaveAccount = (then: () => void) => {
    if (hasTyped(account)) setQuestion({ kind: "discard", then });
    else then();
  };

  const backToPlanner = () => {
    // From a payment message the entry before this one is the group's dialog,
    // also when the message is over, and she asked for the planner.
    if (review === null && route.view !== "accountText") close();
    else replace(MAIN);
  };

  const addGroup = () => {
    if (!showAccount) {
      go({ view: "newGroup" });
      return;
    }
    leaveAccount(() => {
      // Closing the new group shows the planner, where the group is.
      replace(MAIN);
      go({ view: "newGroup" });
    });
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
    setReview({ groupId: openGroup.id, monthKey });
  };

  /**
   * Signing out, after her yes (RP-07 §4).
   *
   * The cost of the accidental version is real: on a borrowed or shared machine
   * she is locked out of her own planner until she can reach her Google account
   * again. The question says what is *not* lost, because the honest fear on
   * seeing it is that the data goes with it — and it does not: signed in, the
   * planner is saved in her account (batch 6.2).
   *
   * The page then loads again, without the hash: that is the one way back to
   * the sign-in screen (`RemoteGate` keeps her planner open otherwise, so a
   * session that ends elsewhere cannot drop her unsaved edits). An unsaved
   * edit makes the browser warn first.
   */
  const signOutNow = () => {
    setQuestion(null);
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

  const reviewed =
    review !== null && openGroup?.id === review.groupId ? review : null;
  const stored = { settings, template };
  // Beside the button that she pressed: how the save stands, and "saved" only
  // after the server took it.
  const savedWords = (pressed: boolean, words: string): SaveWords | null => {
    if (!pressed) return null;
    return unsaved
      ? { words: syncText(sync, unsaved), done: false }
      : { words, done: true };
  };
  const closeQuestion = () => {
    setQuestion(null);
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
        {/* First after the title. It is not an alert: nothing is waiting on
            her, so a screen reader reaches it by reading. */}
        <SyncIndicator sync={sync} unsaved={unsaved} />
        <button
          id="addGroupBtn"
          type="button"
          className="primary"
          onClick={addGroup}
        >
          + Add Group
        </button>
        <button
          type="button"
          className="account-button"
          data-testid="account-link"
          aria-current={showAccount ? "page" : undefined}
          onClick={() => {
            if (!showAccount) go({ view: "account" });
          }}
        >
          Account
        </button>
      </header>

      {undo !== null && <ImportUndo from={undo.from} onUndo={undoImport} />}
      <SyncNotice sync={sync} />

      {/* The page replaces the list rather than floating over it: it is a
          place she goes, not an interruption. */}
      {showAccount && (
        <AccountView
          email={email ?? ""}
          timeZone={items.timeZone}
          defaultsForm={
            <DefaultsForm
              draft={shownDefaults(account, stored)}
              saved={savedWords(
                account.defaultsSaved,
                defaultsSavedText(groups.length),
              )}
              onChange={(next) => {
                setAccount(withTypedDefaults(account, next, stored));
              }}
              onSave={() => {
                dispatch({
                  type: "items/edit",
                  items: {
                    ...items,
                    settings: settingsOfDraft(shownDefaults(account, stored)),
                  },
                });
                setAccount(afterDefaultsSaved(account));
              }}
            />
          }
          messageTextForm={
            <MessageTextForm
              text={shownText(account, stored)}
              saved={savedWords(account.textSaved, "Text saved")}
              startHere={route.view === "accountText"}
              onChange={(next) => {
                setAccount(withTypedText(account, next, stored));
              }}
              onSave={() => {
                dispatch({
                  type: "items/edit",
                  items: { ...items, template: shownText(account, stored) },
                });
                setAccount(afterTextSaved(account));
              }}
              onBackToMessage={
                review === null
                  ? null
                  : () => {
                      leaveAccount(close);
                    }
              }
            />
          }
          clear={
            account.notice === "clearing" || account.notice === "cleared"
              ? clearWords(account.notice === "cleared", sync)
              : null
          }
          olderBackup={account.notice === "older backup"}
          replacements={replacements}
          onBackToPlanner={() => {
            leaveAccount(backToPlanner);
          }}
          onChangeTimeZone={() => {
            go({ view: "timeZone" });
          }}
          onSaveBackup={exportBackup}
          onLoadBackup={askAboutBackup}
          onSaveCsv={exportCsv}
          onLoadCsv={askAboutCsv}
          onSignOut={() => {
            setQuestion({ kind: "sign out" });
          }}
          onClearAll={() => {
            setQuestion({ kind: "clear", backupSaved: false });
          }}
          onDeleteAccount={() => {
            setErasing(true);
          }}
        />
      )}
      {question?.kind === "clear" && (
        <ClearDataQuestion
          counts={groupsAndLessons(items)}
          backupSaved={question.backupSaved}
          onBackup={() => {
            exportBackup();
            setQuestion({ kind: "clear", backupSaved: true });
          }}
          onClear={clearAllData}
          onClose={closeQuestion}
        />
      )}
      {question?.kind === "backup" && (
        <LoadFileQuestion
          question={backupQuestion(items, question.file)}
          onReplace={() => {
            loadBackup(question.file);
          }}
          onClose={closeQuestion}
        />
      )}
      {question?.kind === "csv" && (
        <LoadFileQuestion
          question={csvQuestion(items, question.file)}
          onReplace={() => {
            loadCsv(question.file);
          }}
          onClose={closeQuestion}
        />
      )}
      {question?.kind === "sign out" && (
        <SignOutQuestion
          onSignOut={() => {
            // After her yes, so that staying signed in loses nothing.
            leaveAccount(signOutNow);
          }}
          onClose={closeQuestion}
        />
      )}
      {question?.kind === "discard" && (
        <DiscardQuestion
          onDiscard={() => {
            setAccount(NOTHING_TYPED);
            setQuestion(null);
            question.then();
          }}
          onKeep={closeQuestion}
        />
      )}
      {/* The browser's Back, or another address, has left the page already. */}
      {asksToDiscard && question === null && (
        <DiscardQuestion
          onDiscard={() => {
            setAccount(NOTHING_TYPED);
          }}
          onKeep={() => {
            go({ view: "account" });
          }}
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
          escapeCloses={reviewed === null}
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

      {reviewed !== null && openGroup !== null && (
        <ReviewModal
          message={generateMonthlyPaymentMessage(
            template ?? DEFAULT_TEMPLATE,
            overridesOf(openGroup),
            reviewed.monthKey,
            currencyOf(openGroup, settings),
          )}
          onEditText={() => {
            go({ view: "accountText" });
          }}
          onClose={() => {
            setReview(null);
          }}
        />
      )}
    </>
  );
};
