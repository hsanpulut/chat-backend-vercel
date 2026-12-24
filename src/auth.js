const jwt = require("jsonwebtoken");
function signToken(user) {
  return jwt.sign({ id: user.id, email: user.email, name: user.name },
    process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "7d" });
}
function authRequired(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Token tidak ada. Silakan login." });
  try { req.user = jwt.verify(token, process.env.JWT_SECRET); next(); }
  catch { return res.status(401).json({ error: "Token tidak valid atau sudah kedaluwarsa." }); }
}
module.exports = { signToken, authRequired };

