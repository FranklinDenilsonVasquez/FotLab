import { IoAmericanFootballOutline } from "react-icons/io5";
import { LuCookie } from "react-icons/lu";
import { getTouchdownCount } from "./hasTouchdown";
import {
  getInterceptionCount,
  getThrownInterceptionCount,
} from "./getInterceptionCount";

// Turns an image file (such as a custom .svg) into a badge icon component.
// Usage: icon: imageIcon(touchdownSvg), where touchdownSvg is
// `import touchdownSvg from "../assests/icons/touchdown.svg"`.
// Note that an <img> cannot take its color from CSS, so a custom icon drawn this
// way must have its own colors baked in (black strokes on transparent works well
// on the white badge circle).
export const imageIcon = (src) =>
  function ImageIcon({ className }) {
    return <img src={src} alt="" className={className} />;
  };

// Every stat badge a player can show on the field, in display order.
// Within each side, the first badge in this list sits closest to the player and
// the rest follow it outward.
//
// To add a badge: add an entry here (and a count function in utils/).
// To change an icon: replace the `icon` value of that entry. That is the only
// place an icon is chosen.
//
// Fields:
//   id       unique key, also used for React keys
//   label    singular name, shown as the badge tooltip
//   icon     a component that takes a className and fills its box, drawn in
//            currentColor (react-icons components work as-is, or use imageIcon)
//   getCount (player) => how many badges of this type the player earned
//   color    optional CSS color for the icon (default black). Useful to tell
//            similar badges apart, such as a red thrown interception.
//   side     "left" (default) or "right": which bottom corner of the player the
//            badges sit in. Left badges extend leftward and right badges extend
//            rightward, both on the same baseline.
export const STAT_BADGES = [
  {
    id: "touchdown",
    label: "Touchdown",
    icon: IoAmericanFootballOutline,
    getCount: getTouchdownCount,
  },
  {
    id: "interception",
    label: "Interception",
    icon: LuCookie,
    getCount: getInterceptionCount,
    side: "right",
  },
  {
    // A QB throwing an interception. Same football as the touchdown badge, but
    // red to signal a negative play.
    id: "thrown-interception",
    label: "Interception Thrown",
    icon: IoAmericanFootballOutline,
    getCount: getThrownInterceptionCount,
    color: "#dc2626",
    side: "right",
  },
];

// Flat list with one entry per badge the player earned, in display order.
// A player with 2 touchdowns and 1 interception gets 3 entries.
// Each entry carries its `side`, which the layout uses for positioning.
export const getPlayerBadges = (player) =>
  STAT_BADGES.flatMap(({ id, label, icon, getCount, color, side = "left" }) =>
    Array.from({ length: getCount(player) }, (_, i) => ({
      key: `${id}-${i}`,
      label,
      Icon: icon,
      color,
      side,
    })),
  );
