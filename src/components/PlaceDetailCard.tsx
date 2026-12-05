import React, { useMemo } from 'react';
import { X, Clock, Compass, History, MapPin, ExternalLink, GitBranch } from 'lucide-react';
import type { HistoricalPlace } from '../types';
import { formatYear, formatYearCompact } from '../data/dynasties';
import { findNearbyHistoricalPlaces, getPlaceTypeLabel } from '../utils/placeSearch';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatPresLoc,
  getParentDisplayName,
  getPlaceDisplayName,
} from '../i18n/placeFormat';

interface PlaceDetailCardProps {
  place: HistoricalPlace | null;
  allPlaces: HistoricalPlace[];
  placeNameToPy: Map<string, string>;
  currentYear: number;
  onClose: () => void;
  onJumpToPlace: (place: HistoricalPlace) => void;
}

export const PlaceDetailCard: React.FC<PlaceDetailCardProps> = ({
  place,
  allPlaces,
  placeNameToPy,
  currentYear,
  onClose,
  onJumpToPlace,
}) => {
  const { lang, t } = useLanguage();
  const nearbyHistory = useMemo(
    () => (place ? findNearbyHistoricalPlaces(place, allPlaces) : []),
    [place, allPlaces]
  );

  if (!place) return null;

  const isInCurrentYear = place.beg <= currentYear && place.end >= currentYear;
  const displayName = getPlaceDisplayName(place, lang);
  const typeLabel = getPlaceTypeLabel(place.type, place.layer, lang);
  const presLocLabel = formatPresLoc(place.presLoc, lang);
  const parentLabel = getParentDisplayName(place.parentName, placeNameToPy, lang);

  return (
    <aside className="pointer-events-auto w-full sm:w-88 max-h-[calc(100vh-14rem)] overflow-y-auto rounded-2xl border border-[#8b7355]/30 bg-[#faf6ee]/95 backdrop-blur-md shadow-[0_8px_30px_rgba(44,36,29,0.18)] text-[#2c241d]">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-start justify-between gap-3 px-4 py-3.5 border-b border-[#8b7355]/20 bg-[#faf6ee]/95 backdrop-blur-sm">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="font-serif-cn text-xl font-bold text-[#2c241d] leading-tight">
              {displayName}
            </h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#9e3b2e]/12 text-[#9e3b2e] font-medium">
              {typeLabel}
            </span>
          </div>
          {lang === 'zh' && ((place.nameTrad && place.nameTrad !== place.name) || place.namePy) && (
            <div className="mt-0.5 text-xs text-[#6e5e4f] flex items-center gap-2 flex-wrap">
              {place.nameTrad && place.nameTrad !== place.name && (
                <span>
                  {t.detail.tradPrefix}
                  {place.nameTrad}
                </span>
              )}
              {place.namePy && <span>{place.namePy}</span>}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t.detail.closeLabel}
          className="p-1.5 rounded-lg text-[#7c6b5b] hover:bg-[#ebe3d3] hover:text-[#2c241d] shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-4 space-y-3.5 text-xs">
        {/* Prominent Contemporary Location Callout */}
        {presLocLabel && (
          <div className="rounded-xl bg-[#f3ecde] border border-[#8b7355]/25 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#9e3b2e]">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{t.detail.presLocTitle}</span>
              </div>
              <a
                href={`https://www.openstreetmap.org/?mlat=${place.lat.toFixed(5)}&mlon=${place.lon.toFixed(5)}#map=12/${place.lat.toFixed(5)}/${place.lon.toFixed(5)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-[11px] text-[#7c6b5b] hover:text-[#9e3b2e] transition-colors"
                title={t.detail.modernMapTitle}
              >
                <span>{t.detail.modernMap}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="text-[13px] font-medium text-[#2c241d] leading-snug">
              {presLocLabel}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2">
          <div className="flex items-center gap-2 text-[#4a3e33]">
            <Clock className="w-3.5 h-3.5 text-[#9e3b2e] shrink-0" />
            <span>
              {t.detail.activePeriod}
              <strong className="text-[#2c241d] font-medium">
                {formatYear(place.beg, lang)} — {formatYear(place.end, lang)}
              </strong>
            </span>
          </div>

          {parentLabel && (
            <div className="flex items-center gap-2 text-[#4a3e33]">
              <GitBranch className="w-3.5 h-3.5 text-[#8c6b48] shrink-0" />
              <span>
                {t.detail.parentUnit}
                <strong className="text-[#2c241d] font-medium">{parentLabel}</strong>
              </span>
            </div>
          )}

          <div className="flex items-center gap-2 text-[#4a3e33]">
            <Compass className="w-3.5 h-3.5 text-[#8c6b48] shrink-0" />
            <span className="font-mono">
              {place.lat.toFixed(4)}°N, {place.lon.toFixed(4)}°E
            </span>
          </div>
        </div>

        {!isInCurrentYear && (
          <div className="rounded-xl bg-[#9e3b2e]/10 border border-[#9e3b2e]/20 px-3 py-2 text-[#9e3b2e] flex items-center justify-between gap-2">
            <span>{t.detail.notInCurrentYear}</span>
            <button
              type="button"
              onClick={() => onJumpToPlace(place)}
              className="shrink-0 px-2 py-1 rounded-md bg-[#9e3b2e] text-[#faf6ee] font-medium hover:bg-[#822e23] cursor-pointer"
            >
              {t.detail.jumpToEra}
            </button>
          </div>
        )}

        {/* Historical evolution at the same / nearby site */}
        {nearbyHistory.length > 0 && (
          <div className="pt-2 border-t border-[#8b7355]/20">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2c241d] mb-2">
              <History className="w-3.5 h-3.5 text-[#9e3b2e]" />
              {t.detail.nearbyHistory}
            </div>
            <div className="space-y-1">
              {nearbyHistory.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onJumpToPlace(item)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[#efe7d6] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-medium text-[#2c241d] truncate">
                      {getPlaceDisplayName(item, lang)}
                    </span>
                    <span className="text-[10px] px-1 rounded bg-[#e5d9c3]/80 text-[#5c4f42] shrink-0">
                      {getPlaceTypeLabel(item.type, item.layer, lang)}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#7c6b5b] shrink-0">
                    {formatYearCompact(item.beg, lang)}–{formatYearCompact(item.end, lang)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
