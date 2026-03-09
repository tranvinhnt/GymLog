export interface SetData {
  id: string; // Unique ID for duplicate/delete actions
  weight: number | '';
  reps: number | '';
}

export interface ExerciseEntry {
  exerciseId: string; // Can be a custom UUID or reference to catalog
  name: string;
  sets: SetData[];
}

export interface Workout {
  date: string; // e.g., '2026-03-09'
  exercises: ExerciseEntry[];
}

export interface GymlogSummary {
  date: string;
  totalExercises: number;
  totalSets: number;
}

// ExerciseDB API types
export interface CatalogExercise {
  exerciseId: string;
  name: string;
  exerciseType: string;
  bodyParts: string[];
  equipments: string[];
  targetMuscles: string[];
  secondaryMuscles: string[];
  imageUrl: string | null;
  keywords: string[];
}

export interface ExerciseDBResponse {
  success: boolean;
  data: {
    exercises: CatalogExercise[];
    nextCursor: string | null;
    previousCursor: string | null;
    totalResults: number;
  };
}
