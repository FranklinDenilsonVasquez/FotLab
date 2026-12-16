// Touchdown stats, grouped by the real-world event they describe.
// Each entry is [stat group, stat key]. Group names match the keys of
// `player.stats` in the game players response.
//
// Within one event the entries are different fields that can report the SAME
// touchdown (e.g. an interception returned for a score shows up under both
// "defense" and "interception"), so an event counts as the max of its fields,
// not the sum. Different events add up (a QB's passing + rushing touchdowns).
//
// "exp_return_*" fields are left out on purpose: they are "expected" return
// values, not actual touchdowns.
const TOUCHDOWN_EVENTS = [
  [["passing", "passing_touch_downs"]],
  [["rushing", "rushing_touchdowns"]],
  [["receiving", "receiving_touchdowns"]],
  [
    ["rushing", "kick_return_touchdowns"],
    ["kick_returns", "kick_return_td"],
    ["defense", "kick_return_td"],
  ],
  [["punt_returns", "punt_return_touchdowns"]],
  [
    ["defense", "interceptions_for_tds"],
    ["interception", "intercepted_touch_downs"],
  ],
  [["fumbles", "fumble_recovery_td"]],
];

// Total touchdowns the player scored in the game.
export const getTouchdownCount = (player) => {
  const stats = player?.stats;
  if (!stats) return 0;
  return TOUCHDOWN_EVENTS.reduce((total, fields) => {
    const eventCount = Math.max(
      0,
      ...fields.map(([group, key]) => Number(stats[group]?.[key]) || 0),
    );
    return total + eventCount;
  }, 0);
};

// True when the player scored at least one touchdown of any kind in the game.
export const hasTouchdown = (player) => getTouchdownCount(player) > 0;
