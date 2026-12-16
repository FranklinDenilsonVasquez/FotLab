-- Returns every player who appeared in a game, split into home_team and
-- away_team, with all of their stat groups for that game.
-- Backs GET /games/{game_id}/player-stats.
--
-- A player's side comes from player_game.team_id, the team they played for in
-- this game according to the game's own API response (see CONTEXT.md, "Player
-- Game Appearance", and docs/adr/0004-player-game-appearance-table.md).
-- It must not come from player_team: that table holds one roster team per
-- season, which is wrong for mid-season trades, and season_id is numbered
-- newest-first, so "latest season" lookups by season_id silently pick the
-- oldest one.
--
-- Safe to re-run: CREATE OR REPLACE.

CREATE OR REPLACE FUNCTION public.get_player_game_stats(p_game_id integer)
 RETURNS jsonb
 LANGUAGE plpgsql
AS $function$
BEGIN
	RETURN (
		WITH game_info AS (
			SELECT
				game_id,
				home_team_id,
				away_team_id
			FROM game
			WHERE game_id = p_game_id
		),

		base_player AS (
			SELECT
				p.player_id,
				p.api_player_id,
				p.player_name,
				pos.position_name,
				p.player_img,
				p.college,
				pg.team_id
			FROM player_game pg
			JOIN player p ON p.player_id = pg.player_id
			LEFT JOIN position pos ON pos.position_id = p.position_id
			WHERE pg.game_id = p_game_id
		),

		passing AS (
			SELECT * FROM player_passing_stats WHERE game_id = p_game_id
		),
		rushing AS (
			SELECT * FROM player_rushing_stats WHERE game_id = p_game_id
		),
		defense AS (
			SELECT * FROM player_defense_stats WHERE game_id = p_game_id
		),
		receiving AS (
			SELECT * FROM player_receiving_stats WHERE game_id = p_game_id
		),
		kicking AS (
			SELECT * FROM player_kicking_stats WHERE game_id = p_game_id
		),
		punting AS (
			SELECT * FROM player_punting_stats WHERE game_id = p_game_id
		),
		fumble AS (
			SELECT * FROM player_fumble_stats WHERE game_id = p_game_id
		),
		interception AS (
			SELECT * FROM player_interception_stats WHERE game_id = p_game_id
		),
		kick_return AS (
			SELECT * FROM player_kick_return_stats WHERE game_id = p_game_id
		),
		punt_return AS (
			SELECT * FROM player_punt_return_stats WHERE game_id = p_game_id
		),

		enriched AS (
			SELECT
				bp.*,
				jsonb_build_object(
					'passing', COALESCE(to_jsonb(pa) - 'player_id' - 'game_id', '{}'::jsonb),
					'rushing', COALESCE(to_jsonb(ru) - 'player_id' - 'game_id', '{}'::jsonb),
					'defense', COALESCE(to_jsonb(de) - 'player_id' - 'game_id', '{}'::jsonb),
					'receiving', COALESCE(to_jsonb(re) - 'player_id' - 'game_id', '{}'::jsonb),
					'kicking', COALESCE(to_jsonb(ki) - 'player_id' - 'game_id', '{}'::jsonb),
					'punting', COALESCE(to_jsonb(pu) - 'player_id' - 'game_id', '{}'::jsonb),
					'fumble', COALESCE(to_jsonb(fu) - 'player_id' - 'game_id', '{}'::jsonb),
					'interception', COALESCE(to_jsonb(inte) - 'player_id' - 'game_id', '{}'::jsonb),
					'kick_return', COALESCE(to_jsonb(kr) - 'player_id' - 'game_id', '{}'::jsonb),
					'punt_return', COALESCE(to_jsonb(pr) - 'player_id' - 'game_id', '{}'::jsonb)
				) AS stats
			FROM base_player bp
			LEFT JOIN passing pa ON pa.player_id = bp.player_id
			LEFT JOIN rushing ru ON ru.player_id = bp.player_id
			LEFT JOIN defense de ON de.player_id = bp.player_id
			LEFT JOIN receiving re ON re.player_id = bp.player_id
			LEFT JOIN kicking ki ON ki.player_id = bp.player_id
			LEFT JOIN punting pu ON pu.player_id = bp.player_id
			LEFT JOIN fumble fu ON fu.player_id = bp.player_id
			LEFT JOIN interception inte ON inte.player_id = bp.player_id
			LEFT JOIN kick_return kr ON kr.player_id = bp.player_id
			LEFT JOIN punt_return pr ON pr.player_id = bp.player_id
		)

		SELECT jsonb_build_object(
			'home_team',
				COALESCE(
					jsonb_agg(
						jsonb_build_object(
							'player_id', e.api_player_id,
							'player_name', e.player_name,
							'position', e.position_name,
							'player_img', e.player_img,
							'player_college', e.college,
							'stats', e.stats
						)
					) FILTER (WHERE e.team_id = g.home_team_id),
					'[]'::jsonb
				),
			'away_team',
				COALESCE(
					jsonb_agg(
						jsonb_build_object(
							'player_id', e.api_player_id,
							'player_name', e.player_name,
							'position', e.position_name,
							'player_img', e.player_img,
							'player_college', e.college,
							'stats', e.stats
						)
					) FILTER (WHERE e.team_id = g.away_team_id),
					'[]'::jsonb
				)
		)
		FROM enriched e
		CROSS JOIN game_info g
	);
END;
$function$;
