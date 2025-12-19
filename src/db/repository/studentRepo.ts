import { db } from "../index";
import { Student } from "../../types/student";

export const insertStudent = async (student: Student) => {
  await db.runAsync(`
    INSERT INTO students (
      id, generated_id, first_name, last_name, hostel_name, room_no, phone, join_date, total_amount, amount_paid, pending
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [
    student.slNo,       // <--- id (Primary Key) is the integer SlNo
    student.generatedId,
    student.firstName,
    student.lastName,
    student.hostelName,
    student.roomNo,
    student.phone,
    student.joinDate,
    student.totalAmount,
    student.amountPaid,
    student.pending
  ]);
};

export const getAllStudents = async (): Promise<Student[]> => {
  const result = await db.getAllAsync<any>(`SELECT * FROM students ORDER BY id ASC`);
  
  return result.map(row => ({
    id: row.id.toString(), // Convert number back to string for UI
    slNo: row.id,          // The integer value
    generatedId: row.generated_id,
    firstName: row.first_name,
    lastName: row.last_name,
    hostelName: row.hostel_name,
    roomNo: row.room_no,
    phone: row.phone,
    joinDate: row.join_date,
    totalAmount: row.total_amount,
    amountPaid: row.amount_paid,
    pending: row.pending,
    label: row.id
  }));
};

export const updateStudent = async (student: Student) => {
  try {
    await db.runAsync(`
      UPDATE students
      SET first_name = ?, 
          last_name = ?, 
          hostel_name = ?, 
          room_no = ?, 
          phone = ?
      WHERE id = ?
    `, [
      student.firstName,
      student.lastName,
      student.hostelName,
      student.roomNo,
      student.phone,
      student.slNo // We use the Serial No (Primary Key) to find the right student
    ]);
  } catch (error) {
    console.error("Update failed:", error);
    throw error;
  }
};

// --- NEW FUNCTION: Delete Student ---
export const deleteStudent = async (slNo: number) => {
  try {
    await db.runAsync(`DELETE FROM students WHERE id = ?`, [slNo]);
    console.log(`Deleted student with SlNo: ${slNo}`);
  } catch (error) {
    console.error("Delete failed:", error);
    throw error;
  }
};

export const deactivateStudent = async (slNo: number, finalFee: number) => {
  // 1. Calculate new pending amount (Final Fee - Already Paid)
  // We need to fetch current paid amount first to be accurate, 
  // but usually we can calculate it in the query or app logic.
  // For simplicity, we update the TOTAL amount to the new pro-rata fee.
  // The 'pending' column should automatically be updated in logic or triggers, 
  // but here we will do a direct update: pending = finalFee - amount_paid.
  
  await db.runAsync(`
    UPDATE students
    SET is_active = 0,
        total_amount = ?,
        pending = ? - amount_paid
    WHERE id = ?
  `, [finalFee, finalFee, slNo]);
};


// src/db/repository/studentRepo.ts

// src/db/repository/studentRepo.ts

export const getStudentExitStats = async (studentId: number, joinDateStr: string) => {
  const today = new Date();
  const currentHour = today.getHours(); // 0-23 (Local Time)
  
  // 1. Get Robust Local Date Strings (Fixes the UTC bug)
  // This ensures that if it's Dec 19th on your phone, the string is '2025-12-19'
  const toLocalISO = (d: Date) => {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const todayStr = toLocalISO(today);
  
  // 2. Parse Join Date safely
  const joinDate = new Date(joinDateStr);
  const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  
  // 3. Determine Start Date (Later of: 1st of Month OR Join Date)
  let effectiveStartDate = firstDayOfMonth;
  
  // Compare timestamps to be safe
  if (joinDate.getTime() > firstDayOfMonth.getTime()) {
      effectiveStartDate = joinDate;
  }
  const effectiveStartStr = toLocalISO(effectiveStartDate);

  // 4. Calculate "Full Days" (Days strictly BEFORE today)
  // We explicitly create new Date objects from the YYYY-MM-DD strings to force midnight-to-midnight calculation
  const startObj = new Date(effectiveStartStr);
  const endObj = new Date(todayStr);
  
  const diffTime = endObj.getTime() - startObj.getTime();
  const fullDaysPrior = Math.floor(diffTime / (1000 * 60 * 60 * 24)); 
  
  // 5. Calculate Last Day Meals (Today)
  let lastDayMeals = 0;
  if (currentHour < 14) {
      // Before 2 PM: Only Lunch (1)
      lastDayMeals = 1; 
  } else {
      // After 2 PM: Lunch + Dinner (2)
      lastDayMeals = 2;
  }
  
  // 6. Total Calculation
  // If join date is today, fullDaysPrior is 0.
  const totalPossibleMeals = (Math.max(0, fullDaysPrior) * 2) + lastDayMeals;
  const daysStayed = Math.max(0, fullDaysPrior) + 1; // +1 includes today

  // 7. Count Cancelled Meals from DB
  const cancelledResult = await db.getAllAsync<{ c: number }>(`
    SELECT COUNT(*) as c 
    FROM attendance 
    WHERE student_id = ? 
    AND date >= ? 
    AND date <= ? 
    AND status = 'CANCELLED'
  `, [studentId, effectiveStartStr, todayStr]);

  const cancelledCount = cancelledResult[0]?.c || 0;
  const actualPresentMeals = Math.max(0, totalPossibleMeals - cancelledCount);

  // 8. Financials
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const dailyRate = 2700 / daysInMonth;
  const mealRate = dailyRate / 2; 

  const finalPayable = Math.ceil(actualPresentMeals * mealRate);
  const baseAmount = Math.ceil(totalPossibleMeals * mealRate);
  const rebateAmount = Math.ceil(cancelledCount * mealRate);

  return {
    startDate: effectiveStartStr,
    endDate: todayStr,
    daysStayed,
    totalPossibleMeals, 
    cancelledCount,
    actualPresentMeals,
    baseAmount,
    rebateAmount,
    finalPayable
  };
};

export const studentRepo = {
  addStudent: insertStudent,
  getAllStudents,
  updateStudent,
  deleteStudent,
  deactivateStudent,
  getStudentExitStats
};

export const debugPrintStudents = async () => {
  try {
    const rows = await db.getAllAsync<any>(`SELECT * FROM students`);

    console.log("========== STUDENTS TABLE ==========");
    console.log("Total rows:", rows.length);

    rows.forEach((row, index) => {
      console.log(`Row ${index + 1}:`, row);
    });

    console.log("========== END ==========");
  } catch (err) {
    console.error("Failed to read students table:", err);
  }
};