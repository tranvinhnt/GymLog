import { v4 as uuidv4 } from 'uuid';
import type { ExerciseEntry, SetData } from '../types';
import SetRow from './SetRow';
import { Plus } from 'lucide-react';

interface ExerciseCardProps {
  exercise: ExerciseEntry;
  updateExercise: (exId: string, updatedEx: ExerciseEntry) => void;
  removeExercise: (exId: string) => void;
}

export default function ExerciseCard({ exercise, updateExercise, removeExercise }: ExerciseCardProps) {

  const addSet = () => {
    // defaults to empty or copy from last
    const lastSet = exercise.sets[exercise.sets.length - 1];
    const newSet: SetData = lastSet 
      ? { id: uuidv4(), weight: lastSet.weight, reps: lastSet.reps }
      : { id: uuidv4(), weight: '', reps: '' };
      
    updateExercise(exercise.exerciseId, {
      ...exercise,
      sets: [...exercise.sets, newSet]
    });
  };

  const updateSet = (setId: string, field: keyof SetData, value: number | '') => {
    updateExercise(exercise.exerciseId, {
      ...exercise,
      sets: exercise.sets.map(s => s.id === setId ? { ...s, [field]: value } : s)
    });
  };

  const deleteSet = (setId: string) => {
    updateExercise(exercise.exerciseId, {
      ...exercise,
      sets: exercise.sets.filter(s => s.id !== setId)
    });
  };

  const duplicateSet = (setId: string) => {
    const setToCopy = exercise.sets.find(s => s.id === setId);
    if (!setToCopy) return;
    
    // Find index to insert right after it
    const idx = exercise.sets.findIndex(s => s.id === setId);
    
    const newSets = [...exercise.sets];
    newSets.splice(idx + 1, 0, { id: uuidv4(), weight: setToCopy.weight, reps: setToCopy.reps });

    updateExercise(exercise.exerciseId, {
      ...exercise,
      sets: newSets
    });
  };

  // Called when a user hits enter on the reps field
  const handleEnterOnReps = (idx: number) => {
    // If it's the last row, add a new one. Otherwise, focus just naturally blur/next
    if (idx === exercise.sets.length - 1) {
      addSet();
      // the new row will automatically focus via browser logic or we can add a ref. 
      // For simple keyboard nav, relying on manual tab or simple new row works.
    }
  };

  const vol = exercise.sets.reduce((sum, s) => {
      const w = Number(s.weight) || 0;
      const r = Number(s.reps) || 0;
      return sum + (w * r);
  }, 0);

  return (
    <div id={`exercise-${exercise.exerciseId}`} className="bg-gym-surface rounded-2xl border border-gym-border p-4 shadow-sm scroll-mt-6">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-wide">{exercise.name}</h2>
          <p className="text-xs text-gym-textMuted font-medium mt-1 uppercase tracking-wider">
            Volume: <span className="text-gym-primary">{vol} kg</span>
          </p>
        </div>
        <button 
          onClick={() => removeExercise(exercise.exerciseId)}
          className="text-gym-textMuted hover:text-gym-danger text-sm font-semibold transition-colors"
          aria-label={`Remove ${exercise.name}`}
        >
          Remove
        </button>
      </div>

      <div className="space-y-2 mb-4">
        {/* Header Row */}
        <div className="flex items-center gap-3 w-full px-1 text-xs font-semibold text-gym-textMuted uppercase tracking-wider mb-2">
           <div className="w-8 flex justify-center">Set</div>
           <div className="flex-1 text-center">Weight (kg)</div>
           <div className="flex-1 text-center">Reps</div>
           <div className="w-16"></div> {/* actions spacer */}
        </div>

        {exercise.sets.map((s, idx) => (
          <SetRow
            key={s.id}
            idx={idx}
            set={s}
            updateSet={updateSet}
            deleteSet={deleteSet}
            duplicateSet={duplicateSet}
            onEnterReps={() => handleEnterOnReps(idx)}
          />
        ))}
      </div>

      <button
        onClick={addSet}
        className="w-full py-3 flex items-center justify-center gap-2 border-2 border-dashed border-gym-border text-gym-textMuted font-semibold rounded-xl hover:text-white hover:border-gym-primary hover:bg-gym-primary/10 transition-colors active:scale-95"
      >
        <Plus className="w-5 h-5" />
        Add Set
      </button>
    </div>
  );
}
