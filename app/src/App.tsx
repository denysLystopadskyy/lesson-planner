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
  shownDefaults,
  shownText,
  withClearAnswered,
  withTypedDefaults,
  withTypedText,
} from "./account-state";
import { nowIn } from "./calendar-lessons";
import {
  CalendarPage,
  type CalendarPanel,
  type FocusPoint,
} from "./CalendarPage";
import { routeOfShown, shownOf } from "./calendar-route";
import { keepView, lastView } from "./calendar-view";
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
import type { EditorHandle } from "./editor-handle";
import { GroupDatesPage } from "./GroupDatesPage";
import { GroupFormPage } from "./GroupFormPage";
import { GroupPage } from "./GroupPage";
import { DeleteGroupQuestion } from "./GroupQuestions";
import { GroupSetup } from "./GroupSetup";
import { GroupsPage } from "./GroupsPage";
import {
  addedLesson,
  changedTime,
  stepText,
  undoneStep,
  type LessonStep,
} from "./lesson-steps";
import type { GroupDraft } from "./GroupEditor";
import { openingMonth } from "./message-month";
import { MessageTextForm } from "./MessageTextForm";
import { NoGroups } from "./NoGroups";
import {
  drawnRoute,
  isPageThatEdits,
  keepsMonth,
  keepsReview,
  parentOf,
  placeOf,
  routeToShow,
  showsReview,
  type Place,
  type Review,
} from "./places";
import { PlacesBar } from "./PlacesBar";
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
import { chargedLessons, DEFAULT_TEMPLATE, paymentMessageOf } from "./message";
import { holds, inView, type Shown } from "./period";
import {
  todayIn,
  withGroupTimes,
  withTimeZone,
  type GroupTimes,
} from "./lesson-times";
import { monthLabel } from "./schedule";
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
import {
  groupsToSetUp,
  needsDetails,
  timesOfDraft,
  type TimesDraft,
} from "./times-draft";
import { usePageStart, type ReturnPoint } from "./use-page-start";
import { TimeZoneDialog } from "./TimeZoneDialog";
import { MAIN, formatRoute, type Route } from "./route";
import { type DateKey, type Group, type MonthKey } from "./types";
import { periodOf, type PeriodKind } from "../../shared/planner/amounts.ts";
import { withSigns } from "../../shared/planner/group-signs.ts";
import type { Id, TimeKey } from "../../shared/planner/types";

/** A new id for a group or a lesson: a lower-case UUID (DM-7). */
const newId = (): string => crypto.randomUUID();

/** The planner as the counts line and the limit checks read it. */
const backupDataOf = (items: PlannerItems): BackupData => ({
  groupLessonPlannerData: screenGroupsOf(items),
  groupLessonPlannerSettings: items.settings,
  paymentTemplate: items.template,
});

const GROUPS: Route = { view: "groups" };
const ACCOUNT: Route = { view: "account" };

/** What the app asks before it does it (batch 10.2, and 10.3 for a group). */
type Question =
  | { kind: "clear"; backupSaved: boolean }
  | { kind: "backup"; file: PlannerItems }
  | { kind: "csv"; file: Group[] }
  | { kind: "sign out" }
  /**
   * She leaves with something typed; `then` is where she was going. `left`: the
   * browser's Back has left the page since she was asked.
   */
  | { kind: "discard"; then: (left: boolean) => void }
  | { kind: "delete group"; id: string };

/**
 * The application shell: which page and which question is open, and the
 * handlers. Batch 2b.10 moved the data out into `store.ts`; each handler here
 * reads it through a hook and dispatches one action.
 *
 * **Three places and their pages** (batch 10.3). The address says which page is
 * open. `places.ts` says what the address means, and which page stays while
 * something typed would go.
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
  // The form, the dates or the message that is open (batch 10.3). What she
  // typed is its own state, so the app asks it at the moment she leaves.
  const editor = useRef<EditorHandle>(null);
  /** The page that she typed on, when the browser's Back has left it. */
  const [held, setHeld] = useState<Route | null>(null);
  // Which page is open is a route, so each page has a URL and the browser's
  // Back leads to the page before — see `route.ts` for why it is in the hash.
  const {
    route: address,
    go,
    replace,
    close,
    closeTo,
    swap,
  } = useHashRoute(() => {
    setHeld(editor.current?.hasTyped() === true ? route : null);
  });
  // With something typed the page stays when the address leaves it, and the app
  // asks (`routeToShow`).
  const { route, asksToDiscard } = routeToShow(
    address,
    hasTyped(account) ? ACCOUNT : held,
  );
  // Forward leads to the address of the held page again. Then nothing holds it:
  // it is an open page like any other.
  if (held !== null && !asksToDiscard) setHeld(null);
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
    // A window that stays visible all night is never hidden (DEF-037).
    window.addEventListener("focus", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  // The calendar (batch 10.4). The address says the period, and `#/` is the
  // view that she used last, on today (`calendar-route.ts`).
  const [view, setView] = useState<PeriodKind>(() =>
    lastView(() => window.localStorage),
  );
  // The last period that she looked at, when it is not the one of today. While
  // a lesson is open or she is on another place, the address is that page's.
  // It is set during render, from the route, as React advises for state that
  // follows props; the main route clears it.
  const [remembered, setRemembered] = useState<Route | null>(null);
  const isPeriod = shownOf(route, view, today) !== null;
  if (route.view === "main") {
    if (remembered !== null) setRemembered(null);
  } else if (isPeriod && route !== remembered) setRemembered(route);
  /** The groups that **Show** hides. They come back when the page loads again. */
  const [hidden, setHidden] = useState<ReadonlySet<Id>>(new Set());
  /** What is open beside the calendar, for the address that it was opened on. */
  const [openPanel, setOpenPanel] = useState<{
    panel: CalendarPanel;
    on: string;
  } | null>(null);
  const isPanelHere = openPanel?.on === formatRoute(route);
  if (openPanel !== null && !isPanelHere) setOpenPanel(null);
  const panel = isPanelHere ? openPanel.panel : null;
  /** The day that she chose in the month on a phone, or that her step was about. */
  const [chosenDay, setChosenDay] = useState<DateKey | null>(null);
  /**
   * The step that the bar takes back. It ends with the next edit, and with a
   * load from another device, as the undo of an import does (DEF-062).
   */
  const [stepMemory, setStepMemory] = useState<{
    step: LessonStep;
    elsewhere: number;
  } | null>(null);
  const [focusAfterStep, setFocusAfterStep] = useState<FocusPoint | null>(null);
  /** **Enter it**: the groups after this one, and how many there are in all. */
  const [numbersToEnter, setNumbersToEnter] = useState<{
    rest: readonly Id[];
    total: number;
  } | null>(null);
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
   * over the page that it was opened from, and **Edit the text** leaves it set:
   * back there, by the button or the browser's Back, the message is made again
   * with the new text (batch 10.2).
   */
  const [review, setReview] = useState<Review | null>(null);
  /**
   * The month that she chose on Groups, or null for the one of the day
   * (`openingMonth`). Today changes only when she comes back to the tab, so a
   * month that she did not choose never changes while she looks at it.
   */
  const [chosenMonth, setChosenMonth] = useState<MonthKey | null>(null);
  // The unload warning is the store's (batch 6.2): it warns while the screen
  // holds anything the server has not taken. The warning that the local
  // planner bound here went with that planner (batch 7.5).

  // The route of an editor that was closed because its copy got old
  // (`dropOldCopies`). `close` is the browser's Back, which changes the route
  // in a later task, and the editor must be gone at once. Every route is an
  // object of its own, so opening the same page again is another route.
  const [droppedRoute, setDroppedRoute] = useState<Route | null>(null);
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
  /** What is on the screen. A group that is gone shows Groups. */
  const shown = drawnRoute(route === droppedRoute ? parentOf(route) : route, {
    hasGroup: (id) => groups.some((group) => group.id === id),
    settingUp: route === setupRoute,
  });
  const place = placeOf(shown);

  // `RemoteGate` shows the planner only after a sign-in, so there is always an
  // account here. A page keeps its own state and its question only while she is
  // on it.
  const showAccount = place === "account";
  if (!showAccount && account !== NOTHING_TYPED) setAccount(NOTHING_TYPED);
  const asksAboutAccount =
    question !== null &&
    question.kind !== "discard" &&
    question.kind !== "delete group";
  if (
    (!showAccount && asksAboutAccount) ||
    (question?.kind === "delete group" &&
      !(shown.view === "group" && shown.id === question.id))
  ) {
    setQuestion(null);
  }
  if (review !== null && !keepsReview(shown, review)) setReview(null);
  if (chosenMonth !== null && !keepsMonth(shown, review)) setChosenMonth(null);
  const answered = withClearAnswered(account, unsaved);
  if (answered !== account) setAccount(answered);

  /** The group that the page is about. */
  const openGroup =
    "id" in shown
      ? (groups.find((group) => group.id === shown.id) ?? null)
      : null;
  const timesOf = (id: string): GroupTimes | null =>
    items.groups.find((group) => group.id === id) ?? null;
  const changingTimeZone = shown.view === "timeZone";
  const reviewed =
    review !== null && showsReview(shown, review) ? review : null;
  const reviewedGroup =
    groups.find((group) => group.id === reviewed?.groupId) ?? null;
  const reviewedItem = items.groups.find(
    (group) => group.id === reviewed?.groupId,
  );
  // The address of a lesson that is not there shows the calendar.
  const openLesson =
    shown.view === "lesson"
      ? (items.lessons.find((lesson) => lesson.id === shown.id) ?? null)
      : null;
  /** The period on the calendar. A lesson that is open is always in it. */
  const shownPeriod = ((): Shown => {
    const last = shownOf(isPeriod ? route : (remembered ?? MAIN), view, today);
    const period = last ?? { kind: view, date: today };
    return openLesson === null ||
      holds(periodOf(period.kind, period.date), openLesson.localDate)
      ? period
      : { kind: period.kind, date: openLesson.localDate };
  })();
  const undoText =
    stepMemory !== null && stepMemory.elsewhere === elsewhere
      ? stepText(items, stepMemory.step)
      : null;
  // An open editor holds a copy of what it edits, so no load may replace the
  // screen under it (final review of 8.6b, finding 1): its Done is sent on
  // the versions it was opened on, and a change made on another device
  // meanwhile comes back as a conflict, never as a silent overwrite.
  const editorOpen =
    isPageThatEdits(shown) || openLesson !== null || changingTimeZone;
  // What she typed on Account is a copy too, and so is a payment message under
  // review (DEF-067). A question is about the planner on screen. The browser's
  // own question stopped the page, so nothing could be drawn under it; this one
  // does not.
  const editing =
    editorOpen ||
    panel !== null ||
    hasTyped(account) ||
    question !== null ||
    reviewedGroup !== null;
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
   * in which an old copy stands uncovered. The page of a group holds no copy,
   * so it stays.
   */
  const dropOldCopies = () => {
    setReview(null);
    setAccount(NOTHING_TYPED);
    setQuestion(null);
    setOpenPanel(null);
    setStepMemory(null);
    // When the browser's Back has left the editor already, the address is where
    // she was going, and nothing has to be closed.
    if (held !== null) setHeld(null);
    else if (editorOpen) setDroppedRoute(route);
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
   * Every edit goes through here. `step` is what the bar with **Undo** can take
   * back; any other edit ends the offer.
   */
  const edit = (next: PlannerItems, step: LessonStep | null = null) => {
    dispatch({ type: "items/edit", items: next });
    setStepMemory(step === null ? null : { step, elsewhere });
  };

  /**
   * An edit of the groups on screen, as the items to save (batch 8.6b): a
   * lesson is matched by its group and day, so a kept day keeps its lesson
   * (`withScreenGroups`). `times` are the participants and
   * usual times of groups in `next` (batch 8.7): the planned lessons from
   * today on follow them.
   */
  const commitGroups = (next: ScreenGroup[], times: GroupTimes[] = []) => {
    edit(
      withGroupTimes(
        withScreenGroups(items, next, newId),
        times,
        todayIn(new Date(), items.timeZone),
      ),
    );
  };

  /** A replacement of the whole planner: sent with `PUT /api/planner`. */
  const replaceItems = (next: PlannerItems) => {
    dispatch({ type: "items/replace", items: next });
    setStepMemory(null);
  };

  /**
   * The form of a group. Her defaults stay as they are (batch 10.2): they are
   * set on the page Account, and until then the currency of the last saved
   * group became the default (DEF-026 was one case of it).
   */
  const saveDraft = (id: string, draft: GroupDraft) => {
    edit(
      withSavedGroup(
        items,
        { id, draft },
        todayIn(new Date(), items.timeZone),
        newId,
      ),
    );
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
   * A way off a page that the app itself offers: with something typed it asks
   * first, and goes only then, so that "Keep editing" changes no history.
   */
  const leave = (then: (left: boolean) => void) => {
    const goNow = (left: boolean) => {
      editor.current?.letGo();
      if (left) setHeld(null);
      then(left);
    };
    if (hasTyped(account) || editor.current?.hasTyped() === true) {
      setQuestion({ kind: "discard", then: goNow });
    } else goNow(false);
  };

  /** To the page before. When Back has led there already, it is done. */
  const leaveBack = () => {
    leave((left) => {
      if (!left) close();
    });
  };

  /** **Keep editing**: also the address is the one of the page again. */
  const keepEditing = () => {
    setQuestion(null);
    if (asksToDiscard) go(route);
    setHeld(null);
  };

  /** The row that she left Groups by, for the way back. */
  const [returnTo, setReturnTo] = useState<ReturnPoint | null>(null);
  if (place !== "groups" && returnTo !== null) setReturnTo(null);

  /** From a row of Groups to another page. */
  const goFromRow = (
    next: Route & { id: string },
    part: ReturnPoint["part"],
  ) => {
    setReturnTo({ scroll: window.scrollY, groupId: next.id, part });
    go(next);
  };

  const openPlace = (next: Place) => {
    // A tap on the place whose first page is open leads to its top.
    if (next === place && (place !== "groups" || shown.view === "groups")) {
      window.scrollTo(0, 0);
      return;
    }
    leave(() => {
      if (next === "groups") go(GROUPS);
      else if (next === "account") go(ACCOUNT);
      // The period that she looked at, when it is not the one of today.
      else go(remembered ?? MAIN);
    });
  };

  /** Runs at once, or after her yes when something is typed. */
  const guarded = (then: () => void) => {
    leave((left) => {
      if (left) setOpenPanel(null);
      then();
    });
  };

  /**
   * Another period, or the same one in another view. The address of a period
   * without today is its own; with today it is `#/`, and then the view is state.
   */
  const showPeriod = (next: Shown, how: typeof go) => {
    setOpenPanel(null);
    setChosenDay(null);
    setView(next.kind);
    const target = routeOfShown(next, today);
    if (formatRoute(target) !== formatRoute(route)) how(target);
  };

  const openLessonPanel = (id: Id) => {
    guarded(() => {
      const target: Route = { view: "lesson", id };
      // One panel after another is one entry of the history.
      if (route.view === "lesson") replace(target);
      else go(target);
    });
  };

  const closeCalendarPanel = () => {
    if (openLesson === null) setOpenPanel(null);
    else {
      setChosenDay(openLesson.localDate);
      closeTo(routeOfShown(shownPeriod, today));
    }
  };

  /** Adds a lesson, or says why not. */
  const addLesson = (groupId: Id, date: DateKey): string | null => {
    const id = newId();
    const result = addedLesson(items, { groupId, date, id }, new Date());
    if ("refused" in result) return result.refused;
    edit(result.items, result.step);
    // She must see it, also when **Show** hides its group.
    if (hidden.has(groupId)) {
      setHidden(new Set([...hidden].filter((other) => other !== groupId)));
    }
    showPeriod({ kind: shownPeriod.kind, date }, go);
    setChosenDay(date);
    setFocusAfterStep({ kind: "lesson", id });
    return null;
  };

  const saveLessonTime = (id: Id, to: TimeKey | null) => {
    const result = changedTime(items, id, to);
    if (result !== null) edit(result.items, result.step);
    setFocusAfterStep({ kind: "lesson", id });
    closeCalendarPanel();
  };

  const undoLastStep = () => {
    if (stepMemory === null) return;
    const { step } = stepMemory;
    const lesson = items.lessons.find(({ id }) => id === step.lessonId);
    const before = undoneStep(items, step, new Date());
    if (lesson === undefined || before === null) {
      setStepMemory(null);
      return;
    }
    edit(before);
    // Where it happened, so that she sees what went or came back.
    const date = lesson.localDate;
    showPeriod(
      holds(periodOf(shownPeriod.kind, shownPeriod.date), date)
        ? shownPeriod
        : { kind: shownPeriod.kind, date },
      // The address of its lesson goes: the lesson can be gone.
      openLesson === null ? go : swap,
    );
    setChosenDay(date);
    setFocusAfterStep(
      step.kind === "time"
        ? { kind: "lesson", id: lesson.id }
        : { kind: "add" },
    );
  };

  /** **Enter it**: one group after another, and then back to the calendar. */
  const enterNumbers = (ids: readonly Id[]) => {
    const [first, ...rest] = ids;
    if (first === undefined) return;
    setNumbersToEnter({ rest, total: ids.length });
    go({ view: "groupDetails", id: first });
  };
  if (numbersToEnter !== null && shown.view !== "groupDetails") {
    setNumbersToEnter(null);
  }

  /** From the head of a page: the way back leads to its top. */
  const goFromHead = (next: Route) => {
    setReturnTo(null);
    go(next);
  };

  const addGroup = () => {
    goFromHead({ view: "newGroup" });
  };

  /**
   * The group that Add Group has just made. Its dates and its details are the
   * next steps, and after them she is where she started.
   */
  const [addedId, setAddedId] = useState<string | null>(null);
  const isNextStep =
    addedId !== null &&
    (shown.view === "groupDates" || shown.view === "groupDetails") &&
    shown.id === addedId;
  if (addedId !== null && !isNextStep) setAddedId(null);

  const copyMessageFor = (next: Review) => {
    const group = groups.find(({ id }) => id === next.groupId);
    if (group === undefined) return;
    // A currency the amount cannot be formatted with gets no message, and she
    // is told why instead of nothing happening (DEF-045).
    const refused = messageRefusal(group.name, currencyOf(group, settings));
    if (refused !== null) {
      window.alert(refused);
      return;
    }
    setReview(next);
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

  const deleteGroup = (id: string) => {
    setQuestion(null);
    commitGroups(groups.filter((group) => group.id !== id));
    close();
  };

  // A page that is new on the screen starts at its top, and the focus goes with
  // it. The week, a lesson and the time zone are on a page that stays.
  const main = useRef<HTMLElement>(null);
  usePageStart(
    place === "groups" ? formatRoute(shown) : place,
    main,
    shown.view === "groups" ? returnTo : null,
  );

  /** How many lessons the payment message of a month counts (batch 10.4). */
  const chargedIn = (groupId: Id, month: MonthKey): number =>
    chargedLessons(items.lessons, groupId, month).length;
  const signs = withSigns(items.groups);
  const signOf = (id: Id) => signs.find((group) => group.id === id) ?? null;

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
        <PlacesBar current={place} onOpen={openPlace} />
      </header>

      {/* Not over a page that edits: its copy is of the imported planner, and
          its Save would write it over the one that Undo brings back. */}
      {undo !== null &&
        !isPageThatEdits(shown) &&
        openLesson === null &&
        panel === null && <ImportUndo from={undo.from} onUndo={undoImport} />}
      <SyncNotice sync={sync} />

      <main ref={main}>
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
                  edit({
                    ...items,
                    settings: settingsOfDraft(shownDefaults(account, stored)),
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
                  edit({ ...items, template: shownText(account, stored) });
                  setAccount(afterTextSaved(account));
                }}
                onBackToMessage={review === null ? null : leaveBack}
              />
            }
            clear={
              account.notice === "clearing" || account.notice === "cleared"
                ? clearWords(account.notice === "cleared", sync)
                : null
            }
            olderBackup={account.notice === "older backup"}
            replacements={replacements}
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
        {place === "calendar" &&
          (groups.length > 0 ? (
            <CalendarPage
              ref={editor}
              items={items}
              shown={shownPeriod}
              today={today}
              getNow={() => nowIn(new Date(), items.timeZone)}
              hidden={hidden}
              panel={panel}
              openLesson={openLesson}
              isUnderQuestion={question !== null || asksToDiscard}
              undoText={undoText}
              focusAfterStep={focusAfterStep}
              onFocused={() => {
                setFocusAfterStep(null);
              }}
              chosenDay={chosenDay}
              onChooseDay={setChosenDay}
              onShow={(next) => {
                guarded(() => {
                  showPeriod(next, go);
                });
              }}
              onToday={() => {
                guarded(() => {
                  showPeriod({ kind: shownPeriod.kind, date: today }, go);
                });
              }}
              onView={(kind) => {
                guarded(() => {
                  keepView(() => window.localStorage, kind);
                  showPeriod(inView(kind, shownPeriod, today), swap);
                });
              }}
              onHidden={setHidden}
              onOpenLesson={openLessonPanel}
              onOpenPanel={(next) => {
                guarded(() => {
                  if (openLesson === null) {
                    setOpenPanel({ panel: next, on: formatRoute(route) });
                    return;
                  }
                  // A lesson has an address of its own, and the panel belongs
                  // to the one of the period.
                  const on = routeOfShown(shownPeriod, today);
                  swap(on);
                  setOpenPanel({ panel: next, on: formatRoute(on) });
                });
              }}
              onClose={() => {
                guarded(closeCalendarPanel);
              }}
              onAdd={addLesson}
              onSaveTime={saveLessonTime}
              onOpenGroup={(id) => {
                go({ view: "group", id });
              }}
              onEnterNumbers={(ids) => {
                guarded(() => {
                  enterNumbers(ids);
                });
              }}
              onCopyMessage={(groupId, monthKey) => {
                copyMessageFor({ groupId, monthKey, from: "calendar" });
              }}
              onUndo={() => {
                guarded(undoLastStep);
              }}
              onCloseUndo={() => {
                setStepMemory(null);
              }}
              leave={guarded}
            />
          ) : (
            <NoGroups onAdd={addGroup}>
              Your lessons show here when you have a group.
            </NoGroups>
          ))}
        {shown.view === "groups" && (
          <GroupsPage
            groups={groups}
            timesOf={timesOf}
            signOf={signOf}
            chargedIn={chargedIn}
            needsDetails={(id) =>
              setupGroups.some(
                (group) => group.id === id && needsDetails(group, today),
              )
            }
            settings={settings}
            month={chosenMonth ?? openingMonth(today)}
            today={today}
            onMonth={setChosenMonth}
            onAdd={addGroup}
            onOpen={(id) => {
              goFromRow({ view: "group", id }, "name");
            }}
            onCopyMessage={(groupId) => {
              copyMessageFor({
                groupId,
                monthKey: chosenMonth ?? openingMonth(today),
                from: "groups",
              });
            }}
            onOpenDates={(id) => {
              const month = chosenMonth ?? openingMonth(today);
              goFromRow({ view: "groupDates", id, month }, "action");
            }}
            onEnterDetails={(id) => {
              goFromRow({ view: "groupDetails", id }, "details");
            }}
          >
            {toSetUp > 0 && (
              <SetupCard
                toGo={toSetUp}
                onStart={() => {
                  goFromHead({ view: "setup" });
                }}
              />
            )}
          </GroupsPage>
        )}
        {shown.view === "group" && openGroup !== null && (
          <GroupPage
            group={openGroup}
            times={timesOf(openGroup.id)}
            sign={signOf(openGroup.id)}
            chargedIn={(month) => chargedIn(openGroup.id, month)}
            settings={settings}
            today={today}
            onAllGroups={close}
            onEdit={() => {
              go({ view: "groupEdit", id: openGroup.id });
            }}
            onOpenDates={(month) => {
              go({ view: "groupDates", id: openGroup.id, month });
            }}
            onCopyMessage={(monthKey) => {
              copyMessageFor({
                groupId: openGroup.id,
                monthKey,
                from: "group",
              });
            }}
            onDelete={() => {
              setQuestion({ kind: "delete group", id: openGroup.id });
            }}
          />
        )}
        {shown.view === "newGroup" && (
          <GroupFormPage
            ref={editor}
            use="new"
            group={null}
            times={null}
            settings={settings}
            timeZone={items.timeZone}
            today={today}
            onSave={(draft) => {
              const id = newId();
              saveDraft(id, draft);
              setAddedId(id);
              // Its dates take the place of the form, so Back returns to where
              // she started and not to the form of a group that is there now.
              replace({ view: "groupDates", id, month: null });
            }}
            onLeave={leaveBack}
          />
        )}
        {(shown.view === "groupEdit" || shown.view === "groupDetails") &&
          openGroup !== null && (
            <GroupFormPage
              key={formatRoute(shown)}
              ref={editor}
              use={shown.view === "groupEdit" ? "edit" : "details"}
              group={openGroup}
              times={timesOf(openGroup.id)}
              settings={settings}
              timeZone={items.timeZone}
              today={today}
              signs={signs}
              {...(numbersToEnter !== null &&
                numbersToEnter.total > 1 && {
                  progress: {
                    position: numbersToEnter.total - numbersToEnter.rest.length,
                    total: numbersToEnter.total,
                  },
                })}
              onSave={(draft) => {
                if (shown.view === "groupEdit") saveDraft(openGroup.id, draft);
                else saveTimes(openGroup.id, draft.times);
                const [next, ...rest] = numbersToEnter?.rest ?? [];
                if (next === undefined) close();
                else {
                  setNumbersToEnter({
                    rest,
                    total: numbersToEnter?.total ?? 1,
                  });
                  replace({ view: "groupDetails", id: next });
                }
              }}
              onLeave={leaveBack}
            />
          )}
        {shown.view === "groupDates" && openGroup !== null && (
          <GroupDatesPage
            key={formatRoute(shown)}
            ref={editor}
            group={openGroup}
            settings={settings}
            month={shown.month}
            getToday={() => todayIn(new Date(), items.timeZone)}
            onSave={(next) => {
              commitGroups(
                groups.map((group) =>
                  group.id === openGroup.id ? { ...next, id: group.id } : group,
                ),
              );
              if (isNextStep) {
                setReturnTo({
                  scroll: 0,
                  groupId: openGroup.id,
                  part: "name",
                });
                replace({ view: "groupDetails", id: openGroup.id });
              } else close();
            }}
            onLeave={leaveBack}
          />
        )}
        {shown.view === "setup" && (
          <GroupSetup
            ref={editor}
            groups={groups}
            setupGroups={setupGroups}
            today={today}
            settings={settings}
            timeZone={items.timeZone}
            onSave={saveTimes}
            onSkip={(next) => {
              leave((left) => {
                if (!left) next();
              });
            }}
            onClose={close}
          />
        )}
      </main>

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
            leave(signOutNow);
          }}
          onClose={closeQuestion}
        />
      )}
      {question?.kind === "delete group" && openGroup !== null && (
        <DeleteGroupQuestion
          name={openGroup.name}
          lessons={openGroup.dates.length}
          onDelete={() => {
            deleteGroup(question.id);
          }}
          onClose={closeQuestion}
        />
      )}
      {question?.kind === "discard" && (
        <DiscardQuestion
          about={shown.view === "groupDates" ? "dates" : "text"}
          onDiscard={() => {
            setAccount(NOTHING_TYPED);
            setQuestion(null);
            question.then(asksToDiscard);
          }}
          onKeep={keepEditing}
        />
      )}
      {/* The browser's Back, or another address, has left the page already. */}
      {asksToDiscard && question === null && (
        <DiscardQuestion
          about={shown.view === "groupDates" ? "dates" : "text"}
          onDiscard={() => {
            setAccount(NOTHING_TYPED);
            setOpenPanel(null);
            setHeld(null);
          }}
          onKeep={keepEditing}
        />
      )}
      {changingTimeZone && (
        <TimeZoneDialog
          timeZone={items.timeZone}
          onSave={(timeZone) => {
            const at = new Date();
            setNow(at);
            edit(withTimeZone(items, timeZone, at));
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
            setStepMemory(null);
            return remote.reload();
          }}
        />
      )}

      {reviewed !== null &&
        reviewedGroup !== null &&
        reviewedItem !== undefined && (
          <ReviewModal
            // It keeps its text for itself: another message is another one.
            key={`${reviewed.groupId} ${reviewed.monthKey}`}
            ref={editor}
            about={`${reviewedGroup.name}, ${monthLabel(reviewed.monthKey)}`}
            message={paymentMessageOf(
              template ?? DEFAULT_TEMPLATE,
              reviewedItem,
              items.lessons,
              reviewed.monthKey,
            )}
            isAskedByPage={asksToDiscard}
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
