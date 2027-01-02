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
import { GroupFilters, MoneyCard, type ShownGroup } from "./MoneyCard";
import { moneyOfPeriod } from "./money-of-period";
import { MonthGrid } from "./MonthGrid";
import { Panel } from "./Panel";
import panelStyles from "./Panel.module.css";
import { PaymentsPanel } from "./PaymentsPanel";
import { daysOf, holds, type Shown } from "./period";
import type { PlannerItems } from "./planner-sync";
import { monthKeyOf, monthLabel } from "./schedule";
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
  /** The focus went there: a later visit of the page starts at its top. */
  onFocused: () => void;
  /** The day that she chose in the month on a phone. */
  chosenDay: DateKey | null;
  onChooseDay: (day: DateKey) => void;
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
  // First the focus and then the scroll: on an element that has the focus
  // already, `focus()` scrolls nothing, and it could stand under the bar.
  target?.focus({ preventScroll: true });
  // The library puts a lesson on the page before it can take the focus.
  if (target == null || document.activeElement !== target) return false;
  target.scrollIntoView({ block: "nearest" });
  return true;
};

/** How many frames the library gets to draw a lesson that is new. */
const FRAMES = 10;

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
  onFocused,
  chosenDay,
  onChooseDay,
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
  const visible = groups.filter(({ isHidden }) => !isHidden).length;
  const isPhoneMonth = isPhone && shown.kind === "month";
  /** The day whose lessons stand under the month on a phone. */
  const chosen =
    [openLesson?.localDate, chosenDay, today].find(
      (day) => day != null && holds(period, day),
    ) ?? period.first;

  // The focus. A dialog gives it back to what opened it; the panel at the side
  // does not, and a lesson with another time is another element.
  const openPoint = ((): FocusPoint | null => {
    if (openLesson !== null) return { kind: "lesson", id: openLesson.id };
    if (panel === null) return null;
    return panel.kind === "day" ? panel : { kind: panel.kind };
  })();
  const lastPoint = useRef<FocusPoint | null>(null);
  const isOpenNow = useRef(isOpen);
  useEffect(() => {
    isOpenNow.current = isOpen;
    if (openPoint !== null) {
      lastPoint.current = openPoint;
      return;
    }
    const isStep = focusAfterStep !== null;
    const point = focusAfterStep ?? lastPoint.current;
    lastPoint.current = null;
    if (point === null) return;
    if (isStep) onFocused();
    // Behind "+2" a lesson is not on the page: then its day has the button.
    const day = items.lessons.find(
      ({ id }) => point.kind === "lesson" && id === point.id,
    )?.localDate;
    const next = (frames: number) => {
      if (page.current === null || isOpenNow.current) return;
      // Only when the focus went with the panel. She may be somewhere else.
      if (!isStep && document.activeElement !== document.body) return;
      if (give(page.current, point)) return;
      if (frames > 0) {
        requestAnimationFrame(() => {
          next(frames - 1);
        });
      } else if (
        day === undefined ||
        !give(page.current, { kind: "day", date: day })
      ) {
        give(page.current, { kind: "add" });
      }
    };
    next(FRAMES);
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
      isPhone={isPhone}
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
    <section
      ref={page}
      id="calendarPage"
      className={cx(styles.page)}
      aria-labelledby="calendar-heading"
    >
      <div className={cx(styles.body)}>
        <div className={cx(styles.calendar)}>
          <CalendarToolbar
            shown={shown}
            isPhone={isPhone}
            onShow={onShow}
            onToday={onToday}
            onView={onView}
            onAddLesson={() => {
              onOpenPanel({
                kind: "add",
                date: isPhoneMonth
                  ? chosen
                  : holds(period, today)
                    ? today
                    : period.first,
              });
            }}
          />
          <MoneyCard
            money={moneyOfPeriod(items, hidden, shown)}
            isPhone={isPhone}
            show={{
              text:
                visible === groups.length
                  ? "Show: all"
                  : `Show: ${String(visible)} of ${String(groups.length)}`,
              onOpen: () => {
                onOpenPanel({ kind: "show" });
              },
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
          {!isPhone && <GroupFilters groups={groups} onToggle={toggle} />}
          {!drawn.some(({ date }) => holds(period, date)) && (
            <p className={cx(styles.empty)}>No lessons this {shown.kind}.</p>
          )}
          {isPhone && shown.kind === "week" ? (
            <WeekList
              days={daysOf(period)}
              today={today}
              lessons={drawn}
              onOpenLesson={openDrawn}
            />
          ) : isPhoneMonth ? (
            <MonthGrid
              date={period.first}
              today={today}
              lessons={drawn}
              chosen={chosen}
              onChoose={onChooseDay}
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
                onEnterDetails={() => {
                  onEnterNumbers([openGroup.id]);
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
            title="Payment messages"
            label={`Payment messages, ${monthLabel(month)}`}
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
        <UndoBar
          text={undoText}
          onUndo={onUndo}
          onClose={() => {
            onCloseUndo();
            // The button goes with the bar, and the focus must not go with it.
            document
              .getElementById("calendar-heading")
              ?.focus({ preventScroll: true });
          }}
        />
      )}
    </section>
  );
};
