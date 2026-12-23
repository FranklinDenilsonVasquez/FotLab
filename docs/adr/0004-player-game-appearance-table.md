# Record each player's team per game in a player_game table instead of deriving it from player_team

The team a player played for in a game is stored at ingestion time in a dedicated `player_game` table (one row per player per game, see "Player Game Appearance" in `CONTEXT.md`), taken from the game's own API response, and `get_player_game_stats()` reads it from there.
It is no longer derived from `player_team`.

## Context

`GET /games/{game_id}/player-stats` was missing many players who had stats in the game, including starters such as Joe Flacco in Bengals at Browns, Week 1 2025 (59 players had stats, 48 were returned).

`get_player_game_stats()` chose each player's side by picking their `player_team` row with the highest `season_id`, assuming that was their latest team, and then kept only players whose team was the game's home or away team.
`season_id` is numbered newest-first (1 = 2025, 4 = 2022), so this picked each player's **oldest** team instead.
Flacco was placed on the 2022 Jets and dropped.
Across 2023-2025 this dropped 4,872 to 8,184 player appearances per season (about 37% of 2025).

Two smaller gaps were found at the same time:

- `player_team` holds one team per player per season, so even a correct same-season lookup puts players traded mid-season on the wrong team for part of the year (700-940 appearances per season, about 680 players across 2022-2025).
- The function only looked at 6 of the 10 stat tables to decide who appeared, so players whose only stats were fumbles, interceptions, kick returns or punt returns were dropped.

## Decision

- New table `player_game (player_id, game_id, team_id)`, primary key `(player_id, game_id)`, indexed on `game_id`.
- The ETL writes it in `process_player_game_stats()`, in the same transaction as the stats, from the `team.id` the per-game API response already groups players under (`normalize_game_response` was already putting it on every normalized row; the stat inserts just never stored it).
  The API's team id is the internal `team_id`, so no mapping is needed.
- On conflict the stored `team_id` is overwritten (`bulk_insert(..., update_columns=["team_id"])`), so re-ingesting a game corrects it; the stats tables keep `DO NOTHING`.
- `get_player_game_stats()` takes both the set of players and their side from `player_game`.
  Its definition is now versioned in `src/backend/database/functions/get_player_game_stats.sql`; before this it existed only in the database.
- A game counts as ingested (`game_already_exists`) once it has `player_game` rows, so games ingested before this change are re-ingested by the normal ETL instead of skipped.
- Existing games are backfilled by `python -m src.backend.scripts.backfill_player_game`, which re-fetches each game from the API and runs it through the normal per-game ingestion.

## Alternatives considered

- **Look up `player_team` by the game's season instead of the latest season.**
  A one-line SQL change that would have fixed about 90% of the dropped appearances, but it stays wrong for every mid-season trade, because `player_team` cannot represent two teams in one season.
- **Add `team_id` to each of the 10 stats tables.**
  Also correct, but stores the same fact up to 10 times per appearance, where the copies could disagree, and leaves "who appeared in this game" spread across 10 tables.
- **Backfill `player_game` from `player_team` without calling the API.**
  Free and instant, but it copies the mid-season trade error into the new source of truth.

## Consequences

- `player_team` remains the per-season roster (jersey number, team roster pages) and must not be used to decide which team a player played for in a game.
- Any new code that needs a "latest" season must order by `season.season_year`, never by `season_id`.
- Each database (local, prod) needs the migration, the backfill and the function file applied, in that order (see `src/backend/database/migrations/0001_add_player_game.sql`).
  The function goes last because it shows only players with `player_game` rows, so replacing it before the backfill finishes empties the field for every game not yet backfilled.
- The API response shape of `GET /games/{game_id}/player-stats` is unchanged, so the frontend needs no changes.
