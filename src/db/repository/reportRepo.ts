import { db } from "../index";

export interface ReportData {
  financials: {
    totalCollected: number;
    totalPending: number;
    paidCount: number;
    pendingCount: number;
  };
  meals: {
    todayAM: number; // Present count for today
    todayPM: number;
    monthTotal: number; // (Active Students * Days * 2) - Cancelled + Extras
    totalExtras: number;
    totalCancelled: number;
  };
}

export const reportRepo = {
  getDashboardData: async (): Promise<ReportData> => {
    const today = new Date().toISOString().split('T')[0];
    const currentMonthStr = today.substring(0, 7); // "2025-12"
    
    // 1. FINANCIALS & STUDENT COUNTS
    // We get all students to calculate totals
    const students = await db.getAllAsync<any>(`SELECT * FROM students WHERE is_active = 1`);
    
    let totalCollected = 0;
    let totalPending = 0;
    let paidCount = 0;
    let pendingCount = 0;

    students.forEach(s => {
      totalCollected += s.amount_paid || 0;
      totalPending += s.pending || 0;
      if (s.pending <= 0) paidCount++;
      else pendingCount++;
    });

    // 2. MEAL STATS (Month to Date)
    // A. Count Cancellations this month
    const cancelledRows = await db.getAllAsync<any>(`
        SELECT COUNT(*) as count FROM attendance 
        WHERE date LIKE ? AND status = 'CANCELLED'
    `, [`${currentMonthStr}%`]);
    const totalCancelled = cancelledRows[0]?.count || 0;

    // B. Count Extras this month
    const extraRows = await db.getAllAsync<any>(`
        SELECT SUM(count) as total FROM extras 
        WHERE date LIKE ?
    `, [`${currentMonthStr}%`]);
    const totalExtras = extraRows[0]?.total || 0;

    // C. Calculate "Total Meals Served" Logic
    // Formula: (Active Students * DaysPassed * 2 meals) - Cancelled + Extras
    const daysPassed = new Date().getDate(); // e.g., 19th = 19 days
    const totalPotentialMeals = students.length * daysPassed * 2;
    const monthTotal = totalPotentialMeals - totalCancelled + totalExtras;

    // 3. TODAY'S MEALS (Projected)
    // Today's Present = Total Students - Today's Cancelled
    const todayCancelledAM = await db.getAllAsync<any>(
        `SELECT COUNT(*) as c FROM attendance WHERE date = ? AND meal_type = 'AM' AND status = 'CANCELLED'`, [today]
    );
    const todayCancelledPM = await db.getAllAsync<any>(
        `SELECT COUNT(*) as c FROM attendance WHERE date = ? AND meal_type = 'PM' AND status = 'CANCELLED'`, [today]
    );
    
    // Also fetch today's extras
    const extrasToday = await db.getAllAsync<any>(`SELECT * FROM extras WHERE date = ?`, [today]);
    let extraAM = 0, extraPM = 0;
    extrasToday.forEach((e: any) => {
        if(e.meal === 'AM') extraAM += e.count;
        if(e.meal === 'PM') extraPM += e.count;
    });

    return {
      financials: {
        totalCollected,
        totalPending,
        paidCount,
        pendingCount
      },
      meals: {
        todayAM: students.length - (todayCancelledAM[0]?.c || 0) + extraAM,
        todayPM: students.length - (todayCancelledPM[0]?.c || 0) + extraPM,
        monthTotal,
        totalExtras,
        totalCancelled
      }
    };
  }
};