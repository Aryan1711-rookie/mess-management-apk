// src/types/payment.ts

export interface PaymentRecord {
  // Core Database Fields
  id: string;
  studentId: string;
  amount: number;
  date: string;       // Format: YYYY-MM-DD
  
  // UI Display Helpers (These come from joining with the Students table)
  studentName?: string;
  roomNo?: string;
  
  // Optional: Notes for the payment (e.g. "Google Pay", "Cash")
  notes?: string;
}

// --- Factory Helper (Optional) ---
export const createPayment = (
  studentId: string,
  amount: number,
  date: string = new Date().toISOString().split('T')[0]
): PaymentRecord => {
  return {
    id: Date.now().toString(), // Simple unique ID based on timestamp
    studentId,
    amount,
    date
  };
};