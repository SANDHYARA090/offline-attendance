export async function markAttendance(db, studentId, date, status, staffId) {
  await db.run(
    `INSERT INTO attendance(student_id, date, status, marked_by_staff_id)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(student_id, date)
     DO UPDATE SET status=excluded.status, marked_by_staff_id=excluded.marked_by_staff_id`,
    [studentId, date, status, staffId]
  );
}

export async function getAttendance(db, studentId) {
  return db.all(
    `SELECT date, status, marked_by_staff_id, created_at
     FROM attendance WHERE student_id = ? ORDER BY date DESC`,
    [studentId]
  );
}

export async function dailyPercentage(db, studentId, date) {
  const row = await db.get(
    `SELECT status FROM attendance WHERE student_id = ? AND date = ?`,
    [studentId, date]
  );
  if (!row) return null;
  return row.status === "present" ? 100 : 0;
}
