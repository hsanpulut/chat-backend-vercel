const { Pool } = require("pg");
const bcrypt = require("bcryptjs");

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL belum diisi.");
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 5,
});

let ready = null;
function initDb() {
  if (!ready) {
    ready = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ DEFAULT now()
        );
        CREATE TABLE IF NOT EXISTS messages (
          id SERIAL PRIMARY KEY,
          sender_id INTEGER NOT NULL REFERENCES users(id),
          receiver_id INTEGER NOT NULL REFERENCES users(id),
          text TEXT NOT NULL,
          is_read BOOLEAN DEFAULT false,
          created_at TIMESTAMPTZ DEFAULT now()
        );
      `);
      const demo = await pool.query("SELECT id FROM users WHERE email = $1", ["demo@chat.id"]);
      if (demo.rowCount === 0) {
        await pool.query(
          "INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3)",
          ["Pengguna Demo", "demo@chat.id", bcrypt.hashSync("demo123", 10)]
        );
      }
    })();
  }
  return ready;
}

module.exports = { pool, initDb };

