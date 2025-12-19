import { db } from "../index";
import { AttendanceRecord } from "../../types/attendance";

export const attendanceRepo = {
  // 1. Get all attendance for a specific month (YYYY-MM)
  getAttendanceByMonth: async (year: number, month: number) => {
    // SQLite format for month: '2025-05%'
    const monthStr = `${year}-${(month + 1).toString().padStart(2, '0')}%`;
    
    // Fetch Attendance
    const rows = await db.getAllAsync<any>(`
      SELECT * FROM attendance WHERE date LIKE ?
    `, [monthStr]);

    // Fetch Extras (Assuming a simple table or storage, here we mock it or use a separate table)
    // For simplicity, let's assume extras are stored in a separate table 'extras'
    // You might need to add: CREATE TABLE IF NOT EXISTS extras (id TEXT PRIMARY KEY, date TEXT, meal TEXT, count INTEGER);
    const extraRows = await db.getAllAsync<any>(`
      SELECT * FROM extras WHERE date LIKE ?
    `, [monthStr]);

    return { attendance: rows, extras: extraRows };
  },

  // 2. Mark Attendance (Present/Cancelled)
  markAttendance: async (record: AttendanceRecord) => {
    await db.runAsync(`
      INSERT OR REPLACE INTO attendance (id, student_id, date, meal_type, status)
      VALUES (?, ?, ?, ?, ?)
    `, [record.id, record.studentId, record.date, record.meal, record.status]);
  },

  // 3. Remove Attendance (When toggling off)
  removeAttendance: async (id: string) => {
    await db.runAsync(`DELETE FROM attendance WHERE id = ?`, [id]);
  },

  // 4. Save Extras
  saveExtras: async (date: string, meal: string, count: number) => {
    const id = `${date}_${meal}_extras`;
    await db.runAsync(`
        INSERT OR REPLACE INTO extras (id, date, meal, count)
        VALUES (?, ?, ?, ?)
    `, [id, date, meal, count]);
  }
};

export const debugCheckAttendance = async () => {
  try {
    const allRows = await db.getAllAsync('SELECT * FROM attendance');
    console.log("📊 CURRENT DB DUMP:", JSON.stringify(allRows, null, 2));
    return allRows.length;
  } catch (e) {
    console.error("Debug failed", e);
    return 0;
  }
};
