import React, { useState, useMemo, useRef, useEffect, useDeferredValue } from 'react';
import { Search, X, MapPin, Clock, Loader2 } from 'lucide-react';
import type { HistoricalPlace } from '../types';
import { formatYearCompact } from '../data/dynasties';
import {
  TOWN_YEARS,
  type TownTuple,
  type TownYear,
  getCachedTowns,
  isTownYear,
  loadTownsForYear,
} from '../data/townsStore';
import { getPlaceTypeLabel, searchPlaces } from '../utils/placeSearch';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatPresLoc,
  getParentDisplayName,
  getPlaceDisplayName,
} from '../i18n/placeFormat';

interface SearchBoxProps {
  places: HistoricalPlace[];
  historyLoading: boolean;
  placeNameToPy: Map<string, string>;
  year: number;
  onSelectPlace: (place: HistoricalPlace) => void;
}

export const SearchBox: React.FC<SearchBoxProps> = ({
  places,
  historyLoading,
  placeNameToPy,
  year,
  onSelectPlace,
}) => {
  const { lang, t } = useLanguage();
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [townsByYear, setTownsByYear] = useState<Partial<Record<TownYear, TownTuple[]>>>(() => ({
    1820: getCachedTowns(1820),
    1911: getCachedTowns(1911),
  }));
  const [loadingTowns, setLoadingTowns] = useState(false);
  const townLoadStartedRef = useRef(false);
  const selectedPlaceRef = useRef<HistoricalPlace | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedPlaceRef.current) {
      setQuery(getPlaceDisplayName(selectedPlaceRef.current, lang));
    }
  }, [lang]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Lazily load 1820/1911 village index on first search interaction so initial page load stays fast
  useEffect(() => {
    if ((!focused && !query.trim()) || townLoadStartedRef.current) return;
    townLoadStartedRef.current = true;

    const order: readonly TownYear[] = isTownYear(year)
      ? [year, year === 1911 ? 1820 : 1911]
      : [...TOWN_YEARS].reverse();

    let cancelled = false;
    setLoadingTowns(true);

    Promise.all(
      order.map((ty) =>
        loadTownsForYear(ty).then((tuples) => {
          if (!cancelled) {
            setTownsByYear((prev) => (prev[ty] === tuples ? prev : { ...prev, [ty]: tuples }));
          }
        })
      )
    )
      .catch((err) => {
        console.error('Failed to lazy-load town search index:', err);
      })
      .finally(() => {
        if (!cancelled) setLoadingTowns(false);
      });

    return () => {
      cancelled = true;
    };
  }, [focused, query, year]);

  const results = useMemo(
    () => searchPlaces(places, townsByYear, deferredQuery, year),
    [places, townsByYear, deferredQuery, year]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleSelect = (place: HistoricalPlace) => {
    onSelectPlace(place);
    selectedPlaceRef.current = place;
    setQuery(getPlaceDisplayName(place, lang));
    setFocused(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!focused || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleSelect(results[activeIndex].place);
    } else if (e.key === 'Escape') {
      setFocused(false);
    }
  };

  const showDropdown = focused && query.trim().length > 0;

  return (
    <div ref={containerRef} className="pointer-events-auto relative w-full sm:w-88">
      <div className="flex items-center rounded-xl border border-[#8b7355]/30 bg-[#faf6ee]/95 backdrop-blur-md shadow-[0_4px_20px_rgba(44,36,29,0.14)] px-3.5 py-2.5 focus-within:border-[#9e3b2e]/60 focus-within:ring-2 focus-within:ring-[#9e3b2e]/15 transition-all">
        <Search className="w-4 h-4 text-[#7c6b5b] shrink-0 mr-2.5" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            selectedPlaceRef.current = null;
            setQuery(e.target.value);
            setFocused(true);
          }}
          onFocus={() => setFocused(true)}
          onKeyDown={handleKeyDown}
          placeholder={t.search.placeholder}
          aria-label={t.search.ariaLabel}
          className="w-full bg-transparent text-sm text-[#2c241d] placeholder:text-[#8c7b6a] focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              selectedPlaceRef.current = null;
              setQuery('');
              setFocused(true);
            }}
            aria-label={t.search.clearLabel}
            className="p-0.5 rounded-md text-[#7c6b5b] hover:text-[#2c241d] hover:bg-[#e8decb] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {showDropdown && (
        <div className="absolute left-0 right-0 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-[#8b7355]/30 bg-[#faf6ee]/98 backdrop-blur-md shadow-[0_10px_30px_rgba(44,36,29,0.18)] divide-y divide-[#8b7355]/15 z-30">
          {results.length === 0 ? (
            <div className="px-4 py-3.5 text-xs text-[#7c6b5b] flex items-center gap-2">
              {(loadingTowns || historyLoading) && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9e3b2e] shrink-0" />
              )}
              <span>
                {historyLoading
                  ? t.search.loadingHistory(query)
                  : loadingTowns
                    ? t.search.loadingTowns(query)
                    : t.search.noResults(query)}
              </span>
            </div>
          ) : (
            results.map(({ place, isCurrent, matchedByModern }, idx) => {
              const displayName = getPlaceDisplayName(place, lang);
              const typeLabel = getPlaceTypeLabel(place.type, place.layer, lang);
              const parentLabel = getParentDisplayName(place.parentName, placeNameToPy, lang);
              const presLocLabel = formatPresLoc(place.presLoc, lang);
              const secondarySub = presLocLabel || place.namePy;

              return (
                <button
                  key={place.id}
                  type="button"
                  onClick={() => handleSelect(place)}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 transition-colors cursor-pointer ${
                    idx === activeIndex ? 'bg-[#efe7d6]' : 'hover:bg-[#f4eee1]'
                  }`}
                >
                  <MapPin
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      place.layer === 'prefecture'
                        ? 'text-[#9e3b2e]'
                        : place.layer === 'county'
                          ? 'text-[#8c6b48]'
                          : 'text-[#8d7860]'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="font-medium text-sm text-[#2c241d] truncate">
                          {displayName}
                        </span>
                        <span className="text-[11px] px-1.5 py-0.2 rounded bg-[#e5d9c3] text-[#5c4f42] shrink-0">
                          {typeLabel}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {matchedByModern && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[#b87c4c]/15 text-[#8a5528]">
                            {t.search.modernMatch}
                          </span>
                        )}
                        {isCurrent && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[#5a7d4c]/15 text-[#436137]">
                            {t.search.currentYear}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5 text-[11px] text-[#7c6b5b]">
                      <span className="truncate">
                        {parentLabel
                          ? secondarySub
                            ? `${t.search.parentPrefix} ${parentLabel} · ${secondarySub}`
                            : `${t.search.parentPrefix} ${parentLabel}`
                          : secondarySub}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono shrink-0">
                        <Clock className="w-3 h-3" />
                        {formatYearCompact(place.beg, lang)}–{formatYearCompact(place.end, lang)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
