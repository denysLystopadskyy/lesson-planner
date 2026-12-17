import { useEffect, useState } from "react";
import { AccountView } from "./AccountView";
import { ConflictDialog } from "./ConflictDialog";
import { EraseAccountDialog } from "./EraseAccountDialog";
import { deleteAllDocuments, withToken } from "./documents-api";
import { eraseAccount } from "./erase-account";
import {
  deleteAuthUser,
  getAccessToken,
  signInWithGoogle,
  signOut,
  useSession,
} from "./auth-client";
import { CalendarIcon } from "./icons";
import { GroupList } from "./GroupList";
import { GroupModal, type GroupDraft } from "./GroupModal";
import {
  ImportUndo,
  StorageError,
  StorageRepairs,
  WriteError,
} from "./StorageError";
import { SyncIndicator, SyncNotice } from "./SyncIndicator";
import { Toolbar } from "./Toolbar";
import { ReviewModal } from "./ReviewModal";
import { TemplateModal } from "./TemplateModal";
import {
  backupAge,
  countsLine,
  createBackup,
  parseBackup,
  serializeBackup,
  type BackupData,
} from "./backup";
import { deserializeCsv, serializeCsv } from "./csv";
import { backupFilename, downloadFile } from "./download";
import { DEFAULT_TEMPLATE, generateMonthlyPaymentMessage } from "./message";
import { cascadeDefaultPrice, overridesOf, pad } from "./schedule";
import {
  currencyOf,
  hasSnapshot,
  loadLastBackupAt,
  restoreSnapshot,
  saveLastBackupAt,
  snapshotBeforeImport,
} from "./storage";
import {
  useGroups,
  useLoadError,
  useLoadRepairs,
  useWriteError,
  usePlannerDispatch,
  useRemoteControls,
  useSettings,
  useSync,
  useTemplate,
} from "./StoreProvider";
import { useHashRoute } from "./useHashRoute";
import { WeekView } from "./WeekView";
import { dateKeyOf, mondayOf } from "./week";
import { MAIN } from "./route";
import type { DateKey, MonthKey } from "./types";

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
  const settings = useSettings();
  const template = useTemplate();
  const loadError = useLoadError();
  const loadRepairs = useLoadRepairs();
  const writeError = useWriteError();
  const dispatch = usePlannerDispatch();
  // Remote mode (batch 6.2): the planner lives in her account, and nothing of
  // it may be written to `localStorage` — not the backup stamp, not an import
  // snapshot. `remote` is null in local mode.
  const remote = useRemoteControls();
  const isRemote = remote !== null;
  const sync = useSync();
  // Read once. Only this component writes it, so it cannot go stale underneath
  // us, and re-reading storage on every render would be work for nothing.
  const [lastBackupAt, setLastBackupAt] = useState<Date | null>(() =>
    loadLastBackupAt(),
  );
  // The stamp of the snapshot taken before the last import, while undoing it is
  // still offered. Cleared once used, so the offer cannot outlive the data.
  // The "Delete my account and data" confirmation is open (batch 6.5).
  const [erasing, setErasing] = useState(false);
  const [undoStamp, setUndoStamp] = useState<string | null>(null);
  // Remote mode's undo (batch 6.3): the planner as it was before the last
  // import, **in memory** for this page's life. Nothing of it reaches
  // `localStorage` — remote mode writes no planner key — and an empty planner
  // is a planner like any other, so Undo works on one (DEF-029). Local mode
  // keeps the snapshot keys above, unchanged.
  const [undoMemory, setUndoMemory] = useState<BackupData | null>(null);
  // Which dialog is open is a route now, so a view has a URL and the Back
  // button closes what it opened — see `route.ts` for why the routes are in
  // the hash and what the index-based group link cannot promise.
  const { route, go, replace, close } = useHashRoute();
  // Today's date, read again whenever the page becomes visible: a tab left open
  // overnight must show the new day, not the day it was opened.
  const [today, setToday] = useState<DateKey>(() => dateKeyOf(new Date()));
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") {
        setToday(dateKeyOf(new Date()));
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
  // The unload warning. Bound only while there is something to lose, exactly
  // as the legacy app binds it. Local mode only: in remote mode the store warns
  // while the screen holds anything the server has not taken, and stays quiet
  // once it has — the planner is safe in her account (batch 6.2).
  useEffect(() => {
    if (isRemote || groups.length === 0) return;
    const warn = (event: BeforeUnloadEvent) => {
      // `preventDefault()` alone, without the deprecated `returnValue` the
      // legacy app also assigns. Every current browser ignores the custom
      // string and shows its own wording, so the two behave identically on
      // screen and the deprecated property buys nothing.
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
    };
  }, [isRemote, groups.length]);

  // Signed out, `#/account` is not a place: the planner renders instead, the
  // way every other unrecognised hash does. `route.ts` already falls through to
  // the main screen for anything it cannot read; this is the same rule one
  // level up, where the route is real but the session is not.
  const showAccount =
    route.view === "account" && session.isSignedIn && session.email !== null;

  const isAdding = route.view === "newGroup";
  const openIndex = route.view === "group" ? route.index : null;
  const dialogOpen = isAdding || openIndex !== null;
  // `?? null` because noUncheckedIndexedAccess makes an index access
  // `Group | undefined`, and an out-of-range index is a real possibility while
  // group identity is still the array position.
  const openGroup = openIndex !== null ? (groups[openIndex] ?? null) : null;

  const saveDraft = (draft: GroupDraft) => {
    const price = Number(draft.price) || 0;
    const next = [...groups];

    if (isAdding) {
      next.push({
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
      // Stay open on the new group, as the legacy app does — and replace the
      // history entry rather than pushing, so Back returns to the list instead
      // of to the add form the group was just created from.
      replace({ view: "group", index: next.length - 1 });
    } else if (openIndex !== null) {
      const existing = next[openIndex];
      if (existing !== undefined) {
        const now = new Date();
        const currentMonthKey = `${String(now.getFullYear())}-${pad(now.getMonth() + 1)}`;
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

    dispatch({
      type: "groups/commit",
      groups: next,
      ...(draft.currency === previousCurrency
        ? {}
        : { settings: { defaultCurrency: draft.currency } }),
    });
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

  const currentBackupData = (): BackupData => ({
    groupLessonPlannerData: groups,
    groupLessonPlannerSettings: settings,
    paymentTemplate: template,
  });

  const exportBackup = () => {
    // No "nothing to export" guard, unlike the CSV. An empty planner is a
    // legitimate thing to back up — it is exactly the state after a mistaken
    // "Clear all data", and the moment she most wants a file.
    const now = new Date();
    const backup = createBackup(
      currentBackupData(),
      now,
      window.location.origin,
    );
    downloadFile(
      serializeBackup(backup),
      backupFilename(now),
      "application/json",
    );
    // Recorded only after the download is handed to the browser. Claiming a
    // backup that never happened is worse than claiming none. Not in remote
    // mode: the stamp is a planner key, and the reminder it feeds is hidden.
    if (isRemote) return;
    saveLastBackupAt(now);
    setLastBackupAt(now);
  };

  /** The both-sides preview from RP-07 §3 step 5.2, as one confirm. */
  const importPreview = (incoming: BackupData): string => {
    const here = countsLine(currentBackupData());
    const there = countsLine(incoming);
    return [
      "Replace everything in this planner with the backup file?",
      "",
      `Now:  ${here}`,
      `File: ${there}`,
      "",
      ...(isRemote
        ? [
            "This replaces the planner in your account: all groups, settings and the payment template.",
            "You can undo it straight afterwards, until you close this page. Save a backup first if you may want it back later.",
          ]
        : [
            "This replaces all groups, settings and the payment template.",
            "You can undo it straight afterwards.",
          ]),
    ].join("\n");
  };

  const importBackup = (file: File, input: HTMLInputElement) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === "string" ? reader.result : "";
        const backup = parseBackup(text);
        // The dry run: nothing has been written at this point, and saying no
        // leaves the planner exactly as it was.
        if (!window.confirm(importPreview(backup.data))) return;
        // Local mode: the snapshot is three `localStorage` keys. Remote mode
        // must not write those, so its undo is the previous state, in memory.
        const stamp = isRemote ? null : snapshotBeforeImport(new Date());
        setUndoMemory(isRemote ? currentBackupData() : null);
        dispatch({
          type: "backup/restore",
          groups: backup.data.groupLessonPlannerData,
          settings: backup.data.groupLessonPlannerSettings,
          template: backup.data.paymentTemplate,
        });
        // Offered only when there is something to put back. A snapshot the
        // browser refused to write must not become a button that does nothing.
        setUndoStamp(stamp !== null && hasSnapshot(stamp) ? stamp : null);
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
    if (undoMemory !== null) {
      dispatch({
        type: "backup/restore",
        groups: undoMemory.groupLessonPlannerData,
        settings: undoMemory.groupLessonPlannerSettings,
        template: undoMemory.paymentTemplate,
      });
      setUndoMemory(null);
      return;
    }
    if (undoStamp === null) return;
    const restored = restoreSnapshot(undoStamp);
    setUndoStamp(null);
    if (restored === null) {
      window.alert(
        "That import can no longer be undone: the saved copy is gone.",
      );
      return;
    }
    dispatch({
      type: "backup/restore",
      groups: restored.groups.ok ? restored.groups.value : [],
      settings: restored.settings.ok ? restored.settings.value : settings,
      template: restored.template,
    });
  };

  const importCsv = (file: File, input: HTMLInputElement) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = typeof reader.result === "string" ? reader.result : "";
        const parsed = deserializeCsv(text);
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
              `Now:  ${countsLine(currentBackupData())}`,
              `File: ${countsLine({
                groupLessonPlannerData: parsed.groups,
                groupLessonPlannerSettings: {
                  defaultCurrency: parsed.defaultCurrency,
                },
                paymentTemplate: null,
              })}`,
              "",
              "A CSV never carries the payment template, so yours is kept.",
              isRemote
                ? "This replaces the planner in your account. You can undo it straight afterwards, until you close this page."
                : "You can undo this straight afterwards.",
            ].join("\n"),
          )
        ) {
          return;
        }
        const stamp = isRemote ? null : snapshotBeforeImport(new Date());
        setUndoMemory(isRemote ? currentBackupData() : null);
        dispatch({
          type: "groups/commit",
          groups: parsed.groups,
          settings: { defaultCurrency: parsed.defaultCurrency },
        });
        setUndoStamp(stamp !== null && hasSnapshot(stamp) ? stamp : null);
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
    dispatch({ type: "data/clear" });
    close();
  };

  const copyMessageFor = (monthKey: MonthKey) => {
    if (openGroup === null) return;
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
   * In remote mode the page then loads again, without the hash: that is the
   * one way back to local mode (`RemoteGate` stays remote otherwise, so a
   * session that ends elsewhere cannot drop her unsaved edits). An unsaved
   * edit makes the browser warn first.
   */
  const signOutWithConfirmation = () => {
    if (
      !window.confirm(
        isRemote
          ? "Sign out of this planner? Your planner stays saved in your account."
          : "Sign out of this planner? Your lesson data stays in this browser.",
      )
    )
      return;
    void signOut().then(
      () => {
        if (isRemote) {
          window.location.replace(
            window.location.pathname + window.location.search,
          );
          return;
        }
        close();
      },
      () => {
        // The session did not end. Say so, and stay where she is.
        window.alert("You could not be signed out. Please try again.");
      },
    );
  };

  const deleteOpenGroup = () => {
    if (openIndex === null || openGroup === null) return;
    if (!window.confirm(`Delete group "${openGroup.name}"?`)) return;
    dispatch({
      type: "groups/commit",
      groups: groups.filter((_, index) => index !== openIndex),
    });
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
          backup={backupAge(lastBackupAt, new Date())}
          syncIndicator={isRemote ? <SyncIndicator sync={sync} /> : undefined}
        />
        {/* Sign-in lives in the banner, beside the toolbar rather than in it:
            the toolbar is about the planner's data, and this is about who is
            using it.

            **Nothing is rendered when sign-in cannot work.** Neon runs
            sign-in (batch 5.5). When the build has no `VITE_NEON_AUTH_URL`, or
            the session request fails, the session is unavailable. A button
            that cannot work is worse than no button: it invites a click that
            fails silently, and the planner is perfectly usable without it.
            Signed out *is* the app, and this is the honest version of that.

            **Otherwise something is always rendered, including before the
            session is known.** Reading the session is a network round-trip on every load,
            and gating on it was tried: it leaves the banner with no account
            control at all until the request comes back, so the control appears
            late and the header shifts under the pointer — for everyone, on
            every load.

            The cost of the other direction is that a signed-in person sees
            "Sign in with Google" for the length of one request before their
            address replaces it. That is a flicker for at most two people
            against a missing control and a layout shift for every load, so the
            trade is not close. The tab order is also stable from first paint,
            which is what `group-card-keyboard.spec.ts` pins. */}
        {session.isUnavailable ? null : session.isSignedIn ? (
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
        ) : (
          <button
            type="button"
            className="account-button"
            data-testid="sign-in"
            onClick={() => {
              // From a click, always. Never on load — the rule and its reason
              // are in .claude/context/security-auth.md.
              void signInWithGoogle();
            }}
          >
            Sign in with Google
          </button>
        )}
      </header>

      {loadError !== null && <StorageError message={loadError} />}

      {/* Both of these sit above the list rather than replacing it: the data
          loaded, so hiding it would be a worse answer than showing it with a
          note attached. */}
      <StorageRepairs repairs={loadRepairs} />
      {(undoStamp !== null || undoMemory !== null) && (
        <ImportUndo onUndo={undoImport} />
      )}
      {writeError !== null && <WriteError message={writeError} />}
      {isRemote && <SyncNotice sync={sync} />}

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
          onSignOut={signOutWithConfirmation}
          onDeleteAccount={() => {
            setErasing(true);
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
              deleteRows: () => withToken(getAccessToken, deleteAllDocuments),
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

      {loadError === null && !showAccount && groups.length > 0 && (
        <WeekView
          groups={groups}
          monday={shownMonday}
          today={today}
          onShowWeek={(monday) => {
            go({ view: "week", monday });
          }}
          onShowThisWeek={() => {
            go(MAIN);
          }}
        />
      )}

      {loadError === null && !showAccount && (
        <GroupList
          groups={groups}
          settings={settings}
          onOpen={(index) => {
            go({ view: "group", index });
          }}
        />
      )}

      {dialogOpen && (
        <GroupModal
          group={openGroup ?? null}
          settings={settings}
          startInEditMode={isAdding}
          onSave={saveDraft}
          onDelete={deleteOpenGroup}
          onClose={close}
          onScheduleSave={(next) => {
            if (openIndex === null) return;
            const updated = [...groups];
            updated[openIndex] = next;
            dispatch({ type: "groups/commit", groups: updated });
          }}
          onCopyMessage={copyMessageFor}
          escapeCloses={reviewMessage === null}
        />
      )}

      {route.view === "template" && (
        <TemplateModal
          template={template ?? DEFAULT_TEMPLATE}
          onSave={(next) => {
            dispatch({ type: "template/save", template: next });
            close();
          }}
          onClose={close}
        />
      )}

      {remote !== null && sync.conflict !== null && (
        <ConflictDialog
          conflict={sync.conflict}
          screen={currentBackupData()}
          onKeep={remote.keepThisScreen}
          onUseSaved={() => {
            // The undo would send the planner from before the import over the
            // newer version she has just chosen to keep (review of batch 6.3,
            // I4). Taking the account's version ends the offer.
            setUndoMemory(null);
            remote.useSavedVersion();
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
