import { useEffect, useRef, type Ref } from "react";
import { periodOf, type PeriodKind } from "../../shared/planner/amounts.ts";
import { withSigns } from "../../shared/planner/group-signs.ts";
import type { Id, LessonItem, TimeKey } from "../../shared/planner/types";
import { AddLessonForm } from "./AddLessonForm";
import { calendarLessons, type CalendarLesson } from "./calendar-lessons";
import styles from "./CalendarPage.module.css";
import { CalendarToolbar } from "./CalendarToolbar";
import { cx } from "./cx";
import type { EditorHandle } from "./editor-handle";
import { GroupBadge } from "./GroupBadge";
import { inListOrder } from "./group-order";
import { LessonRow } from "./LessonBlock";
import { LessonGrid } from "./LessonGrid";
import { LessonPanel, LessonTitle } from "./LessonPanel";
import { MoneyCard, PaymentsButton, type ShownGroup } from "./MoneyCard";
import { moneyOfPeriod } from "./money-of-period";
import { MonthGrid } from "./MonthGrid";
import { Panel } from "./Panel";
import panelStyles from "./Panel.module.css";
import { monthNameOf, PaymentsPanel } from "./PaymentsPanel";
import { daysOf, holds, type Shown } from "./period";
import type { PlannerItems } from "./planner-sync";
import { monthKeyOf } from "./schedule";
import type { DateKey, MonthKey } from "./types";
import { UndoBar } from "./UndoBar";
import { PHONE, useMedia, useWindowWidth, WITH_PANEL } from "./use-media";
import { dayLabel } from "./week";
import { WeekList } from "./WeekList";

/**
 * The page Calendar (plan batch 10.4, the approved demo): a day, a week or a
 * month of lessons, and the money of exactly that period.
 *
 * It keeps no state. What is on screen outlives it while she is on another
 * place, and an open panel stops a load from another device, so `App` has both.
 */

/** What is open beside the calendar, besides a lesson, which has an address. */
export type CalendarPanel =
  | { kind: "add"; date: DateKey }
  /** All lessons of a day: "+2" and "2 more". */
  | { kind: "day"; date: DateKey }
  | { kind: "payments" }
  | { kind: "show" };

/** Where the focus goes when nothing is open any more. */
export type FocusPoint =
  | { kind: "lesson"; id: Id }
  | { kind: "day"; date: DateKey }
  | { kind: "add" | "payments" | "show" };

type Props = {
  ref: Ref<EditorHandle>;
  items: PlannerItems;
  shown: Shown;
  today: DateKey;
  getNow: () => string;
  hidden: ReadonlySet<Id>;
  panel: CalendarPanel | null;
  openLesson: LessonItem | null;
  isUnderQuestion: boolean;
  /** What the bar says, or `null` when there is nothing to undo. */
  undoText: string | null;
  /** After a step: the lesson that it was about, or the button that began it. */
  focusAfterStep: FocusPoint | null;
  onShow: (next: Shown) => void;
  onToday: () => void;
  onView: (kind: PeriodKind) => void;
  onHidden: (next: ReadonlySet<Id>) => void;
  onOpenLesson: (id: Id) => void;
  onOpenPanel: (panel: CalendarPanel) => void;
  onClose: () => void;
  onAdd: (groupId: Id, date: DateKey) => string | null;
  onSaveTime: (lessonId: Id, to: TimeKey | null) => void;
  onOpenGroup: (id: Id) => void;
  onEnterNumbers: (groups: readonly Id[]) => void;
  onCopyMessage: (groupId: Id, month: MonthKey) => void;
  onUndo: () => void;
  onCloseUndo: () => void;
  leave: (then: () => void) => void;
};

const BUTTONS = {
  add: "#addLessonBtn",
  payments: "#paymentsBtn",
  show: "#showGroupsBtn",
} as const;

const give = (page: HTMLElement | null, point: FocusPoint): boolean => {
  const target =
    point.kind === "lesson"
      ? page
          ?.querySelector(`[data-lesson-id="${point.id}"]`)
          ?.closest<HTMLElement>('button, [role="button"]')
      : point.kind === "day"
        ? page
            ?.querySelector<HTMLElement>(
              `[data-date="${point.date}"] [data-more]`,
            )
            ?.closest<HTMLElement>('[role="button"]')
        : page?.querySelector<HTMLElement>(BUTTONS[point.kind]);
  target?.focus();
  return target != null;
};

export const CalendarPage = ({
  ref,
  items,
  shown,
  today,
  getNow,
  hidden,
  panel,
  openLesson,
  isUnderQuestion,
  undoText,
  focusAfterStep,
  onShow,
  onToday,
  onView,
  onHidden,
  onOpenLesson,
  onOpenPanel,
  onClose,
  onAdd,
  onSaveTime,
  onOpenGroup,
  onEnterNumbers,
  onCopyMessage,
  onUndo,
  onCloseUndo,
  leave,
}: Props) => {
  const page = useRef<HTMLElement>(null);
  const isPhone = useMedia(PHONE);
  const hasRoom = useMedia(WITH_PANEL);
  const width = useWindowWidth();
  const isOpen = panel !== null || openLesson !== null;

  const period = periodOf(shown.kind, shown.date);
  const drawn = calendarLessons(items, hidden);
  const lessonsOn = (date: DateKey) =>
    drawn.filter((lesson) => lesson.date === date);
  const groups: ShownGroup[] = inListOrder(withSigns(items.groups)).map(
    ({ id, name, color, letters }) => ({
      id,
      name,
      color,
      letters,
      isHidden: hidden.has(id),
    }),
  );
  const toggle = (id: Id) => {
    const next = new Set(hidden);
    if (!next.delete(id)) next.add(id);
    onHidden(next);
  };
  const openDrawn = ({ id }: CalendarLesson) => {
    onOpenLesson(id);
  };
  const month = monthKeyOf(period.first);

  // The focus. A dialog gives it back to what opened it; the panel at the side
  // does not, and a lesson with another time is another element.
  const openPoint = ((): FocusPoint | null => {
    if (openLesson !== null) return { kind: "lesson", id: openLesson.id };
    if (panel === null) return null;
    return panel.kind === "day" ? panel : { kind: panel.kind };
  })();
  const lastPoint = useRef<FocusPoint | null>(null);
  const given = useRef<FocusPoint | null>(null);
  useEffect(() => {
    if (openPoint !== null) {
      lastPoint.current = openPoint;
      return;
    }
    if (focusAfterStep !== null && given.current !== focusAfterStep) {
      given.current = focusAfterStep;
      lastPoint.current = null;
      give(page.current, focusAfterStep);
      return;
    }
    const point = lastPoint.current;
    lastPoint.current = null;
    // Only when the focus went with the panel. She may be somewhere else.
    if (point !== null && document.activeElement === document.body) {
      give(page.current, point);
    }
  });

  const openDrawnLesson =
    openLesson === null
      ? undefined
      : calendarLessons(items, new Set()).find(
          ({ id }) => id === openLesson.id,
        );
  const openGroup = items.groups.find(({ id }) => id === openLesson?.groupId);

  const panelShell = { beside: hasRoom, isUnderQuestion, onClose };
  const grid = (
    <LessonGrid
      shown={shown}
      lessons={drawn}
      getNow={getNow}
      // The page has 16 pixels on each side, and the panel takes 324 and a gap.
      width={width - 32 - (hasRoom && isOpen ? 340 : 0)}
      onOpenLesson={openDrawn}
      onOpenDay={(date) => {
        onOpenPanel({ kind: "day", date });
      }}
      onAddOn={(date) => {
        onOpenPanel({ kind: "add", date });
      }}
    />
  );

  return (
    <section ref={page} id="calendarPage" aria-labelledby="calendar-heading">
      <CalendarToolbar
        shown={shown}
        onShow={onShow}
        onToday={onToday}
        onView={onView}
        onAddLesson={() => {
          onOpenPanel({
            kind: "add",
            date: holds(period, today) ? today : period.first,
          });
        }}
      />
      <MoneyCard
        money={moneyOfPeriod(items, hidden, shown)}
        groups={groups}
        isPhone={isPhone}
        onToggle={toggle}
        onOpenShow={() => {
          onOpenPanel({ kind: "show" });
        }}
        onEnterNumbers={onEnterNumbers}
        onPayments={
          shown.kind === "month"
            ? () => {
                onOpenPanel({ kind: "payments" });
              }
            : null
        }
      />
      {isPhone && shown.kind === "month" && (
        <div className={cx(styles.payments)}>
          <PaymentsButton
            onClick={() => {
              onOpenPanel({ kind: "payments" });
            }}
          />
        </div>
      )}

      <div className={cx(styles.body)}>
        <div className={cx(styles.calendar)}>
          {isPhone && shown.kind === "week" ? (
            <WeekList
              days={daysOf(period)}
              today={today}
              lessons={drawn}
              onOpenLesson={openDrawn}
            />
          ) : isPhone && shown.kind === "month" ? (
            <MonthGrid
              key={month}
              date={period.first}
              today={today}
              lessons={drawn}
              onOpenLesson={openDrawn}
            />
          ) : (
            grid
          )}
        </div>

        {openLesson !== null &&
          openDrawnLesson !== undefined &&
          openGroup !== undefined && (
            <Panel
              key={openLesson.id}
              {...panelShell}
              title={<LessonTitle drawn={openDrawnLesson} />}
              label={`${openGroup.name}, ${dayLabel(openLesson.localDate)}`}
            >
              <LessonPanel
                ref={ref}
                lesson={openLesson}
                drawn={openDrawnLesson}
                group={openGroup}
                onOpenGroup={() => {
                  onOpenGroup(openGroup.id);
                }}
                onSaveTime={(to) => {
                  onSaveTime(openLesson.id, to);
                }}
                leave={leave}
              />
            </Panel>
          )}
        {panel?.kind === "add" && (
          <Panel
            key={`add ${panel.date}`}
            {...panelShell}
            title="Add lesson"
            label="Add lesson"
          >
            <AddLessonForm
              ref={ref}
              groups={items.groups}
              date={panel.date}
              onAdd={onAdd}
              onCancel={onClose}
            />
          </Panel>
        )}
        {panel?.kind === "day" && (
          <Panel
            key={`day ${panel.date}`}
            {...panelShell}
            title={dayLabel(panel.date)}
            label={dayLabel(panel.date)}
          >
            <ul className={cx(panelStyles.list)}>
              {lessonsOn(panel.date).map((lesson) => (
                <li key={lesson.id}>
                  <LessonRow
                    lesson={lesson}
                    onOpen={() => {
                      onOpenLesson(lesson.id);
                    }}
                  />
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {panel?.kind === "payments" && (
          <Panel
            key="payments"
            {...panelShell}
            title={`Payment messages, ${monthNameOf(month)}`}
            label={`Payment messages, ${monthNameOf(month)}`}
          >
            <PaymentsPanel
              items={items}
              groups={groups}
              month={month}
              onCopyMessage={(groupId) => {
                onCopyMessage(groupId, month);
              }}
            />
          </Panel>
        )}
        {panel?.kind === "show" && (
          <Panel
            key="show"
            {...panelShell}
            title="Show groups"
            label="Show groups"
          >
            <fieldset className={cx(panelStyles.choices)}>
              <legend className="sr-only">Groups on the calendar</legend>
              {groups.map(({ id, name, color, letters, isHidden }) => (
                <label key={id} className="choice">
                  <input
                    type="checkbox"
                    checked={!isHidden}
                    onChange={() => {
                      toggle(id);
                    }}
                  />
                  <GroupBadge color={color} letters={letters} />
                  <span>{name}</span>
                </label>
              ))}
            </fieldset>
            <div className={cx(panelStyles.actions, panelStyles.end)}>
              <button type="button" className="primary" onClick={onClose}>
                Done
              </button>
            </div>
          </Panel>
        )}
      </div>
      {undoText !== null && (
        <UndoBar text={undoText} onUndo={onUndo} onClose={onCloseUndo} />
      )}
    </section>
  );
};
