require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const { pool, initDb } = require("./db");
const { signToken, authRequired } = require("./auth");

const app = express();
app.use(cors());
app.use(express.json());
app.use((req, res, next) => { const p = req.query.__path; if (p) req.url = p; next(); });
app.use(async (req, res, next) => {
  try { await initDb(); next(); }
  catch (e) { console.error(e); res.status(500).json({ error: "Database belum siap: " + e.message }); }
});

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => {
  console.error(e); res.status(500).json({ error: e.message });
});

app.get("/", (req, res) => res.json({ status: "ok", app: "Chat Backend API (Vercel + Neon)" }));

app.post("/api/auth/register", wrap(async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: "Nama, email, dan password wajib diisi." });
  if (password.length < 6) return res.status(400).json({ error: "Password minimal 6 karakter." });
  const exists = await pool.query("SELECT id FROM users WHERE email = $1", [email.toLowerCase()]);
  if (exists.rowCount) return res.status(409).json({ error: "Email sudah terdaftar." });
  const { rows } = await pool.query(
    "INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING *",
    [name, email.toLowerCase(), bcrypt.hashSync(password, 10)]);
  res.status(201).json({ token: signToken(rows[0]), user: publicUser(rows[0]) });
}));

app.post("/api/auth/login", wrap(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: "Email dan password wajib diisi." });
  const { rows } = await pool.query("SELECT * FROM users WHERE email = $1", [email.toLowerCase()]);
  const user = rows[0];
  if (!user || !bcrypt.compareSync(password, user.password_hash))
    return res.status(401).json({ error: "Email atau password salah." });
  res.json({ token: signToken(user), user: publicUser(user) });
}));

app.get("/api/auth/me", authRequired, wrap(async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM users WHERE id = $1", [req.user.id]);
  if (!rows[0]) return res.status(404).json({ error: "Pengguna tidak ditemukan." });
  res.json({ user: publicUser(rows[0]) });
}));

app.post("/api/auth/logout", authRequired, (req, res) => res.json({ message: "Logout berhasil." }));

app.get("/api/contacts", authRequired, wrap(async (req, res) => {
  const { rows } = await pool.query(`
    SELECT u.id, u.name, u.email,
      (SELECT text FROM messages
        WHERE (sender_id = u.id AND receiver_id = $1)
           OR (sender_id = $1 AND receiver_id = u.id)
        ORDER BY id DESC LIMIT 1) AS last_message,
      (SELECT COUNT(*)::int FROM messages
        WHERE sender_id = u.id AND receiver_id = $1 AND is_read = false) AS unread
    FROM users u WHERE u.id <> $1 ORDER BY u.name`, [req.user.id]);
  res.json({ contacts: rows });
}));

app.get("/api/messages/:contactId", authRequired, wrap(async (req, res) => {
  const contactId = Number(req.params.contactId);
  const { rows } = await pool.query(`
    SELECT id, sender_id, receiver_id, text, is_read, created_at FROM messages
    WHERE (sender_id = $1 AND receiver_id = $2) OR (sender_id = $2 AND receiver_id = $1)
    ORDER BY id ASC`, [req.user.id, contactId]);
  await pool.query("UPDATE messages SET is_read = true WHERE sender_id = $1 AND receiver_id = $2",
    [contactId, req.user.id]);
  res.json({ messages: rows });
}));

app.post("/api/messages", authRequired, wrap(async (req, res) => {
  const { receiver_id, text } = req.body || {};
  if (!receiver_id || !text || !String(text).trim())
    return res.status(400).json({ error: "receiver_id dan text wajib diisi." });
  const receiver = await pool.query("SELECT id FROM users WHERE id = $1", [receiver_id]);
  if (!receiver.rowCount) return res.status(404).json({ error: "Penerima tidak ditemukan." });
  const { rows } = await pool.query(
    "INSERT INTO messages (sender_id, receiver_id, text) VALUES ($1, $2, $3) RETURNING *",
    [req.user.id, receiver_id, String(text).trim()]);
  res.status(201).json({ message: rows[0] });
}));

module.exports = app;

