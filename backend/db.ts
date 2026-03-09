import sqlite3 from 'sqlite3';
import path from 'path';
import { mkdirSync } from 'fs';

// In production on Render, use the persistent disk mount path.
// Locally, store in backend/data/
const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');

// Ensure the data directory exists
try {
  mkdirSync(dataDir, { recursive: true });
} catch (e) {
  // directory already exists, ignore
}

const dbPath = path.join(dataDir, 'gymlog.sqlite');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database', err.message);
  } else {
    console.log(`Connected to SQLite at ${dbPath}`);
    
    // Enable foreign keys
    db.run('PRAGMA foreign_keys = ON;', (error) => {
        if(error) {
            console.error("Pragma error:", error);
        }
    });

    db.serialize(() => {
      // Workouts table
      db.run(`CREATE TABLE IF NOT EXISTS workouts (
        id TEXT PRIMARY KEY,
        date TEXT UNIQUE NOT NULL
      )`);

      // Exercises table (belonging to a workout)
      db.run(`CREATE TABLE IF NOT EXISTS exercises (
        id TEXT PRIMARY KEY,
        workout_id TEXT NOT NULL,
        name TEXT NOT NULL,
        FOREIGN KEY (workout_id) REFERENCES workouts (id) ON DELETE CASCADE
      )`);

      // Sets table (belonging to an exercise)
      db.run(`CREATE TABLE IF NOT EXISTS sets (
        id TEXT PRIMARY KEY,
        exercise_id TEXT NOT NULL,
        weight REAL NOT NULL,
        reps INTEGER NOT NULL,
        set_number INTEGER NOT NULL,
        FOREIGN KEY (exercise_id) REFERENCES exercises (id) ON DELETE CASCADE
      )`);
    });
  }
});

export default db;
