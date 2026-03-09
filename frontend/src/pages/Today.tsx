import { useEffect, useState } from 'react';
import { api } from '../services/api';
import type { ExerciseEntry, Workout } from '../types';
import ExerciseSearch from '../components/ExerciseSearch';
import ExerciseCard from '../components/ExerciseCard';
import { Dumbbell } from 'lucide-react';

export default function Today() {
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [loading, setLoading] = useState(true);

  // Use today's date in local YYYY-MM-DD
  const todayDate = new Date().toLocaleDateString('en-CA');

  useEffect(() => {
    async function loadToday() {
      try {
        const data = await api.getWorkout(todayDate);
        setWorkout(data);
      } catch (err) {
        console.error('Error loading today info', err);
      } finally {
        setLoading(false);
      }
    }
    loadToday();
  }, [todayDate]);

  const handleSave = async () => {
    if (!workout) return;
    try {
      await api.saveWorkout(workout.date, workout.exercises);
      alert('Workout saved successfully!');
    } catch (e) {
      alert('Failed to save workout. Please try again.');
    }
  };

  const addExercise = (catalogEx: { id: string; name: string }) => {
    if (!workout) return;

    // Check if exercise already exists in today's workout to avoid duplicates
    // And auto-scroll to it if it does
    const existing = workout.exercises.find(e => e.exerciseId === catalogEx.id);
    if (existing) {
       document.getElementById(`exercise-${catalogEx.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
       return;
    }

    const newEx: ExerciseEntry = {
      exerciseId: catalogEx.id,
      name: catalogEx.name,
      sets: []
    };

    setWorkout({
      ...workout,
      exercises: [...workout.exercises, newEx]
    });
    
    // Smooth scroll to the bottom where search represents recently added
    setTimeout(() => {
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth'});
    }, 100);
  };

  const updateExercise = (exId: string, updatedEx: ExerciseEntry) => {
    if (!workout) return;
    setWorkout({
      ...workout,
      exercises: workout.exercises.map(e => e.exerciseId === exId ? updatedEx : e)
    });
  };

  const removeExercise = (exId: string) => {
      if(!workout) return;
      setWorkout({
          ...workout,
          exercises: workout.exercises.filter(e => e.exerciseId !== exId)
      });
  };

  if (loading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
         <div className="animate-pulse flex flex-col items-center">
             <Dumbbell className="w-12 h-12 text-gym-primary mb-4 animate-bounce" />
             <p className="text-gym-textMuted font-medium tracking-widest uppercase">Loading...</p>
         </div>
      </div>
    );
  }

  // Calculate generic summary stats for today
  const totalVolume = workout?.exercises.reduce((sum, ex) => {
      return sum + ex.sets.reduce((exSum, s) => exSum + ((Number(s.weight) || 0) * (Number(s.reps) || 0)), 0);
  }, 0) || 0;

  const totalSets = workout?.exercises.reduce((sum, ex) => sum + ex.sets.length, 0) || 0;

  return (
    <div className="pb-24">
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-white mb-1">Today</h1>
          <p className="text-sm text-gym-primary font-bold">{todayDate}</p>
        </div>
        <button 
          onClick={handleSave}
          className="bg-gym-primary hover:bg-gym-primaryHover text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-95 shadow-lg shadow-gym-primary/20"
        >
          Save
        </button>
      </header>
      
      {/* Summary Stats Overview */}
      <div className="flex gap-4 mb-8">
         <div className="flex-1 bg-gym-surface border border-gym-border rounded-2xl p-4 flex flex-col items-center justify-center">
            <span className="text-2xl font-black text-white">{totalSets}</span>
            <span className="text-xs font-semibold text-gym-textMuted uppercase tracking-wider mt-1">Total Sets</span>
         </div>
         <div className="flex-1 bg-gym-surface border border-gym-border rounded-2xl p-4 flex flex-col items-center justify-center">
            <span className="text-2xl font-black text-white">{totalVolume} <span className="text-sm font-medium text-gym-textMuted lowercase tracking-normal">kg</span></span>
            <span className="text-xs font-semibold text-gym-textMuted uppercase tracking-wider mt-1">Volume</span>
         </div>
      </div>

      <div className="space-y-6">
         {workout?.exercises.length === 0 && (
             <div className="text-center py-12 px-6 bg-gym-surface rounded-3xl border border-gym-border border-dashed">
                 <Dumbbell className="w-10 h-10 text-gym-border mx-auto mb-4" />
                 <p className="text-gym-text font-medium mb-1">No exercises logged yet.</p>
                 <p className="text-xs text-gym-textMuted">Use the search below to start your workout.</p>
             </div>
         )}

         {workout?.exercises.map(ex => (
             <ExerciseCard 
                key={ex.exerciseId} 
                exercise={ex} 
                updateExercise={updateExercise}
                removeExercise={removeExercise}
             />
         ))}
      </div>

      <div className="mt-8 sticky bottom-24 z-10 drop-shadow-2xl">
        <ExerciseSearch onAddExercise={addExercise} />
      </div>

    </div>
  );
}
