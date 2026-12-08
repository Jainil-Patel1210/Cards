import pg from 'pg';
export const pool = new pg.Pool({connectionString:process.env.DATABASE_URL,max:5});
export async function migrate(){
  await pool.query(`CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT NOT NULL, picture TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id), expires_at TIMESTAMPTZ NOT NULL)`);
  await pool.query(`CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, state JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS match_results (room_code TEXT NOT NULL, round INTEGER NOT NULL, player_id TEXT NOT NULL REFERENCES players(id), points INTEGER NOT NULL, bid INTEGER NOT NULL, won BOOLEAN NOT NULL, played_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY(room_code,round,player_id))`);
  await pool.query(`ALTER TABLE match_results ADD COLUMN IF NOT EXISTS game TEXT NOT NULL DEFAULT 'kaali'`);
  await pool.query(`ALTER TABLE match_results ADD COLUMN IF NOT EXISTS coats INTEGER NOT NULL DEFAULT 0`);
}
