// Interceptions a player made on defense in the game.
// Comes from the "interception" stat group.
export const getInterceptionCount = (player) =>
  Number(player?.stats?.interception?.total_interceptions) || 0;

// Interceptions a QB threw in the game.
// Comes from the "passing" stat group. This is the opposite of
// getInterceptionCount: it is a mistake by the passer, not a defensive play.
export const getThrownInterceptionCount = (player) =>
  Number(player?.stats?.passing?.passing_interceptions) || 0;
