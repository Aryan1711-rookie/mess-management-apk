import { db } from "../index";

export interface PaymentRecord {
  id: string;
  studentId: string;
  studentName: string;
  amount: number;
  date: string;
  roomNo?: string;
}

export const paymentRepo = {
  // 1. Add Payment & Update Student Balance
  addPayment: async (payment: { id: string; studentId: string; amount: number; date: string }) => {
    try {
      // A. Insert Payment Record
      await db.runAsync(
        `INSERT INTO payments (id, student_id, amount, date) VALUES (?, ?, ?, ?)`,
        [payment.id, payment.studentId, payment.amount, payment.date]
      );

      // B. Update Student Totals (SQL Math)
      await db.runAsync(
        `UPDATE students 
         SET amount_paid = amount_paid + ?, 
             pending = pending - ? 
         WHERE id = ?`,
        [payment.amount, payment.amount, payment.studentId]
      );
      
      return true;
    } catch (error) {
      console.error("Payment Transaction Failed:", error);
      throw error;
    }
  },

  // 2. Get All Payments with Student Details (JOIN)
  getAllPayments: async (): Promise<PaymentRecord[]> => {
    try {
      const result = await db.getAllAsync<any>(`
        SELECT p.id, p.amount, p.date, s.first_name, s.last_name, s.room_no 
        FROM payments p
        JOIN students s ON p.student_id = s.id
        ORDER BY p.date DESC, p.id DESC
      `);

      return result.map(row => ({
        id: row.id,
        studentId: row.student_id, // Note: might be undefined in result if not selected, but implied by join
        studentName: `${row.first_name} ${row.last_name}`,
        amount: row.amount,
        date: row.date,
        roomNo: row.room_no
      }));
    } catch (error) {
      console.error("Fetch Payments Failed:", error);
      return [];
    }
  }
};