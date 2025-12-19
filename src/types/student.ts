// src/types/student.ts

export const MONTHLY_FEE = 2700;

export interface Student {
  id: string;         // "137" (String version of slNo for UI keys)
  slNo: number;       // 137 (The actual integer Primary Key)
  generatedId: string; // "rahul101sharma"
  firstName: string;
  lastName: string;
  hostelName: string;
  roomNo: string;
  phone: string;
  joinDate: string;   
  
  // Financials
  totalAmount: number;
  amountPaid: number;
  pending: number;
  
  label: number;      
}

export const calculateProRataFee = (dateString: string): number => {
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return MONTHLY_FEE; 
  const year = date.getFullYear();
  const month = date.getMonth(); 
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const joinDay = date.getDate();
  const daysActive = daysInMonth - joinDay + 1;
  if (daysActive <= 0) return 0; 
  const dailyRate = MONTHLY_FEE / daysInMonth;
  return Math.ceil(dailyRate * daysActive);
};

export const createStudent = (
  firstName: string, 
  lastName: string, 
  hostelName: string,
  roomNo: string, 
  phone: string = "",
  joinDate: string = new Date().toISOString().split('T')[0],
  slNo: number 
): Student => {
  
  // 1. Generate the readable reference ID (Optional, strictly for display)
  const generatedId = `${firstName.toLowerCase().trim()}${roomNo.trim()}${lastName.toLowerCase().trim()}`;
  
  // 2. Financials
  const totalAmount = calculateProRataFee(joinDate);

  return {
    id: slNo.toString(), // The Primary Key (as string for FlatList)
    slNo: slNo,          // The actual Integer Primary Key
    generatedId,
    
    firstName,
    lastName,
    hostelName,
    roomNo,
    phone,
    joinDate,
    
    totalAmount,
    amountPaid: 0,
    pending: totalAmount - 0,
    
    label: slNo,
  };
};