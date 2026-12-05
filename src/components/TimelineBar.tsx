import React, { useState, useEffect } from 'react';
import {
  DYNASTIES,
  MIN_YEAR,
  MAX_YEAR,
  formatYear,
  getDynastyForYear,
  parseYearInput,
} from '../data/dynasties';
import { useLanguage } from '../i18n/LanguageContext';

interface TimelineBarProps {
  year: number;
  onChangeYear: (year: number) => void;
  activePrefCount: number;
  activeCountyCount: number;
  activeTownCount?: number;
}

export const TimelineBar: React.FC<TimelineBarProps> = ({
  year,
  onChangeYear,
  activePrefCount,
  activeCountyCount,
  activeTownCount = 0,
}) => {
  const { lang, t } = useLanguage();
  const [inputValue, setInputValue] = useState(String(year));
  const currentDynasty = getDynastyForYear(year);

  useEffect(() => {
    setInputValue(String(year));
  }, [year]);

  const commitInput = () => {
    const parsed = parseYearInput(inputValue);
    if (parsed === null) {
      setInputValue(String(year));
      return;
    }
    onChangeYear(parsed);
    setInputValue(String(parsed));
  };

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = parseInt(e.target.value, 10);
    if (val === 0) val = year < 0 ? 1 : -1;
    onChangeYear(val);
  };

  return (
    <div className="pointer-events-auto w-full max-w-5xl mx-auto rounded-2xl border border-[#8b7355]/30 bg-[#faf6ee]/94 backdrop-blur-md shadow-[0_8px_30px_rgba(44,36,29,0.16)] px-4 py-3 sm:px-5 sm:py-3.5">
      {/* Top row: Current Era + Year Display + Year Input + Feature Counts */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-baseline gap-2.5">
          <span className="font-serif-cn text-xl sm:text-2xl font-bold text-[#2c241d] tracking-wide">
            {formatYear(year, lang)}
          </span>
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-[#9e3b2e]/12 text-[#9e3b2e] border border-[#9e3b2e]/20">
            {lang === 'en' ? currentDynasty.nameEn : currentDynasty.name}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-2 text-xs text-[#6e5e4f]">
            <span>
              {t.timeline.prefectures}{' '}
              <strong className="text-[#2c241d] font-semibold">{activePrefCount}</strong>
            </span>
            <span className="text-[#8b7355]/40">|</span>
            <span>
              {t.timeline.counties}{' '}
              <strong className="text-[#2c241d] font-semibold">{activeCountyCount}</strong>
            </span>
            {activeTownCount > 0 && (
              <>
                <span className="text-[#8b7355]/40">|</span>
                <span title={t.timeline.townsTooltip}>
                  {t.timeline.towns}{' '}
                  <strong className="text-[#2c241d] font-semibold">
                    {activeTownCount.toLocaleString()}
                  </strong>
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="year-input" className="text-xs text-[#6e5e4f]">
              {t.timeline.jumpToYear}
            </label>
            <input
              id="year-input"
              type="text"
              inputMode="numeric"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onBlur={commitInput}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitInput();
                  (e.target as HTMLInputElement).blur();
                }
              }}
              aria-label={t.timeline.yearInputAria}
              title={t.timeline.yearInputTitle}
              className="w-20 px-2 py-1 text-xs text-center font-mono rounded-lg border border-[#8b7355]/35 bg-white/80 text-[#2c241d] focus:outline-none focus:border-[#9e3b2e] focus:ring-1 focus:ring-[#9e3b2e]/30"
            />
          </div>
        </div>
      </div>

      {/* Middle row: Continuous Year Slider */}
      <div className="relative flex items-center gap-2.5 mb-2.5">
        <span className="text-[11px] font-mono text-[#7c6b5b] shrink-0">
          {t.timeline.minYearLabel}
        </span>
        <input
          type="range"
          min={MIN_YEAR}
          max={MAX_YEAR}
          step={1}
          value={year}
          onChange={handleSliderChange}
          aria-label={t.timeline.sliderAria}
          className="timeline-slider w-full"
        />
        <span className="text-[11px] font-mono text-[#7c6b5b] shrink-0">
          {t.timeline.maxYearLabel}
        </span>
      </div>

      {/* Bottom row: Dynasty Quick-Jump Chips */}
      <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
        {DYNASTIES.map((d) => {
          const isActive = d.id === currentDynasty.id;
          const dName = lang === 'en' ? d.nameEn : d.name;
          const dShort = lang === 'en' ? d.shortNameEn : d.shortName;
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => onChangeYear(d.defaultYear)}
              title={`${dName} (${formatYear(d.startYear, lang)} – ${formatYear(d.endYear, lang)})`}
              className={`shrink-0 ${
                lang === 'en' ? 'px-2' : 'px-2.5'
              } py-1 rounded-lg text-xs transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#9e3b2e] text-[#faf6ee] font-semibold shadow-sm'
                  : 'bg-[#ebe3d3]/75 text-[#4a3e33] hover:bg-[#dfd3be] hover:text-[#2c241d]'
              }`}
            >
              {dShort}
            </button>
          );
        })}
      </div>
    </div>
  );
};
