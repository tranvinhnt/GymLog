import type { ExerciseEntry, GymlogSummary, Workout, ExerciseDBResponse } from '../types';

// In production the frontend is served by the backend (same origin),
// so we use a relative /api path. In dev, proxy to localhost:3000.
const API_BASE = import.meta.env.PROD ? '/api' : 'http://localhost:3000/api';

export const api = {
  // Search exercises from ExerciseDB via backend proxy
  async searchExercises(params: {
    query?: string;
    bodyParts?: string;
    equipments?: string;
    limit?: number;
    after?: string;
  }): Promise<ExerciseDBResponse> {
    const searchParams = new URLSearchParams();
    if (params.query) searchParams.set('query', params.query);
    if (params.bodyParts) searchParams.set('bodyParts', params.bodyParts);
    if (params.equipments) searchParams.set('equipments', params.equipments);
    if (params.limit) searchParams.set('limit', String(params.limit));
    if (params.after) searchParams.set('after', params.after);

    const res = await fetch(`${API_BASE}/exercises/search?${searchParams.toString()}`);
    if (!res.ok) throw new Error('Failed to search exercises');
    return res.json();
  },

  // Get available body parts for filter
  async getBodyParts(): Promise<string[]> {
    const res = await fetch(`${API_BASE}/exercises/bodyparts`);
    if (!res.ok) throw new Error('Failed to fetch body parts');
    const data = await res.json();
    return data.data || [];
  },

  // Get available equipment for filter
  async getEquipments(): Promise<string[]> {
    const res = await fetch(`${API_BASE}/exercises/equipments`);
    if (!res.ok) throw new Error('Failed to fetch equipment');
    const data = await res.json();
    return data.data || [];
  },

  // Get all past workouts for the history view
  async getWorkoutsHistory(): Promise<GymlogSummary[]> {
    const res = await fetch(`${API_BASE}/workouts`);
    if (!res.ok) throw new Error('Failed to fetch workout history');
    return res.json();
  },

  // Get a specific workout by date
  async getWorkout(date: string): Promise<Workout> {
    const res = await fetch(`${API_BASE}/workouts/${date}`);
    if (res.status === 404) {
      return { date, exercises: [] };
    }
    if (!res.ok) throw new Error('Failed to fetch workout for date');
    return res.json();
  },

  // Save the full workout for a given date (upsert)
  async saveWorkout(date: string, exercises: ExerciseEntry[]): Promise<void> {
    const res = await fetch(`${API_BASE}/workouts/${date}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exercises }),
    });

    if (!res.ok) throw new Error('Failed to save workout');
  }
};
