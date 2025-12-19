// src/db/schema.ts

export const CREATE_TABLES = {
  students: `
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY,
      generated_id TEXT,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      hostel_name TEXT,
      room_no TEXT NOT NULL,
      phone TEXT,
      join_date TEXT,
      total_amount REAL DEFAULT 2700,
      amount_paid REAL DEFAULT 0,
      pending REAL DEFAULT 2700,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `,
  payments: `
    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      student_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      date TEXT NOT NULL,
      notes TEXT,
      FOREIGN KEY (student_id) REFERENCES students (id)
    );
  `,
  attendance: `
    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      student_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      meal_type TEXT NOT NULL,
      status TEXT NOT NULL, -- Changed to TEXT to store 'PRESENT'/'CANCELLED'
      FOREIGN KEY (student_id) REFERENCES students (id)
    );
  `,
  // --- ADD THIS NEW TABLE ---
  extras: `
    CREATE TABLE IF NOT EXISTS extras (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      meal TEXT NOT NULL,
      count INTEGER NOT NULL
    );
  `
};