-- Adds the player_game table (Player Game Appearance, see CONTEXT.md and
-- docs/adr/0004-player-game-appearance-table.md) to an existing database.
-- Safe to run more than once.
--
-- Apply in this order, against each database (local, then prod):
--   1. this file
--   2. python -m src.backend.scripts.backfill_player_game
--   3. src/backend/database/functions/get_player_game_stats.sql
-- The old function never reads player_game, so the site keeps working during
-- the backfill; replacing the function last switches every game over at once.
-- Replacing it before the backfill finishes shows empty fields for the games
-- that are not backfilled yet.

CREATE TABLE IF NOT EXISTS player_game(
    player_id INT NOT NULL,
    game_id INT NOT NULL,
    team_id INT NOT NULL,

    PRIMARY KEY (player_id, game_id),
    FOREIGN KEY (player_id) REFERENCES player(player_id),
    FOREIGN KEY (game_id) REFERENCES game(game_id),
    FOREIGN KEY (team_id) REFERENCES team(team_id)
);

CREATE INDEX IF NOT EXISTS idx_player_game_game_id ON player_game(game_id);
