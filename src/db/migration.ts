// src/db/migrations.ts
import { db } from './index';
import { CREATE_TABLES } from './schema';

export const initDatabase = async () => {
  try {
    await db.execAsync(CREATE_TABLES.students);
    await db.execAsync(CREATE_TABLES.payments);
    await db.execAsync(CREATE_TABLES.attendance);
    await db.execAsync(CREATE_TABLES.extras); // <--- ADD THIS LINE
    console.log('✅ Database tables initialized successfully');
  } catch (error) {
    console.error('❌ Database init failed:', error);
  }
};