## Project Overview

## Commands

### Backend (FastAPI)

Run from the project root with the virtual environment activated (`src/backend/venv`):

```bash
# Start the API server
uvicorn src.backend.main:app --reload

# Run ETL scripts manually (example: insert all data)
python -m src.backend.scripts.insert_all

# Run standings-specific ETL
python -m src.backend.scripts.insert_standings
```

### Environment

The API plan covers any season.

## Architecture

### Data Flow

### Backend (`src/backend/`)

- Player stats are stored in seperate tables per stat group, not a single unified table.

- The API response for player stats uses fractional strings for some fields (e.g., `"13/19"` for completions/attempts, `"3/4"` for FG made/attempted) — the normalizers and insert code split these manually.

### Frontend (`src/frontend/src/`)

State is managed entirely with **Zustand** stores in `store/`:

Components in `components/` follow a flat directory per feature (e.g., `Standings/`, `PlayerCard/`, `GameList/`). Standings are fetched as a flat list and grouped into conference → division by `utils/groupStandings.js` before rendering.

## Important Conventions

- All DB connections are opened and closed per request inside service functions using `get_db_connection()`. There is no connection pooling.
- The `player` table stores the API's `api_player_id` as a separate column; internal `player_id` (SERIAL) is used for FK relationships. Use `api_player_id` when joining to API responses.
- The `schema.sql` contains both old commented-out MySQL DDL and the active PostgreSQL DDL — the PostgreSQL tables are the live ones.
- ETL scripts use `ON CONFLICT ... DO UPDATE` / `DO NOTHING` for idempotent inserts.
- Position-to-stats-model mapping lives in `core/position_model_mapping.py`; when adding a new position or stat model, update both `POSITION_MODEL_MAP_PER_SEASON` and `POSITION_MODEL_MAP_PER_GAME`.
- The team a player played for in a game comes from `player_game` (written at ingestion from the game's API response), never from `player_team`, which holds one roster team per season and is wrong for mid-season trades. See `docs/adr/0004-player-game-appearance-table.md`.
- `season_id` is numbered newest-first (1 = 2025). Never order or compare by `season_id` to find the latest season; use `season.season_year`.
- Postgres functions live in `src/backend/database/functions/` and schema changes for existing databases in `src/backend/database/migrations/`. Edit the file and re-apply it; never change a function only in the database.
- API responses sometimes use fractional strings (`13/19`, `3/4`) that must be normalized manually.
- `player_id` is the internal PK; `api_player_id` should be used when matching external API data.
- ETL scripts must remain idempotent (`ON CONFLICT DO UPDATE/NOTHING`).
- Position mappings live in `core/position_model_mapping.py`; update both season and game maps when adding positions.

## Development Workgflows

Before implementing:

1. Analyze exisitng code.
2. Identify reusable components/functions.
3. Identify existing patterns and conversions.
4. Implement new functionality using those patterns.
5. Present a short plan.
6. Wait for approval before major refactors.

After implementing:

1. Run tests if available
2. Explain architectural decisions.
3. Prefer minimal changes over rewrites.

## Comments

Write comments for a developer who knows the language but is new to this project.

- Explain **why**, not what: business rules, tradeoffs, workarounds, non-obvious constraints.
- Don't comment code that is already clear. Prefer a better name over a comment.
- Keep inline comments to 1-2 lines, placed above the code they describe.
- Add a short docstring to exported/public functions only when the name and types don't tell the full story (side effects, units, edge cases, errors thrown).
- When you change code, update or remove any comment it makes outdated.
- Never leave commented-out code or comments about the edit itself ("added this", "fixed bug", "new version").
- Format TODOs as `TODO: <what> - <why it's not done yet>`.

Example:

```ts
// Bad: loop through the games and skip null scores
// Good: scores are null until kickoff, so skip those games to avoid skewing averages
```
