import { Suspense, lazy, useEffect, useState, useCallback, useMemo } from 'react';
import { Info, Layers, Loader2 } from 'lucide-react';
import { HistoricalMap } from './components/HistoricalMap';
import { SearchBox } from './components/SearchBox';
import { PlaceDetailCard } from './components/PlaceDetailCard';
import { TimelineBar } from './components/TimelineBar';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { useLanguage } from './i18n/LanguageContext';
import { DEFAULT_YEAR, getRepresentativeYear } from './data/dynasties';
import {
  type DecodedBootstrapData,
  type DecodedFullMapData,
  type YearCountTables,
  loadBootstrap1911,
  loadRemainingHistory,
} from './data/chgisStore';
import { registerServiceWorker } from './utils/registerSW';
import type { CoverageReport, FlyToTarget, HistoricalPlace } from './types';

const AboutModal = lazy(() =>
  import('./components/AboutModal').then((m) => ({ default: m.AboutModal }))
);

export default function App() {
  const { t } = useLanguage();
  const [year, setYear] = useState<number>(DEFAULT_YEAR);
  const [bootstrapData, setBootstrapData] = useState<DecodedBootstrapData | null>(null);
  const [fullMapData, setFullMapData] = useState<DecodedFullMapData | null>(null);
  const [places, setPlaces] = useState<HistoricalPlace[]>([]);
  const [yearCountTables, setYearCountTables] = useState<YearCountTables | null>(null);
  const [coverageReport, setCoverageReport] = useState<CoverageReport | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<HistoricalPlace | null>(null);
  const [flyToTarget, setFlyToTarget] = useState<FlyToTarget | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    loadBootstrap1911()
      .then((boot) => {
        if (cancelled) return;
        setBootstrapData(boot);
        setCoverageReport(boot.report);
        setPlaces(boot.prefPlaces);
        setDataLoading(false);

        loadRemainingHistory(boot.bootstrap)
          .then((full) => {
            if (cancelled) return;
            setFullMapData(full);
            setPlaces(full.allPlaces);
            setYearCountTables(full.yearCountTables);
            setHistoryLoading(false);
          })
          .catch((err) => {
            console.error('Failed to load remaining CHGIS history:', err);
            if (!cancelled) setHistoryLoading(false);
          });
      })
      .catch((err) => {
        console.error('Failed to load CHGIS bootstrap data:', err);
        if (!cancelled) {
          setDataLoading(false);
          setHistoryLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (mapReady && !dataLoading) {
      registerServiceWorker();
    }
  }, [mapReady, dataLoading]);

  const { activePrefCount, activeCountyCount } = useMemo(() => {
    if (yearCountTables) {
      const idx = year - yearCountTables.minYear;
      if (idx >= 0 && idx < yearCountTables.prefCounts.length) {
        return {
          activePrefCount: yearCountTables.prefCounts[idx],
          activeCountyCount: yearCountTables.countyCounts[idx],
        };
      }
      return { activePrefCount: 0, activeCountyCount: 0 };
    }

    if (year === 1911) {
      const snap = coverageReport?.eraSnapshots.find((s) => s.year === 1911);
      if (snap) {
        return {
          activePrefCount: snap.prefPointCount,
          activeCountyCount: snap.countyPointCount,
        };
      }
    }

    return { activePrefCount: 0, activeCountyCount: 0 };
  }, [yearCountTables, coverageReport, year]);

  const activeTownCount = useMemo(() => {
    return coverageReport?.eraSnapshots.find((s) => s.year === year)?.townPointCount ?? 0;
  }, [coverageReport, year]);

  const placeNameToPy = useMemo(() => {
    const map = new Map<string, string>();
    for (let i = 0; i < places.length; i++) {
      const p = places[i];
      if (p.namePy && !map.has(p.name)) {
        map.set(p.name, p.namePy);
      }
    }
    return map;
  }, [places]);

  const handleMapReady = useCallback(() => {
    setMapReady(true);
  }, []);

  const handleSelectFromSearchOrHistory = useCallback(
    (place: HistoricalPlace) => {
      setSelectedPlace(place);
      // If current year is outside the place's lifespan, jump to a representative year inside it
      if (year < place.beg || year > place.end) {
        setYear(getRepresentativeYear(place.beg, place.end));
      }
      setFlyToTarget((prev) => ({
        lon: place.lon,
        lat: place.lat,
        zoom: place.layer === 'town' ? 11.0 : place.layer === 'county' ? 9.0 : 7.0,
        seq: (prev?.seq ?? 0) + 1,
      }));
    },
    [year]
  );

  const handleSelectFromMap = useCallback((place: HistoricalPlace) => {
    setSelectedPlace(place);
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#e8dfc8]">
      {/* Fullscreen Interactive Map */}
      <HistoricalMap
        year={year}
        bootstrapData={bootstrapData}
        fullMapData={fullMapData}
        historyLoading={historyLoading}
        selectedPlace={selectedPlace}
        flyToTarget={flyToTarget}
        placeNameToPy={placeNameToPy}
        onSelectPlace={handleSelectFromMap}
        onMapReady={handleMapReady}
      />

      {/* Loading overlay until initial map + bootstrap ready */}
      {(!mapReady || dataLoading) && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-[#efe9dc]/70 backdrop-blur-xs">
          <div className="flex items-center gap-3 px-5 py-3 rounded-2xl bg-[#faf6ee] border border-[#8b7355]/30 shadow-lg text-[#2c241d]">
            <Loader2 className="w-5 h-5 animate-spin text-[#9e3b2e]" />
            <span className="text-sm font-medium">{t.app.loadingData}</span>
          </div>
        </div>
      )}

      {/* Top-Left: Google Maps-style Floating Search & Place Detail Card */}
      <div className="pointer-events-none fixed top-3.5 left-3.5 right-3.5 sm:right-auto z-20 flex flex-col gap-2.5">
        <div className="w-full pr-38 sm:pr-0">
          <SearchBox
            places={places}
            historyLoading={historyLoading}
            placeNameToPy={placeNameToPy}
            year={year}
            onSelectPlace={handleSelectFromSearchOrHistory}
          />
        </div>

        <PlaceDetailCard
          place={selectedPlace}
          allPlaces={places}
          placeNameToPy={placeNameToPy}
          currentYear={year}
          onClose={() => setSelectedPlace(null)}
          onJumpToPlace={handleSelectFromSearchOrHistory}
        />
      </div>

      {/* Top-Right: Title Badge + Language Switcher + About Button */}
      <div className="pointer-events-none fixed top-3.5 right-3.5 z-20 flex items-center gap-2">
        <div className="pointer-events-auto hidden md:flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#8b7355]/30 bg-[#faf6ee]/92 backdrop-blur-md shadow-[0_4px_16px_rgba(44,36,29,0.12)]">
          <Layers className="w-4 h-4 text-[#9e3b2e]" />
          <span className="font-serif-cn text-sm font-bold text-[#2c241d] tracking-wide">
            {t.app.title}
          </span>
          <span className="text-[11px] font-mono text-[#7c6b5b] bg-[#ebe3d3] px-1.5 py-0.5 rounded">
            CHGIS v6
          </span>
        </div>

        <LanguageSwitcher />

        <button
          type="button"
          onClick={() => setAboutOpen(true)}
          className="pointer-events-auto flex items-center gap-1.5 px-3 py-2.5 sm:py-2 rounded-xl border border-[#8b7355]/30 bg-[#faf6ee]/92 hover:bg-[#efe7d6] backdrop-blur-md shadow-[0_4px_16px_rgba(44,36,29,0.12)] text-xs font-medium text-[#4a3e33] hover:text-[#2c241d] transition-colors cursor-pointer"
        >
          <Info className="w-3.5 h-3.5 text-[#9e3b2e]" />
          <span>{t.app.about}</span>
        </button>
      </div>

      {/* Bottom Floating Minimal Timeline */}
      <div className="pointer-events-none fixed bottom-4 left-3.5 right-3.5 z-20">
        <TimelineBar
          year={year}
          onChangeYear={setYear}
          activePrefCount={activePrefCount}
          activeCountyCount={activeCountyCount}
          activeTownCount={activeTownCount}
        />
      </div>

      {/* About & Data Coverage Modal (lazy-loaded) */}
      {aboutOpen && (
        <Suspense fallback={null}>
          <AboutModal
            open={aboutOpen}
            onClose={() => setAboutOpen(false)}
            report={coverageReport}
          />
        </Suspense>
      )}
    </div>
  );
}
