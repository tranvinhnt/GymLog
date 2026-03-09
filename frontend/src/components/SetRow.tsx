import { Copy, Trash2 } from 'lucide-react';
import type { SetData } from '../types';
import { useRef } from 'react';

interface SetRowProps {
  idx: number;
  set: SetData;
  updateSet: (id: string, field: keyof SetData, value: number | '') => void;
  deleteSet: (id: string) => void;
  duplicateSet: (id: string) => void;
  onEnterReps: () => void;
}

export default function SetRow({ idx, set, updateSet, deleteSet, duplicateSet, onEnterReps }: SetRowProps) {
  const repsRef = useRef<HTMLInputElement>(null);

  const handleWeightKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      repsRef.current?.focus();
    }
  };

  const handleRepsKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      onEnterReps();
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      // Auto-select text on focus so user can quickly type a new number on mobile
      e.target.select();
  };

  return (
    <div className="flex items-center gap-3 w-full py-1">
      {/* Set Number */}
      <div className="w-8 flex justify-center text-sm font-bold text-gym-textMuted/60 bg-gym-bg/50 rounded flex-shrink-0">
        {idx + 1}
      </div>

      {/* Weight Input */}
      <div className="flex-1 relative">
         <input 
           aria-label="Weight in kg"
           type="number"
           step="0.5"
           min="0"
           value={set.weight}
           onChange={(e) => updateSet(set.id, 'weight', e.target.value ? parseFloat(e.target.value) : '')}
           onKeyDown={handleWeightKeyDown}
           onFocus={handleFocus}
           placeholder="0"
           className="w-full bg-gym-surface border border-gym-border focus-visible:outline-none focus:border-gym-primary focus:bg-gym-surfaceHover rounded-lg py-2.5 px-3 text-center text-white text-lg font-bold placeholder:text-gym-border transition-colors"
         />
      </div>

      {/* Reps Input */}
      <div className="flex-1 relative">
         <input 
           aria-label="Number of repetitions"
           ref={repsRef}
           type="number"
           step="1"
           min="0"
           value={set.reps}
           onChange={(e) => updateSet(set.id, 'reps', e.target.value ? parseInt(e.target.value, 10) : '')}
           onKeyDown={handleRepsKeyDown}
           onFocus={handleFocus}
           placeholder="0"
           className="w-full bg-gym-surface border border-gym-border focus-visible:outline-none focus:border-gym-primary focus:bg-gym-surfaceHover rounded-lg py-2.5 px-3 text-center text-white text-lg font-bold placeholder:text-gym-border transition-colors"
         />
      </div>

      {/* Actions */}
      <div className="flex gap-1 flex-shrink-0">
         <button 
           onClick={() => duplicateSet(set.id)} 
           className="p-2 text-gym-textMuted hover:text-gym-primary hover:bg-gym-surface rounded-lg transition-colors active:scale-95"
           aria-label="Duplicate Set"
         >
           <Copy className="w-5 h-5" />
         </button>
         <button 
           onClick={() => deleteSet(set.id)} 
           className="p-2 text-gym-textMuted hover:text-gym-danger hover:bg-gym-surface rounded-lg transition-colors active:scale-95"
           aria-label="Delete Set"
         >
           <Trash2 className="w-5 h-5" />
         </button>
      </div>
    </div>
  );
}
