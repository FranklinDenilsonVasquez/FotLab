import { getPlayerBadges } from "../../utils/statBadges";

// Badge geometry, as a percentage of the player button (which is square).
// Each badge is BADGE_SIZE wide and sits BADGE_STEP outward from the previous
// one on its side, so every badge overlaps about 57% of the one before it.
const BADGE_SIZE = 45;
const BADGE_STEP = BADGE_SIZE * 0.425;
// Left edge of the first badge on each side. The right side mirrors the left, so
// both sides overhang the player button by the same amount.
const LEFT_START = -10;
const RIGHT_START = 100 - BADGE_SIZE - LEFT_START;

// Badges the player earned (touchdowns, interceptions, ...), pinned to the bottom
// corners of the player's icon on one shared baseline. Left-side badges extend
// leftward and right-side badges extend rightward, away from the player. Within
// a side, later badges are drawn on top of earlier ones, and a soft shadow keeps
// each badge's edge visible where they overlap. The rating label lives in the
// top-right corner, so it never overlaps the badges.
//
// Which badges exist, which icon and color each uses, and which side each sits
// on is configured in utils/statBadges.jsx, not here.
function StatBadges({ player }) {
  const placed = { left: 0, right: 0 };

  return getPlayerBadges(player).map(({ key, label, Icon, color, side }) => {
    const index = placed[side]++;
    const left =
      side === "right"
        ? RIGHT_START + index * BADGE_STEP
        : LEFT_START - index * BADGE_STEP;

    return (
      <span
        key={key}
        className="absolute -bottom-1 aspect-square h-[45%] rounded-full bg-white shadow-[0_0_3px_rgba(0,0,0,0.7)] pointer-events-none"
        style={{ left: `${left}%` }}
        title={label}
      >
        <Icon
          className="absolute inset-[15%] h-[70%] w-[70%] text-black"
          style={color ? { color } : undefined}
          aria-hidden="true"
        />
      </span>
    );
  });
}

export default StatBadges;
