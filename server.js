import express from "express";
import bodyParser from "body-parser";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

import { initDB } from "./db.js";
import { hashPassword, checkPassword, issueToken, authMiddleware } from "./auth.js";
import { markAttendance, getAttendance, dailyPercentage } from "./attendance.js";

// Setup __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create Express app FIRST
const app = express();
app.use(bodyParser.json());
app.use(cors());

// Serve frontend
app.use(express.static(path.join(__dirname, "../frontend")));
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/index.html"));
});

// Init DB
const db = await initDB();

// ---------- API routes ----------

// Register
app.post("/api/register", async (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password || !["student", "staff"].includes(role)) {
    return res.status(400).json({ error: "Invalid payload" });
  }
  try {
    const hash = hashPassword(password);
    const result = await db.run(
      "INSERT INTO users(username,password,role) VALUES(?,?,?)",
      [username, hash, role]
    );
    res.json({ message: "Registered", user_id: result.lastID });
  } catch {
    res.status(409).json({ error: "Username exists" });
  }
});

// Login
app.post("/api/login", async (req, res) => {
  const { username, password } = req.body;
  const user = await db.get("SELECT * FROM users WHERE username = ?", [username]);
  if (!user || !checkPassword(password, user.password)) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  const token = issueToken({ id: user.id, role: user.role, username: user.username });
  res.json({ token, role: user.role, user_id: user.id, username: user.username });
});

// Staff: list students
app.get("/api/staff/students", authMiddleware, async (req, res) => {
  if (req.user.role !== "staff") return res.status(403).json({ error: "Forbidden" });
  const students = await db.all("SELECT id, username FROM users WHERE role='student'");
  res.json({ students });
});

// Staff: mark attendance
app.post("/api/staff/mark", authMiddleware, async (req, res) => {
  if (req.user.role !== "staff") return res.status(403).json({ error: "Forbidden" });
  const { student_id, status, date } = req.body;
  const d = date || new Date().toISOString().slice(0, 10);
  await markAttendance(db, student_id, d, status, req.user.id);
  const pct = await dailyPercentage(db, student_id, d);
  res.json({ message: "Marked", date: d, daily_percentage: pct, low_attendance_alert: pct < 75 });
});

// Staff: view student attendance
app.get("/api/staff/student/:id/attendance", authMiddleware, async (req, res) => {
  if (req.user.role !== "staff") return res.status(403).json({ error: "Forbidden" });
  const records = await getAttendance(db, req.params.id);
  res.json({ records });
});

// Student: check attendance
app.get("/api/student/attendance", authMiddleware, async (req, res) => {
  if (req.user.role !== "student") return res.status(403).json({ error: "Forbidden" });
  const d = req.query.date || new Date().toISOString().slice(0, 10);
  const pct = await dailyPercentage(db, req.user.id, d);
  res.json({ date: d, daily_percentage: pct || 0, low_attendance_alert: pct !== null && pct < 75 });
});

// ---------- Start server ----------
app.listen(5008, () => console.log("Server running at http://127.0.0.1:5008"));
