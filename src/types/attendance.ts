// src/types/attendance.ts

export type MealSlot = "AM" | "PM";
export type AttendanceStatus = "PRESENT" | "CANCELLED";

export interface AttendanceRecord {
  id: string;          // Primary Key (usually format: "studentId_date_meal")
  studentId: string;   // Foreign Key to Student
  date: string;        // YYYY-MM-DD
  meal: MealSlot;      // "AM" or "PM"
  status: AttendanceStatus; 
}