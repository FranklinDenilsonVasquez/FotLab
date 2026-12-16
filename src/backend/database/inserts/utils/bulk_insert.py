from psycopg2.extras import execute_values

# Generic bulk inserts.
# By default a row that already exists is left untouched (ON CONFLICT DO NOTHING).
# Pass update_columns to overwrite those columns from the new row instead
# (ON CONFLICT DO UPDATE), for tables where a re-run should correct stored data.
def bulk_insert(cursor, table_name, columns, values, conflict_columns, update_columns=None):
    if not values:
        return

    column_str = ", ".join(columns)
    conflict_str = ", ".join(conflict_columns)

    if update_columns:
        update_str = ", ".join(f"{col} = EXCLUDED.{col}" for col in update_columns)
        conflict_action = f"DO UPDATE SET {update_str}"
    else:
        conflict_action = "DO NOTHING"

    query = f"""
        INSERT INTO {table_name} ({column_str})
        VALUES %s
        ON CONFLICT({conflict_str}) {conflict_action}
    """

    execute_values(cursor, query, values)
