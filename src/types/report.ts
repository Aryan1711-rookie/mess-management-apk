export interface DailyReport {
  date: string;
  amCount: number;
  pmCount: number;
}

export interface MonthlyReport {
  month: string;
  totalMeals: number;
  paidStudents: number;
  pendingStudents: number;
}
