import { useState, useEffect } from 'react';
import { api } from '../services/api';
import type { GymlogSummary, Workout } from '../types';
import { Calendar, ChevronDown, ChevronUp, Dumbbell } from 'lucide-react';

export default function History() {
  const [summaries, setSummaries] = useState<GymlogSummary[]>([]);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [workoutDetails, setWorkoutDetails] = useState<Record<string, Workout>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadHistory() {
      try {
        const data = await api.getWorkoutsHistory();
        setSummaries(data);
      } catch (err) {
        console.error('Failed to load history', err);
      } finally {
        setLoading(false);
      }
    }
    loadHistory();
  }, []);

  const toggleExpand = async (date: string) => {
    if (expandedDate === date) {
      setExpandedDate(null);
      return;
    }
    
    setExpandedDate(date);
    
    // Fetch details if not already loaded
    if (!workoutDetails[date]) {
       try {
           const data = await api.getWorkout(date);
           setWorkoutDetails(prev => ({ ...prev, [date]: data }));
       } catch (e) {
           console.error('Failed to load details for', date, e);
       }
    }
  };

  if (loading) {
     return <div className="text-gym-textMuted text-center mt-12">Loading history...</div>
  }

  return (
    <div className="pb-24 pt-4">
      <header className="mb-8">
         <h1 className="text-3xl font-black tracking-tight text-white flex items-center gap-3">
             <Calendar className="text-gym-primary mb-1" />
             History
         </h1>
      </header>

      {summaries.length === 0 ? (
          <div className="text-center p-8 bg-gym-surface rounded-2xl border border-gym-border/50">
             <p className="text-gym-textMuted mb-2">No past workouts found.</p>
             <p className="text-xs text-gym-textMuted/70">Complete and save your first session today!</p>
          </div>
      ) : (
          <div className="space-y-4">
             {summaries.map(s => {
                 const isExpanded = expandedDate === s.date;
                 const details = workoutDetails[s.date];

                 return (
                     <div key={s.date} className="bg-gym-surface rounded-2xl border border-gym-border overflow-hidden shadow-sm transition-colors hover:border-gym-border/80">
                         {/* Card Header (Clickable) */}
                         <button 
                             onClick={() => toggleExpand(s.date)}
                             className="w-full flex items-center justify-between p-4 bg-gym-surface hover:bg-gym-surfaceHover active:bg-gym-surface transition-colors"
                         >
                             <div className="text-left">
                                 <h2 className="text-lg font-bold text-white tracking-wide">{s.date}</h2>
                                 <p className="text-sm text-gym-textMuted font-medium mt-0.5">
                                     {s.totalExercises} exercises • {s.totalSets} sets
                                 </p>
                             </div>
                             <div className="text-gym-textMuted p-2 bg-gym-bg rounded-lg">
                                 {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                             </div>
                         </button>

                         {/* Details Container */}
                         {isExpanded && (
                             <div className="p-4 border-t border-gym-border bg-gym-bg/40 space-y-4">
                                 {!details ? (
                                    <div className="text-sm text-gym-textMuted animate-pulse">Loading details...</div>
                                 ) : details.exercises.length === 0 ? (
                                    <div className="text-sm text-gym-textMuted">No exercise data recorded for this date.</div>
                                 ) : (
                                    details.exercises.map(ex => (
                                        <div key={ex.exerciseId} className="bg-gym-surface rounded-xl p-3 border border-gym-border/50">
                                            <div className="flex items-center gap-2 mb-3">
                                                <Dumbbell size={16} className="text-gym-primary" />
                                                <h3 className="font-bold text-white tracking-wide text-sm">{ex.name}</h3>
                                            </div>
                                            <div className="space-y-1.5 pl-6">
                                                {ex.sets.map((set, idx) => (
                                                    <div key={set.id} className="flex gap-4 text-xs font-medium text-gym-textMuted">
                                                        <span className="w-4 text-gym-text/40">{idx + 1}</span>
                                                        <span>{set.weight} kg</span>
                                                        <span>× {set.reps}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))
                                 )}
                             </div>
                         )}
                     </div>
                 );
             })}
          </div>
      )}
    </div>
  );
}
