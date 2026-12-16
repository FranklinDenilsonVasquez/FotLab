# One-off, idempotent, resumable backfill of Player Game Appearances
# (see CONTEXT.md, docs/adr/0004-player-game-appearance-table.md) for games
# whose stats were ingested before the player_game table existed.
#
# Each game is re-fetched from the API and run through the normal per-game
# ingestion, so the team comes from the game's own response (correct even for
# players traded mid-season). Stats inserts are ON CONFLICT DO NOTHING and
# ratings are upserted, so re-processing a game changes nothing else.
#
# Only games missing appearances are processed, so a stopped run (rate limit,
# Ctrl+C) resumes where it left off when started again.
#
# Run with: python -m src.backend.scripts.backfill_player_game
#   --game-id 17317   backfill one game only (handy for a first check)
#   --sleep 7         seconds to wait between API calls (default 7)
import argparse
import time

from src.backend.api.fetch_data import fetch_player_stats, RateLimitExceeded
from src.backend.database.db_connection import get_db_connection
from src.backend.services.player_game_stats_service import process_player_game_stats
from src.backend.utils.logging import logger

STAT_TABLES = [
    "player_passing_stats",
    "player_rushing_stats",
    "player_receiving_stats",
    "player_defense_stats",
    "player_kicking_stats",
    "player_punting_stats",
    "player_fumble_stats",
    "player_interception_stats",
    "player_kick_return_stats",
    "player_punt_return_stats",
]


# Games with at least one stat row but no player_game row, oldest first.
def _games_missing_appearances(cursor):
    games_with_stats = " UNION ".join(f"SELECT game_id FROM {table}" for table in STAT_TABLES)

    cursor.execute(f"""
        SELECT g.game_id
        FROM game g
        WHERE g.game_id IN ({games_with_stats})
          AND NOT EXISTS (SELECT 1 FROM player_game pg WHERE pg.game_id = g.game_id)
        ORDER BY g.game_date, g.game_id;
    """)
    return [row[0] for row in cursor.fetchall()]


def backfill_player_game(game_id=None, sleep_seconds=7):
    conn = get_db_connection()
    if not conn:
        raise Exception("Failed to connect to database")

    try:
        if game_id is not None:
            game_ids = [game_id]
        else:
            with conn.cursor() as cursor:
                game_ids = _games_missing_appearances(cursor)

        logger.info(f"Backfilling player_game for {len(game_ids)} game(s).")

        done, failed = 0, []
        for i, gid in enumerate(game_ids, start=1):
            try:
                game_response = fetch_player_stats(gid)
                if not game_response:
                    logger.warning(f"No player stats returned by the API for game_id = {gid}, skipping.")
                    failed.append(gid)
                    continue

                process_player_game_stats(conn, game_response, gid)
                done += 1
                logger.info(f"[{i}/{len(game_ids)}] Backfilled game_id = {gid}")
            except RateLimitExceeded as e:
                logger.warning(f"Stopping at game_id = {gid}: {e} Re-run later to resume.")
                break
            except Exception:
                # process_player_game_stats already rolled back this game; keep going.
                logger.exception(f"Failed to backfill game_id = {gid}")
                failed.append(gid)

            if i < len(game_ids):
                time.sleep(sleep_seconds)

        logger.info(f"Backfill finished: {done} game(s) backfilled, {len(failed)} failed or empty.")
        if failed:
            logger.info(f"Failed or empty game_ids: {failed}")
    finally:
        conn.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Backfill the player_game table from the API.")
    parser.add_argument("--game-id", type=int, help="Backfill a single game only.")
    parser.add_argument("--sleep", type=float, default=7, help="Seconds between API calls (default 7).")
    args = parser.parse_args()

    backfill_player_game(game_id=args.game_id, sleep_seconds=args.sleep)
