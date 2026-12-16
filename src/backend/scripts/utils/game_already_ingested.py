# Function that takes in cursor and game id and checks if data already in database.
# A game counts as ingested once its Player Game Appearances exist (see CONTEXT.md):
# they are written in the same transaction as the stats, and cover every stat
# group, so a game ingested before player_game existed is re-ingested, not skipped.
def game_already_exists(cursor, game_id):
    query = """
        SELECT 1
        FROM player_game
        WHERE game_id = %s
        LIMIT 1
    """

    cursor.execute(query, (game_id,))
    return cursor.fetchone() is not None
