import { useState, useEffect, useRef, useCallback } from 'react';
import { api } from '../services/api';
import type { CatalogExercise } from '../types';
import { Search, Plus, Filter, X, ChevronDown, Loader2 } from 'lucide-react';

interface ExerciseSearchProps {
  onAddExercise: (exercise: { id: string; name: string }) => void;
}

export default function ExerciseSearch({ onAddExercise }: ExerciseSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CatalogExercise[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Filters
  const [bodyParts, setBodyParts] = useState<string[]>([]);
  const [equipments, setEquipments] = useState<string[]>([]);
  const [selectedBodyPart, setSelectedBodyPart] = useState('');
  const [selectedEquipment, setSelectedEquipment] = useState('');

  // Pagination
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load filter options on mount
  useEffect(() => {
    async function loadFilters() {
      try {
        const [bpList, eqList] = await Promise.all([
          api.getBodyParts(),
          api.getEquipments(),
        ]);
        setBodyParts(bpList);
        setEquipments(eqList);
      } catch (err) {
        console.error('Failed to load filter options:', err);
      }
    }
    loadFilters();
  }, []);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const searchExercises = useCallback(async (
    searchQuery: string, 
    bodyPart: string, 
    equipment: string, 
    cursor?: string
  ) => {
    const isLoadMore = !!cursor;
    if (isLoadMore) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    
    try {
      const data = await api.searchExercises({
        query: searchQuery || undefined,
        bodyParts: bodyPart || undefined,
        equipments: equipment || undefined,
        limit: 10,
        after: cursor,
      });

      if (data.success && data.data) {
        if (isLoadMore) {
          setResults(prev => [...prev, ...data.data.exercises]);
        } else {
          setResults(data.data.exercises);
        }
        setNextCursor(data.data.nextCursor);
      } else {
        if (!isLoadMore) setResults([]);
        setNextCursor(null);
      }
    } catch (err) {
      console.error('Search error:', err);
      if (!isLoadMore) setResults([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  // Debounced search on query/filter change
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    // Only search if query, bodyPart, or equipment has a value
    if (!query && !selectedBodyPart && !selectedEquipment) {
      setResults([]);
      setNextCursor(null);
      return;
    }

    debounceRef.current = setTimeout(() => {
      searchExercises(query, selectedBodyPart, selectedEquipment);
      setIsOpen(true);
    }, 400);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, selectedBodyPart, selectedEquipment, searchExercises]);

  const handleLoadMore = () => {
    if (nextCursor && !loadingMore) {
      searchExercises(query, selectedBodyPart, selectedEquipment, nextCursor);
    }
  };

  const handleSelect = (ex: CatalogExercise) => {
    onAddExercise({ id: ex.exerciseId, name: ex.name });
    setQuery('');
    setIsOpen(false);
  };

  const clearFilters = () => {
    setSelectedBodyPart('');
    setSelectedEquipment('');
  };

  const hasActiveFilters = selectedBodyPart || selectedEquipment;

  const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  return (
    <div className="relative" ref={wrapperRef}>
      {/* Search Input */}
      <div className="relative flex items-center">
        <Search className="absolute left-4 text-gym-textMuted w-5 h-5 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={e => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => {
            if (query || hasActiveFilters) setIsOpen(true);
          }}
          className="w-full bg-gym-surface hover:bg-gym-surfaceHover border border-gym-border focus:border-gym-primary rounded-xl py-4 pl-12 pr-24 text-white text-base font-medium placeholder:text-gym-textMuted/70 transition-all outline-none"
          placeholder="Search exercises..."
        />
        <div className="absolute right-3 flex items-center gap-1">
          {loading && (
            <Loader2 className="w-5 h-5 text-gym-primary animate-spin" />
          )}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`p-2 rounded-lg transition-colors ${
              hasActiveFilters
                ? 'bg-gym-primary/20 text-gym-primary'
                : 'text-gym-textMuted hover:text-white hover:bg-gym-surfaceHover'
            }`}
            aria-label="Toggle filters"
          >
            <Filter className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      {showFilters && (
        <div className="mt-3 p-4 bg-gym-surface border border-gym-border rounded-xl space-y-3 animate-in slide-in-from-top-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-gym-textMuted uppercase tracking-wider">Filters</span>
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="text-xs font-semibold text-gym-primary hover:text-gym-primaryHover flex items-center gap-1 transition-colors"
              >
                <X className="w-3 h-3" /> Clear
              </button>
            )}
          </div>

          {/* Body Part Filter */}
          <div className="relative">
            <select
              value={selectedBodyPart}
              onChange={e => setSelectedBodyPart(e.target.value)}
              className="w-full appearance-none bg-gym-bg border border-gym-border rounded-lg px-4 py-2.5 text-sm text-white font-medium outline-none focus:border-gym-primary transition-colors cursor-pointer"
            >
              <option value="">All Body Parts</option>
              {bodyParts.map(bp => (
                <option key={bp} value={bp}>{capitalize(bp)}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gym-textMuted pointer-events-none" />
          </div>

          {/* Equipment Filter */}
          <div className="relative">
            <select
              value={selectedEquipment}
              onChange={e => setSelectedEquipment(e.target.value)}
              className="w-full appearance-none bg-gym-bg border border-gym-border rounded-lg px-4 py-2.5 text-sm text-white font-medium outline-none focus:border-gym-primary transition-colors cursor-pointer"
            >
              <option value="">All Equipment</option>
              {equipments.map(eq => (
                <option key={eq} value={eq}>{capitalize(eq)}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gym-textMuted pointer-events-none" />
          </div>
        </div>
      )}

      {/* Results Dropdown */}
      {isOpen && (query || hasActiveFilters) && (
        <div className="absolute top-full mt-2 w-full bg-gym-surface border border-gym-border rounded-xl shadow-2xl z-40 overflow-hidden max-h-80 overflow-y-auto">
          {loading && results.length === 0 ? (
            <div className="p-6 flex items-center justify-center gap-3">
              <Loader2 className="w-5 h-5 text-gym-primary animate-spin" />
              <span className="text-sm text-gym-textMuted font-medium">Searching exercises...</span>
            </div>
          ) : results.length === 0 ? (
            <div className="p-6 text-sm text-gym-textMuted text-center">
              No exercises found. Try a different search.
            </div>
          ) : (
            <>
              <ul className="divide-y divide-gym-border">
                {results.map(ex => (
                  <li key={ex.exerciseId}>
                    <button
                      onClick={() => handleSelect(ex)}
                      className="w-full flex items-center gap-3 text-left p-3 hover:bg-gym-surfaceHover transition-colors active:bg-gym-bg group"
                    >
                      {/* Exercise Image */}
                      {ex.imageUrl ? (
                        <div className="w-14 h-14 rounded-lg overflow-hidden bg-gym-bg flex-shrink-0 border border-gym-border">
                          <img
                            src={ex.imageUrl}
                            alt={ex.name}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        </div>
                      ) : (
                        <div className="w-14 h-14 rounded-lg bg-gym-bg flex items-center justify-center flex-shrink-0 border border-gym-border">
                          <span className="text-gym-textMuted text-lg">💪</span>
                        </div>
                      )}

                      {/* Exercise Info */}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gym-text tracking-wide text-sm truncate group-hover:text-white transition-colors">
                          {ex.name}
                        </p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {ex.bodyParts.map(bp => (
                            <span
                              key={bp}
                              className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-gym-primary/15 text-gym-primary rounded-full"
                            >
                              {bp}
                            </span>
                          ))}
                          {ex.equipments.map(eq => (
                            <span
                              key={eq}
                              className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-white/10 text-gym-textMuted rounded-full"
                            >
                              {eq}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Add Button */}
                      <Plus className="w-5 h-5 text-gym-primary flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  </li>
                ))}
              </ul>

              {/* Load More */}
              {nextCursor && (
                <button
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="w-full py-3 text-sm font-semibold text-gym-primary hover:text-gym-primaryHover hover:bg-gym-surfaceHover transition-colors flex items-center justify-center gap-2 border-t border-gym-border"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Loading...
                    </>
                  ) : (
                    'Load More'
                  )}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
