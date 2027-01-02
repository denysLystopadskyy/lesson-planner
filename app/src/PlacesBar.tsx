import { cx } from "./cx";
import { CalendarIcon, GroupsIcon, PersonIcon } from "./icons";
import type { Place } from "./places";
import styles from "./PlacesBar.module.css";

/**
 * The three places (batch 10.3), on every page. On a phone it is a bar at the
 * foot of the screen; on a laptop the same buttons stand in the header, and
 * Account at its right edge. It is for places and holds no action.
 */
type Props = {
  current: Place;
  onOpen: (place: Place) => void;
};

const PLACES = [
  { place: "calendar", name: "Calendar", Icon: CalendarIcon },
  { place: "groups", name: "Groups", Icon: GroupsIcon },
  { place: "account", name: "Account", Icon: PersonIcon },
] as const;

export const PlacesBar = ({ current, onOpen }: Props) => (
  <nav className={cx(styles.bar)} aria-label="Places">
    {PLACES.map(({ place, name, Icon }) => (
      <button
        key={place}
        type="button"
        className={cx(styles.place, place === "account" && styles.account)}
        data-testid={place === "account" ? "account-link" : undefined}
        aria-current={place === current ? "page" : undefined}
        onClick={() => {
          onOpen(place);
        }}
      >
        <Icon size="22px" />
        {name}
      </button>
    ))}
  </nav>
);
