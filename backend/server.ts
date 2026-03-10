import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import db from './db';
import { v4 as uuidv4 } from 'uuid';

const EXERCISE_DATA_PATH = path.join(__dirname, 'data', 'exercises.json');
let localExercises: any[] = [];

try {
  if (fs.existsSync(EXERCISE_DATA_PATH)) {
    localExercises = JSON.parse(fs.readFileSync(EXERCISE_DATA_PATH, 'utf-8'));
    console.log(`Loaded ${localExercises.length} exercises from local database.`);
  }
} catch (err) {
  console.error('Failed to load local exercises:', err);
}

const GITHUB_IMAGE_BASE = 'https://github.com/yuhonas/free-exercise-db/raw/main/exercises';

const app = express();
const port = parseInt(process.env.PORT || '3000', 10);

app.use(cors());
app.use(express.json());

// ── In production, serve the built frontend ──────────────────────────────
const isProduction = process.env.NODE_ENV === 'production';
if (isProduction) {
  const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
  app.use(express.static(frontendDist));
}

// ── Local Exercise DB Endpoints ──────────────────────────────────────────

// Search exercises by name (fuzzy)
app.get('/api/exercises/search', (req, res) => {
  const { query = '', bodyParts, equipments, limit = '10', after } = req.query;
  
  let filtered = localExercises;

  // Filter by name (fuzzy)
  if (query) {
    const q = (query as string).toLowerCase();
    filtered = filtered.filter(ex => ex.name.toLowerCase().includes(q));
  }

  // Filter by body parts (primaryMuscles in local db)
  if (bodyParts) {
    const parts = (bodyParts as string).toLowerCase().split(',');
    filtered = filtered.filter(ex => 
      ex.primaryMuscles.some((m: string) => parts.includes(m.toLowerCase()))
    );
  }

  // Filter by equipment
  if (equipments) {
    const eqs = (equipments as string).toLowerCase().split(',');
    filtered = filtered.filter(ex => 
      eqs.includes(ex.equipment?.toLowerCase() || '')
    );
  }

  // Map to frontend schema
  const mapped = filtered.map(ex => ({
    exerciseId: ex.id,
    name: ex.name,
    bodyParts: ex.primaryMuscles,
    equipments: [ex.equipment].filter(Boolean),
    targetMuscles: ex.primaryMuscles,
    secondaryMuscles: ex.secondaryMuscles,
    imageUrl: ex.images && ex.images.length > 0 
      ? `${GITHUB_IMAGE_BASE}/${encodeURIComponent(ex.id)}/0.jpg`
      : null,
    keywords: []
  }));

  // Pagination (simple offset for local)
  const limitNum = Math.min(Number(limit), 25);
  const startIdx = after ? mapped.findIndex(m => m.exerciseId === after) + 1 : 0;
  const results = mapped.slice(startIdx, startIdx + limitNum);
  const lastItemAt = results.length > 0 ? results[results.length - 1].exerciseId : null;
  const nextCursor = (startIdx + results.length < mapped.length) ? lastItemAt : null;

  res.json({
    success: true,
    data: {
      exercises: results,
      nextCursor: nextCursor,
      totalResults: mapped.length
    }
  });
});

// Get all body parts for filter options
app.get('/api/exercises/bodyparts', (_req, res) => {
  const parts = new Set<string>();
  localExercises.forEach(ex => {
    ex.primaryMuscles.forEach((m: string) => parts.add(m));
  });
  res.json({ success: true, data: Array.from(parts).sort() });
});

// Get all equipment types for filter options
app.get('/api/exercises/equipments', (_req, res) => {
  const eqs = new Set<string>();
  localExercises.forEach(ex => {
    if (ex.equipment) eqs.add(ex.equipment);
  });
  res.json({ success: true, data: Array.from(eqs).sort() });
});

// 2. Get All Workouts (History List)
app.get('/api/workouts', (req, res) => {
  const query = `
    SELECT 
      w.date, 
      COUNT(DISTINCT e.id) as totalExercises,
      COUNT(s.id) as totalSets
    FROM workouts w
    LEFT JOIN exercises e ON w.id = e.workout_id
    LEFT JOIN sets s ON e.id = s.exercise_id
    GROUP BY w.date
    ORDER BY w.date DESC
  `;

  db.all(query, [], (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error fetching workouts' });
    }
    res.json(rows);
  });
});

// 3. Get Specific Workout Details by Date
app.get('/api/workouts/:date', (req, res) => {
  const { date } = req.params;

  // First check if workout exists
  db.get(`SELECT id FROM workouts WHERE date = ?`, [date], (err, workout: any) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!workout) return res.status(404).json({ error: 'Workout not found' });

    // Fetch exercises
    db.all(`SELECT id as exerciseId, name FROM exercises WHERE workout_id = ?`, [workout.id], (err, exercises: any[]) => {
      if (err) return res.status(500).json({ error: 'Database error' });

      // If no exercises yet, return empty workout structure
      if (exercises.length === 0) {
         return res.json({ date, exercises: [] });
      }

      // Fetch all sets for this workout's exercises
      const exerciseIds = exercises.map(e => e.exerciseId);
      const placeholders = exerciseIds.map(() => '?').join(',');
      
      db.all(`SELECT id, exercise_id, weight, reps, set_number FROM sets WHERE exercise_id IN (${placeholders}) ORDER BY set_number ASC`, exerciseIds, (err, sets: any[]) => {
        if (err) return res.status(500).json({ error: 'Database error' });

        // Map sets to their respective exercises
        const formattedExercises = exercises.map(ex => {
          return {
            exerciseId: ex.exerciseId,
            name: ex.name,
            sets: sets.filter(s => s.exercise_id === ex.exerciseId).map(s => ({
              id: s.id,
              weight: s.weight,
              reps: s.reps
            }))
          };
        });

        res.json({ date, exercises: formattedExercises });
      });
    });
  });
});

// 4. Save/Update a Workout (Upsert)
app.post('/api/workouts/:date', (req, res) => {
  const { date } = req.params;
  const { exercises } = req.body;

  if (!exercises) {
      return res.status(400).json({error: 'Invalid payload'});
  }

  db.serialize(() => {
    db.run("BEGIN TRANSACTION");

    // 1. Find or create the workout for this date
    db.get(`SELECT id FROM workouts WHERE date = ?`, [date], (err, workout: any) => {
      if (err) {
         db.run("ROLLBACK");
         return res.status(500).json({ error: 'Database error' });
      }

      let workoutId: string;
      if (workout) {
        workoutId = workout.id;
        db.run(`DELETE FROM exercises WHERE workout_id = ?`, [workoutId], function(err) {
            if(err) { db.run("ROLLBACK"); return res.status(500).json({ error: 'Database error' }); }
            insertExercisesAndSets(workoutId);
        });
      } else {
        workoutId = uuidv4();
        db.run(`INSERT INTO workouts (id, date) VALUES (?, ?)`, [workoutId, date], function(err) {
            if(err) { db.run("ROLLBACK"); return res.status(500).json({ error: 'Database error' }); }
            insertExercisesAndSets(workoutId);
        });
      }

      function insertExercisesAndSets(wId: string) {
          if (exercises.length === 0) {
              db.run("COMMIT");
              return res.json({ success: true, message: 'Saved empty workout' });
          }

          let exercisesInserted = 0;
          let hasErrror = false;

          exercises.forEach((ex: any) => {
              if(hasErrror) return;

              const instanceExerciseId = uuidv4(); 
              
              db.run(`INSERT INTO exercises (id, workout_id, name) VALUES (?, ?, ?)`, [instanceExerciseId, wId, ex.name], function(err) {
                  if (err) { hasErrror = true; db.run("ROLLBACK"); return res.status(500).json({ error: 'Database error' }); }
                  
                  // Insert Sets
                  if (ex.sets && ex.sets.length > 0) {
                      const stmtLine = `INSERT INTO sets (id, exercise_id, weight, reps, set_number) VALUES (?, ?, ?, ?, ?)`;
                      
                      ex.sets.forEach((setItem: any, idx: number) => {
                          const setId = setItem.id || uuidv4();
                          db.run(stmtLine, [setId, instanceExerciseId, setItem.weight, setItem.reps, idx], (err) => {
                              if(err) console.error("set insert error", err);
                          });
                      });
                  }

                  exercisesInserted++;
                  if (exercisesInserted === exercises.length && !hasErrror) {
                       db.run("COMMIT");
                       res.json({ success: true });
                  }
              });
          });
      }
    });
  });
});

// ── SPA fallback: serve index.html for all non-API routes in production ──
if (isProduction) {
  const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
  app.get('*', (_req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.listen(port, '0.0.0.0', () => {
  console.log(`GymLog API listening at http://0.0.0.0:${port}`);
});
