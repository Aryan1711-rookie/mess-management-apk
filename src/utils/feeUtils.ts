import { db } from "../db/index";

// --- Configuration ---
export const MONTHLY_FEE = 2700;
const AVG_DAYS = 30;
export const MEAL_RATE = MONTHLY_FEE / AVG_DAYS / 2; // = ₹45 per meal

interface FeeResult {
  studentId: string;
  baseFee: number;
  rebateCount: number;
  rebateAmount: number;
  finalFee: number;
}

/**
 * Calculates the fee for the UPCOMING month based on 
 * cancellations in the CURRENT month.
 * * @param studentId - The ID of the student
 * @param month - The month to check for rebates (0 = Jan, 11 = Dec)
 * @param year - The year of that month
 * @param exitDateStr - YYYY-MM-DD string of exit date (if applicable)
 */
export const calculateNextMonthFee = async (
  studentId: string, 
  month: number, 
  year: number
): Promise<FeeResult> => {
  
  // 1. Calculate Date Range for the month we are checking
  const startDate = new Date(year, month, 1).toISOString().split('T')[0];
  const endDate = new Date(year, month + 1, 0).toISOString().split('T')[0];

  try {
    // 2. Count "CANCELLED" meals from DB
    // (We assume you save 'status' as 'CANCELLED' in the attendance table)
    const result = await db.getAllAsync<{ count: number }>(`
      SELECT COUNT(*) as count 
      FROM attendance 
      WHERE student_id = ? 
      AND date >= ? 
      AND date <= ? 
      AND status = 'CANCELLED'
    `, [studentId, startDate, endDate]);

    const rebateCount = result[0]?.count || 0;
    
    // 3. Calculate Rebate
    // Example: 5 skipped meals * 45 = ₹225
    const rebateAmount = rebateCount * MEAL_RATE;

    // 4. Calculate Final Total
    // Example: 2700 - 225 = ₹2475
    const finalFee = MONTHLY_FEE - rebateAmount;

    return {
      studentId,
      baseFee: MONTHLY_FEE,
      rebateCount,
      rebateAmount,
      finalFee: Math.max(0, finalFee) // Ensure fee never goes negative
    };

  } catch (error) {
    console.error("Error calculating fee:", error);
    // Return default full fee if error
    return {
      studentId,
      baseFee: MONTHLY_FEE,
      rebateCount: 0,
      rebateAmount: 0,
      finalFee: MONTHLY_FEE
    };
  }
};

/**
 * Calculates the fee based on ACTUAL days present in the exit month.
 * It intelligently picks the start date:
 * - If joined this month -> Start form Join Date.
 * - If joined earlier -> Start from 1st of Month.
 */
export const calculateFinalExitFee = (exitDateStr: string, joinDateStr: string): number => {
  const exitDate = new Date(exitDateStr);
  const joinDate = new Date(joinDateStr);
  
  const year = exitDate.getFullYear();
  const month = exitDate.getMonth();
  
  // 1. Determine the Start Date for billing
  const firstDayOfMonth = new Date(year, month, 1);
  
  // Use the later date: Did they join AFTER the 1st of this month?
  // If yes, count from Join Date. If no, count from 1st.
  let effectiveStartDate = firstDayOfMonth;
  if (joinDate > firstDayOfMonth) {
      effectiveStartDate = joinDate;
  }

  // 2. Calculate Duration (Inclusive of start and end date)
  // Difference in milliseconds
  const diffTime = exitDate.getTime() - effectiveStartDate.getTime();
  // Convert to days + 1 for inclusive count
  const daysStayed = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

  if (daysStayed <= 0) return 0;

  // 3. Calculate Amount
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const dailyRate = MONTHLY_FEE / daysInMonth;
  
  return Math.ceil(dailyRate * daysStayed);
};