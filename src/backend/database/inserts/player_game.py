from psycopg2 import DatabaseError
from src.backend.database.inserts.utils.bulk_insert import bulk_insert
from src.backend.utils.logging import logger

# Player Game Appearance (see CONTEXT.md, docs/adr/0004-player-game-appearance-table.md):
# one row per player per game, with the team the game's API response lists
# them under. A player shows up once per stat group they recorded, so the
# flat stat list repeats players; this collapses it to one row each.


# Pure: turns a flat, normalized stat list (every stat group of one game) into
# unique (internal player_id, game_id, team_id) rows.
def build_player_game_values(stat_list, player_map):
    team_by_player_game = {}

    for s in stat_list:
        internal_player_id = player_map.get(s["player_id"])
        if not internal_player_id:
            # Logged by the per-group inserts already; nothing to store without a player row.
            continue

        team_id = s.get("team_id")
        if team_id is None:
            logger.warning(f"No team for player (player_id : {s['player_id']}) in game {s['game_id']}, skipping.")
            continue

        key = (internal_player_id, s["game_id"])
        existing_team = team_by_player_game.get(key)
        if existing_team is None:
            team_by_player_game[key] = team_id
        elif existing_team != team_id:
            # One player can only play for one team in a game; keep the first and flag the API data.
            logger.warning(
                f"Player (player_id : {s['player_id']}) listed under teams {existing_team} and {team_id} "
                f"in game {s['game_id']}, keeping {existing_team}."
            )

    return [
        (player_id, game_id, team_id)
        for (player_id, game_id), team_id in team_by_player_game.items()
    ]


def insert_player_game(cursor, stat_list, player_map):
    values = build_player_game_values(stat_list, player_map)

    if not values:
        logger.warning("No player game appearances to insert")
        return

    try:
        bulk_insert(
            cursor=cursor,
            table_name="player_game",
            columns=["player_id", "game_id", "team_id"],
            values=values,
            conflict_columns=["player_id", "game_id"],
            # A re-ingest takes the API's team as the truth, correcting any stored value.
            update_columns=["team_id"]
        )
    except DatabaseError as e:
        logger.error(f"Database error occurred: {e}")
        raise
