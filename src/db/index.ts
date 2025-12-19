// src/db/index.ts
import * as SQLite from 'expo-sqlite';

// Open the database synchronously or asynchronously depending on Expo SDK version
// For Expo SDK 50+:
export const db = SQLite.openDatabaseSync('mess.db');

// If you are on an older version and getting errors, use:
// const db = SQLite.openDatabase('mess.db');