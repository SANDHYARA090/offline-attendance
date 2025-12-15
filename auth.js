import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const SECRET = "offline-secret-key";

export function hashPassword(password) {
  return bcrypt.hashSync(password, 8);
}

export function checkPassword(password, hash) {
  return bcrypt.compareSync(password, hash);
}

export function issueToken(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: "1d" });
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, SECRET);
  } catch {
    return null;
  }
}

export function authMiddleware(req, res, next) {
  const header = req.headers["authorization"];
  if (!header) return res.status(401).json({ error: "Unauthorized" });
  const token = header.split(" ")[1];
  const user = verifyToken(token);
  if (!user) return res.status(401).json({ error: "Unauthorized" });
  req.user = user;
  next();
}
