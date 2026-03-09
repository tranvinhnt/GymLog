import express from 'express';
import cors from 'cors';
import path from 'path';
import db from './db';
import { v4 as uuidv4 } from 'uuid';

const EXERCISE_DB_BASE = 'https://exercisedbv2.ascendapi.com/api/v1';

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

// ── ExerciseDB Proxy Endpoints ──────────────────────────────────────────

// Search exercises by name (fuzzy)
app.get('/api/exercises/search', async (req, res) => {
  try {
    const { query = '', bodyParts, equipments, limit = '10', after } = req.query;
    const params = new URLSearchParams();
    if (query) params.set('name', query as string);
    if (bodyParts) params.set('bodyParts', bodyParts as string);
    if (equipments) params.set('equipments', equipments as string);
    params.set('limit', String(Math.min(Number(limit), 25)));
    if (after) params.set('after', after as string);

    const response = await fetch(`${EXERCISE_DB_BASE}/exercises?${params.toString()}`);
    if (!response.ok) {
      const text = await response.text();
      console.error('ExerciseDB error:', response.status, text);
      return res.status(response.status).json({ error: 'ExerciseDB API error' });
    }
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('ExerciseDB proxy error:', err);
    res.status(500).json({ error: 'Failed to fetch from ExerciseDB' });
  }
});

// Get all body parts for filter options
app.get('/api/exercises/bodyparts', async (_req, res) => {
  try {
    const response = await fetch(`${EXERCISE_DB_BASE}/bodyparts`);
    if (!response.ok) return res.status(response.status).json({ error: 'ExerciseDB API error' });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('ExerciseDB bodyparts error:', err);
    res.status(500).json({ error: 'Failed to fetch body parts' });
  }
});

// Get all equipment types for filter options
app.get('/api/exercises/equipments', async (_req, res) => {
  try {
    const response = await fetch(`${EXERCISE_DB_BASE}/equipments`);
    if (!response.ok) return res.status(response.status).json({ error: 'ExerciseDB API error' });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('ExerciseDB equipments error:', err);
    res.status(500).json({ error: 'Failed to fetch equipment' });
  }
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
