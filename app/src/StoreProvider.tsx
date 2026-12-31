import { flushSync } from "react-dom";
import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useState,
  type ActionDispatch,
  type ReactNode,
} from "react";
import type { Planner } from "../../shared/planner/types";
import type { GetToken } from "./documents-api";
import { createPlannerSync, type PlannerControls } from "./planner-save-loop";
import type { PlannerItems } from "./planner-sync";
import {
  initialState,
  isUnsaved,
  plannerReducer,
  type Action,
  type PlannerState,
} from "./store";

/**
 * The one provider at the app root, and the hooks that read through it.
 *
 * This file is the only place that knows the store is React's: `store.ts` is
 * pure, and the components ask for `useGroups()` rather than for a context.
 * That split keeps the Redux Toolkit migration in
 * .claude/context/state-management.md mechanical.
 *
 * State and dispatch are two contexts on purpose: dispatch is stable for the
 * life of the app, so a component that only dispatches does not re-render
 * when the groups change.
 *
 * **The planner is saved in her account, item by item** (batch 8.6b). The
 * gate (`RemoteGate.tsx`) opens it with `POST /api/planner/open`, which moved
 * her old document into the tables at the first start; the save loop
 * (`planner-save-loop.ts`) sends her edits. Nothing of the planner is written
 * to `localStorage`.
 */

const StateContext = createContext<PlannerState | null>(null);
const DispatchContext = createContext<ActionDispatch<[Action]> | null>(null);
/** `null` only outside a provider. */
const RemoteContext = createContext<PlannerControls | null>(null);

/** Where the planner is saved. Fixed for the life of one provider. */
export type Persistence = {
  getToken: GetToken;
  /** What `POST /api/planner/open` answered, before the first paint. */
  initial: Planner;
  /** The time zone `open` was sent; every later load sends it again. */
  timeZone: string;
};

export const StoreProvider = ({
  persistence,
  children,
}: {
  persistence: Persistence;
  children: ReactNode;
}) => {
  const [state, dispatch] = useReducer(
    plannerReducer,
    persistence.initial,
    initialState,
  );
  // Made once, with the first state. `persistence` cannot change for the
  // life of this provider, so neither can this.
  const [remote] = useState(() =>
    createPlannerSync({
      getToken: persistence.getToken,
      // A load is drawn in the task it arrives in. A click is drawn at once,
      // and a load dispatched from async code is not: without this, a
      // click between the two drew an editor from the planner before the
      // load, and the load came after, under it (batch 8.6b, scoped review
      // 3, finding 2). Only loads: they come from async code, never from a
      // render or an effect, where `flushSync` is not allowed.
      dispatch: (action) => {
        if (action.type === "remote/loaded") {
          flushSync(() => {
            dispatch(action);
          });
        } else {
          dispatch(action);
        }
      },
      revision: persistence.initial.revision,
      first: state,
      timeZone: persistence.timeZone,
    }),
  );

  // Hand every state to the save loop, and run it while mounted.
  useEffect(() => {
    remote.observe(state);
  }, [remote, state]);
  useEffect(() => {
    remote.start();
    return () => {
      remote.stop();
    };
  }, [remote]);

  return (
    <StateContext.Provider value={state}>
      <DispatchContext.Provider value={dispatch}>
        <RemoteContext.Provider value={remote.controls}>
          {children}
        </RemoteContext.Provider>
      </DispatchContext.Provider>
    </StateContext.Provider>
  );
};

const usePlannerState = (): PlannerState => {
  const state = useContext(StateContext);
  if (state === null) {
    throw new Error("A planner hook was used outside StoreProvider");
  }
  return state;
};

/** The groups as the screens show them, each with its id. */
export const useGroups = (): PlannerState["groups"] => usePlannerState().groups;

/** The planner's items: what an edit starts from. */
export const useItems = (): PlannerItems => usePlannerState().items;

export const useSettings = (): PlannerItems["settings"] =>
  usePlannerState().items.settings;

/** The stored template, or null for the default one. */
export const useTemplate = (): PlannerItems["template"] =>
  usePlannerState().items.template;

/** The save status. */
export const useSync = (): PlannerState["sync"] => usePlannerState().sync;

/** How many loads brought another device's changes (DEF-062). */
export const useLoadsFromElsewhere = (): number => usePlannerState().elsewhere;

/**
 * Is anything on screen not saved yet? Worked out during the render that
 * shows the edit, not set from an effect after it (DEF-043).
 */
export const useUnsaved = (): boolean => isUnsaved(usePlannerState());

/** The conflict answers, or `null` outside a provider. */
export const useRemoteControls = (): PlannerControls | null =>
  useContext(RemoteContext);

export const usePlannerDispatch = (): ActionDispatch<[Action]> => {
  const dispatch = useContext(DispatchContext);
  if (dispatch === null) {
    throw new Error("usePlannerDispatch was used outside StoreProvider");
  }
  return dispatch;
};
