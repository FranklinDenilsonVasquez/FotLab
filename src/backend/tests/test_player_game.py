from unittest.mock import patch

import pytest

from src.backend.database.inserts import player_game as player_game_insert
from src.backend.database.inserts.player_game import build_player_game_values
from src.backend.database.inserts.utils import bulk_insert as bulk_insert_module
from src.backend.database.inserts.utils.bulk_insert import bulk_insert

GAME_ID = 17317  # Week 1 2025: Bengals (10) at Browns (9)
BROWNS, BENGALS, JETS = 9, 10, 13


def _stat(api_player_id, team_id, game_id=GAME_ID):
    return {"player_id": api_player_id, "team_id": team_id, "game_id": game_id}


# ---- build_player_game_values (pure) ----

def test_player_in_several_stat_groups_gets_one_row():
    stats = [_stat(902, BROWNS), _stat(902, BROWNS), _stat(902, BROWNS)]
    assert build_player_game_values(stats, {902: 1415}) == [(1415, GAME_ID, BROWNS)]


def test_each_player_keeps_the_team_the_game_lists_them_under():
    stats = [_stat(902, BROWNS), _stat(1, BENGALS)]
    values = build_player_game_values(stats, {902: 1415, 1: 50})
    assert sorted(values) == [(50, GAME_ID, BENGALS), (1415, GAME_ID, BROWNS)]


def test_unknown_player_is_skipped():
    assert build_player_game_values([_stat(999, BROWNS)], {}) == []


def test_missing_team_is_skipped():
    assert build_player_game_values([_stat(902, None)], {902: 1415}) == []


def test_conflicting_teams_keeps_the_first():
    stats = [_stat(902, BROWNS), _stat(902, BENGALS)]
    assert build_player_game_values(stats, {902: 1415}) == [(1415, GAME_ID, BROWNS)]


# ---- bulk_insert conflict handling ----

def _captured_query(**kwargs):
    with patch.object(bulk_insert_module, "execute_values") as execute_values:
        bulk_insert(cursor=None, table_name="t", columns=["a", "b"], values=[(1, 2)],
                    conflict_columns=["a"], **kwargs)
    return " ".join(execute_values.call_args.args[1].split())


def test_bulk_insert_defaults_to_do_nothing():
    assert "ON CONFLICT(a) DO NOTHING" in _captured_query()


def test_bulk_insert_can_update_columns_on_conflict():
    assert "ON CONFLICT(a) DO UPDATE SET b = EXCLUDED.b" in _captured_query(update_columns=["b"])


def test_insert_player_game_overwrites_team_on_conflict():
    with patch.object(player_game_insert, "bulk_insert") as fake_bulk_insert:
        player_game_insert.insert_player_game(None, [_stat(902, BROWNS)], {902: 1415})
    kwargs = fake_bulk_insert.call_args.kwargs
    assert kwargs["table_name"] == "player_game"
    assert kwargs["conflict_columns"] == ["player_id", "game_id"]
    assert kwargs["update_columns"] == ["team_id"]


# ---- get_player_game_stats() against a real database ----
# Regression test for players missing from GET /games/{game_id}/player-stats:
# the function placed players by their player_team row with the highest
# season_id, which is the OLDEST season (season_id counts newest-first), so
# players whose old team was in neither side of the game were dropped.
# Runs inside a transaction that is always rolled back; skipped without a DB.

@pytest.fixture
def db_cursor():
    from src.backend.database.db_connection import get_db_connection
    try:
        conn = get_db_connection()
    except Exception:
        conn = None
    if not conn:
        pytest.skip("No database connection")
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT to_regclass('player_game'), "
                           "EXISTS (SELECT 1 FROM game WHERE game_id = %s)", (GAME_ID,))
            has_table, has_game = cursor.fetchone()
            if not has_game:
                pytest.skip(f"Game {GAME_ID} not in this database")
            assert has_table, "player_game table missing: apply migrations/0001_add_player_game.sql"
            yield cursor
    finally:
        conn.rollback()
        conn.close()


def test_player_is_placed_by_their_team_in_that_game_not_player_team(db_cursor):
    cur = db_cursor
    # A QB whose roster history (player_team) only has the Jets, in the season
    # with the highest season_id, but who played this game for the Browns.
    cur.execute("SELECT max(season_id) FROM season")
    oldest_season_id = cur.fetchone()[0]
    cur.execute("""
        INSERT INTO player (player_name, position_id, api_player_id)
        VALUES ('Regression Test QB', (SELECT position_id FROM position WHERE position_name = 'QB'), -902)
        RETURNING player_id
    """)
    player_id = cur.fetchone()[0]
    cur.execute("INSERT INTO player_team (api_player_id, team_id, season_id) VALUES (-902, %s, %s)",
                (JETS, oldest_season_id))
    cur.execute("INSERT INTO player_game (player_id, game_id, team_id) VALUES (%s, %s, %s)",
                (player_id, GAME_ID, BROWNS))
    cur.execute("INSERT INTO player_passing_stats (player_id, game_id, passing_completion, passing_attempted, passing_yards) "
                "VALUES (%s, %s, 31, 45, 290)", (player_id, GAME_ID))

    cur.execute("SELECT get_player_game_stats(%s)", (GAME_ID,))
    result = cur.fetchone()[0]

    home_ids = [p["player_id"] for p in result["home_team"]]
    away_ids = [p["player_id"] for p in result["away_team"]]
    assert -902 in home_ids
    assert -902 not in away_ids
    test_qb = next(p for p in result["home_team"] if p["player_id"] == -902)
    assert test_qb["stats"]["passing"]["passing_yards"] == 290


def test_player_with_only_return_stats_is_included(db_cursor):
    # The old function only looked at 6 of the 10 stat tables, so a player whose
    # only stats were kick returns was dropped.
    cur = db_cursor
    cur.execute("INSERT INTO player (player_name, api_player_id) VALUES ('Regression Test KR', -903) RETURNING player_id")
    player_id = cur.fetchone()[0]
    cur.execute("INSERT INTO player_game (player_id, game_id, team_id) VALUES (%s, %s, %s)",
                (player_id, GAME_ID, BENGALS))
    cur.execute("INSERT INTO player_kick_return_stats (player_id, game_id, total_kick_returns) VALUES (%s, %s, 3)",
                (player_id, GAME_ID))

    cur.execute("SELECT get_player_game_stats(%s)", (GAME_ID,))
    result = cur.fetchone()[0]

    assert -903 in [p["player_id"] for p in result["away_team"]]
