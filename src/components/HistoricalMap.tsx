import React, { useCallback, useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { Compass, Loader2 } from 'lucide-react';
import type { FlyToTarget, HistoricalPlace, HoverTip } from '../types';
import type { DecodedBootstrapData, DecodedFullMapData } from '../data/chgisStore';
import {
  type TownTuple,
  type TownYear,
  isTownYear,
  loadTownsForYear,
  townTupleToPlace,
} from '../data/townsStore';
import {
  CHINA_INITIAL_BOUNDS,
  INTERACTIVE_POINT_LAYERS,
  LOCAL_IDEOGRAPH_FONT_FAMILY,
  MAP_MAX_BOUNDS,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  TOWN_DISPLAY_MIN_ZOOM,
  TOWN_LOAD_MIN_ZOOM,
  createBasemapStyle,
  getInitialFitPadding,
  getTownLayerIds,
} from '../map/mapConfig';
import {
  addHistoricalSourcesAndLayers,
  addTownYearSourceAndLayers,
  applyMapLanguage,
  applySelectedPlaceHighlight,
  applyYearFilters,
  updateHistoricalSources,
} from '../map/mapLayers';
import {
  featureToHoverTip,
  pointFeatureToPlace,
  polygonFeatureToPlace,
  townTupleToHoverTip,
} from '../map/mapFeatureMapper';
import { useLanguage } from '../i18n/LanguageContext';
import {
  formatPresLoc,
  getParentDisplayName,
  getPlaceDisplayName,
} from '../i18n/placeFormat';
import { translatePlaceType } from '../i18n/placeTypes';

interface HistoricalMapProps {
  year: number;
  bootstrapData: DecodedBootstrapData | null;
  fullMapData: DecodedFullMapData | null;
  historyLoading: boolean;
  selectedPlace: HistoricalPlace | null;
  flyToTarget: FlyToTarget | null;
  placeNameToPy: Map<string, string>;
  onSelectPlace: (place: HistoricalPlace) => void;
  onMapReady: () => void;
}

export const HistoricalMap: React.FC<HistoricalMapProps> = ({
  year,
  bootstrapData,
  fullMapData,
  historyLoading,
  selectedPlace,
  flyToTarget,
  placeNameToPy,
  onSelectPlace,
  onMapReady,
}) => {
  const { lang, t } = useLanguage();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const styleLoadedRef = useRef(false);
  const loadedRef = useRef(false);
  const hydratedFullDataRef = useRef<DecodedFullMapData | null>(null);
  const hoveredPrefIdRef = useRef<string | number | null>(null);
  const hoverRafRef = useRef<number | null>(null);
  const pendingMousePointRef = useRef<maplibregl.Point | null>(null);
  const loadedTownYearsRef = useRef<Set<TownYear>>(new Set());
  const loadingTownYearsRef = useRef<Set<TownYear>>(new Set());
  const townTuplesRef = useRef<Partial<Record<TownYear, TownTuple[]>>>({});
  const [isTiltedOrRotated, setIsTiltedOrRotated] = useState(false);
  const [currentZoom, setCurrentZoom] = useState(4);
  const [loadingTownYear, setLoadingTownYear] = useState<TownYear | null>(null);
  const [hoverTip, setHoverTip] = useState<HoverTip | null>(null);

  const onSelectPlaceRef = useRef(onSelectPlace);
  onSelectPlaceRef.current = onSelectPlace;

  const onMapReadyRef = useRef(onMapReady);
  onMapReadyRef.current = onMapReady;

  const bootstrapDataRef = useRef(bootstrapData);
  bootstrapDataRef.current = bootstrapData;

  const fullMapDataRef = useRef(fullMapData);
  fullMapDataRef.current = fullMapData;

  const yearRef = useRef(year);
  yearRef.current = year;

  const langRef = useRef(lang);
  langRef.current = lang;

  const clearHoveredPolygon = useCallback((map: maplibregl.Map | null) => {
    if (map && hoveredPrefIdRef.current !== null) {
      map.setFeatureState(
        { source: 'pref-polygons', id: hoveredPrefIdRef.current },
        { hover: false }
      );
    }
    hoveredPrefIdRef.current = null;
  }, []);

  const ensureTownYearLoaded = useCallback((map: maplibregl.Map, townYear: TownYear) => {
    if (
      !loadedRef.current ||
      loadedTownYearsRef.current.has(townYear) ||
      loadingTownYearsRef.current.has(townYear)
    ) {
      return;
    }

    loadingTownYearsRef.current.add(townYear);
    setLoadingTownYear(townYear);

    loadTownsForYear(townYear)
      .then((tuples) => {
        if (mapRef.current !== map || !loadedRef.current) return;
        townTuplesRef.current[townYear] = tuples;
        addTownYearSourceAndLayers(
          map,
          townYear,
          tuples,
          yearRef.current === townYear,
          langRef.current
        );
        loadedTownYearsRef.current.add(townYear);
      })
      .catch((err) => {
        console.error(`Failed to load ${townYear} town layer:`, err);
      })
      .finally(() => {
        loadingTownYearsRef.current.delete(townYear);
        setLoadingTownYear((curr) => (curr === townYear ? null : curr));
      });
  }, []);

  const initHistoricalLayers = useCallback(() => {
    const map = mapRef.current;
    const boot = bootstrapDataRef.current;
    if (!map || !styleLoadedRef.current || !boot || loadedRef.current) {
      return;
    }

    const full = fullMapDataRef.current;
    const yr = yearRef.current;

    addHistoricalSourcesAndLayers(
      map,
      yr,
      langRef.current,
      full
        ? {
            prefPolygons: full.allPrefPolygons,
            prefPoints: full.allPrefPoints,
            countyPoints: full.countyPoints,
          }
        : {
            prefPolygons: boot.prefPolygons,
            prefPoints: boot.prefPoints,
          }
    );

    if (full) {
      hydratedFullDataRef.current = full;
    }

    loadedRef.current = true;
    setCurrentZoom(map.getZoom());

    if (isTownYear(yr) && map.getZoom() >= TOWN_LOAD_MIN_ZOOM) {
      ensureTownYearLoaded(map, yr);
    }

    onMapReadyRef.current();
  }, [ensureTownYearLoaded]);

  const handleResetTopDown = useCallback(() => {
    mapRef.current?.easeTo({
      pitch: 0,
      bearing: 0,
      duration: 450,
    });
  }, []);

  // Initialize MapLibre GL map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const viewportWidth = containerRef.current.clientWidth || window.innerWidth;
    const map = new maplibregl.Map({
      container: containerRef.current,
      bounds: CHINA_INITIAL_BOUNDS,
      fitBoundsOptions: {
        padding: getInitialFitPadding(viewportWidth),
      },
      minZoom: MAP_MIN_ZOOM,
      maxZoom: MAP_MAX_ZOOM,
      maxBounds: MAP_MAX_BOUNDS,
      localIdeographFontFamily: LOCAL_IDEOGRAPH_FONT_FAMILY,
      style: createBasemapStyle(),
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }),
      'top-right'
    );
    map.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'top-right');

    const syncCameraOrientation = () => {
      const tiltedOrRotated = map.getPitch() > 0.5 || Math.abs(map.getBearing()) > 0.5;
      setIsTiltedOrRotated((prev) => (prev === tiltedOrRotated ? prev : tiltedOrRotated));
    };

    const handleZoomEnd = () => {
      const z = map.getZoom();
      setCurrentZoom((prev) => (Math.abs(prev - z) < 0.05 ? prev : z));
      const yr = yearRef.current;
      if (isTownYear(yr) && z >= TOWN_LOAD_MIN_ZOOM) {
        ensureTownYearLoaded(map, yr);
      }
    };

    const queryActiveTownHit = (point: maplibregl.Point) => {
      const yr = yearRef.current;
      if (!isTownYear(yr) || map.getZoom() < TOWN_DISPLAY_MIN_ZOOM) return null;
      const { dotsId, labelsId } = getTownLayerIds(yr);
      const townLayers = [dotsId, labelsId].filter((id) => map.getLayer(id));
      if (townLayers.length === 0) return null;
      const hits = map.queryRenderedFeatures(point, { layers: townLayers });
      if (hits.length === 0) return null;
      const idx = Number(hits[0].properties?.i);
      const tuple = townTuplesRef.current[yr]?.[idx];
      if (!tuple) return null;
      return { yr, idx, tuple };
    };

    const processHoverHit = () => {
      hoverRafRef.current = null;
      const point = pendingMousePointRef.current;
      if (!point || !loadedRef.current) return;

      const activePointLayers = INTERACTIVE_POINT_LAYERS.filter((id) => map.getLayer(id));
      const pointHits =
        activePointLayers.length > 0
          ? map.queryRenderedFeatures(point, { layers: activePointLayers })
          : [];
      const pgnHits = map.getLayer('pref-fill')
        ? map.queryRenderedFeatures(point, { layers: ['pref-fill'] })
        : [];

      if (pgnHits.length > 0 && pgnHits[0].id !== undefined) {
        const featId = pgnHits[0].id;
        if (hoveredPrefIdRef.current !== null && hoveredPrefIdRef.current !== featId) {
          map.setFeatureState(
            { source: 'pref-polygons', id: hoveredPrefIdRef.current },
            { hover: false }
          );
        }
        hoveredPrefIdRef.current = featId;
        map.setFeatureState({ source: 'pref-polygons', id: featId }, { hover: true });
      } else {
        clearHoveredPolygon(map);
      }

      if (pointHits.length > 0) {
        const hit = pointHits[0];
        const layer = hit.layer.id.startsWith('county') ? 'county' : 'prefecture';
        map.getCanvas().style.cursor = 'pointer';
        const tip = featureToHoverTip(hit, point, layer);
        if (tip) setHoverTip(tip);
        return;
      }

      const townHit = queryActiveTownHit(point);
      if (townHit) {
        map.getCanvas().style.cursor = 'pointer';
        setHoverTip(townTupleToHoverTip(townHit.tuple, point));
        return;
      }

      if (pgnHits.length > 0) {
        map.getCanvas().style.cursor = 'pointer';
        const tip = featureToHoverTip(pgnHits[0], point, 'prefecture');
        if (tip) setHoverTip(tip);
        return;
      }

      map.getCanvas().style.cursor = '';
      setHoverTip(null);
    };

    const handleMouseMove = (e: maplibregl.MapMouseEvent) => {
      if (!loadedRef.current) return;
      pendingMousePointRef.current = e.point;
      if (hoverRafRef.current === null) {
        hoverRafRef.current = window.requestAnimationFrame(processHoverHit);
      }
    };

    const handleMouseLeave = () => {
      if (hoverRafRef.current !== null) {
        window.cancelAnimationFrame(hoverRafRef.current);
        hoverRafRef.current = null;
      }
      pendingMousePointRef.current = null;
      clearHoveredPolygon(map);
      map.getCanvas().style.cursor = '';
      setHoverTip(null);
    };

    const handleClick = (e: maplibregl.MapMouseEvent) => {
      if (!loadedRef.current) return;
      const activePointLayers = INTERACTIVE_POINT_LAYERS.filter((id) => map.getLayer(id));
      const pointHits =
        activePointLayers.length > 0
          ? map.queryRenderedFeatures(e.point, { layers: activePointLayers })
          : [];
      if (pointHits.length > 0) {
        onSelectPlaceRef.current(pointFeatureToPlace(pointHits[0]));
        return;
      }

      const townHit = queryActiveTownHit(e.point);
      if (townHit) {
        onSelectPlaceRef.current(townTupleToPlace(townHit.tuple, townHit.yr, townHit.idx));
        return;
      }

      const pgnHits = map.getLayer('pref-fill')
        ? map.queryRenderedFeatures(e.point, { layers: ['pref-fill'] })
        : [];
      if (pgnHits.length > 0) {
        onSelectPlaceRef.current(polygonFeatureToPlace(pgnHits[0], e.lngLat));
      }
    };

    map.on('pitch', syncCameraOrientation);
    map.on('rotate', syncCameraOrientation);
    map.on('moveend', syncCameraOrientation);
    map.on('zoomend', handleZoomEnd);
    map.on('mousemove', handleMouseMove);
    map.on('click', handleClick);
    map.getCanvas().addEventListener('mouseleave', handleMouseLeave);

    // Use style.load so CHGIS vector layers mount immediately without waiting for remote ArcGIS tiles.
    map.on('style.load', () => {
      styleLoadedRef.current = true;
      initHistoricalLayers();
    });

    mapRef.current = map;

    return () => {
      if (hoverRafRef.current !== null) {
        window.cancelAnimationFrame(hoverRafRef.current);
        hoverRafRef.current = null;
      }
      pendingMousePointRef.current = null;
      styleLoadedRef.current = false;
      loadedRef.current = false;
      hydratedFullDataRef.current = null;
      hoveredPrefIdRef.current = null;
      loadedTownYearsRef.current.clear();
      loadingTownYearsRef.current.clear();
      map.getCanvas().removeEventListener('mouseleave', handleMouseLeave);
      map.off('pitch', syncCameraOrientation);
      map.off('rotate', syncCameraOrientation);
      map.off('moveend', syncCameraOrientation);
      map.off('zoomend', handleZoomEnd);
      map.off('mousemove', handleMouseMove);
      map.off('click', handleClick);
      map.remove();
      mapRef.current = null;
    };
  }, [clearHoveredPolygon, ensureTownYearLoaded, initHistoricalLayers]);

  // Coordinate mounting when bootstrapData arrives after style.load
  useEffect(() => {
    if (bootstrapData) {
      initHistoricalLayers();
    }
  }, [bootstrapData, initHistoricalLayers]);

  // Hydrate full historical polygons, prefecture seats, and county seats after background fetch completes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current || !fullMapData || hydratedFullDataRef.current === fullMapData) {
      return;
    }

    clearHoveredPolygon(map);
    updateHistoricalSources(map, {
      prefPolygons: fullMapData.allPrefPolygons,
      prefPoints: fullMapData.allPrefPoints,
      countyPoints: fullMapData.countyPoints,
    });
    hydratedFullDataRef.current = fullMapData;
  }, [fullMapData, clearHoveredPolygon]);

  // Update GPU filters instantaneously whenever `year` changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;

    applyYearFilters(map, year);

    // Debounce lazy loading when scrubbing across 1820 or 1911 at close zoom
    if (
      isTownYear(year) &&
      map.getZoom() >= TOWN_LOAD_MIN_ZOOM &&
      !loadedTownYearsRef.current.has(year)
    ) {
      const timer = window.setTimeout(() => {
        if (mapRef.current === map && loadedRef.current && yearRef.current === year) {
          ensureTownYearLoaded(map, year);
        }
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [year, ensureTownYearLoaded]);

  // Switch MapLibre symbol labels instantaneously when language changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    applyMapLanguage(map, lang);
  }, [lang]);

  // Highlight selected place & pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;

    if (selectedPlace && selectedPlace.layer === 'town' && isTownYear(selectedPlace.beg)) {
      ensureTownYearLoaded(map, selectedPlace.beg);
    }

    applySelectedPlaceHighlight(map, selectedPlace, year);
  }, [selectedPlace, year, ensureTownYearLoaded]);

  // Smooth flyTo when triggered from search or history card
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTarget) return;
    map.flyTo({
      center: [flyToTarget.lon, flyToTarget.lat],
      zoom: flyToTarget.zoom,
      duration: 900,
      essential: true,
    });
  }, [flyToTarget]);

  const showHistoryPill =
    loadingTownYear === null && historyLoading && (year !== 1911 || currentZoom >= 7);

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full" />

      {loadingTownYear !== null && (
        <div className="pointer-events-none fixed bottom-[142px] left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#8b7355]/30 bg-[#faf6ee]/95 backdrop-blur-md shadow-md text-xs text-[#4a3e33]">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9e3b2e]" />
          <span>{t.map.loadingTowns(loadingTownYear)}</span>
        </div>
      )}

      {showHistoryPill && (
        <div className="pointer-events-none fixed bottom-[142px] left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#8b7355]/30 bg-[#faf6ee]/95 backdrop-blur-md shadow-md text-xs text-[#4a3e33]">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#9e3b2e]" />
          <span>{t.map.loadingHistory}</span>
        </div>
      )}

      {isTiltedOrRotated && (
        <button
          type="button"
          onClick={handleResetTopDown}
          title={t.map.resetViewTitle}
          aria-label={t.map.resetViewAria}
          className="absolute top-[198px] right-4 z-10 flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#9e3b2e]/45 bg-[#faf6ee]/95 hover:bg-[#f4e8e4] active:scale-[0.98] text-[#9e3b2e] hover:text-[#7e2b20] text-xs font-medium shadow-[0_4px_16px_rgba(44,36,29,0.16)] backdrop-blur-md transition-all cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5 shrink-0" />
          <span>{t.map.resetView}</span>
        </button>
      )}

      {hoverTip && (() => {
        const displayName = getPlaceDisplayName(hoverTip, lang);
        const typeLabel = translatePlaceType(hoverTip.type, hoverTip.layer, lang);
        const parentLabel = getParentDisplayName(hoverTip.parentName, placeNameToPy, lang);
        const typeText = parentLabel ? `${typeLabel} · ${parentLabel}` : typeLabel;
        const presLocText = formatPresLoc(hoverTip.presLoc, lang);
        return (
          <div
            className="pointer-events-none fixed z-20 max-w-64 px-2.5 py-1.5 rounded-lg bg-[#2c241d]/90 text-[#faf6ee] text-xs shadow-md backdrop-blur-xs"
            style={{
              left: hoverTip.x + 14,
              top: hoverTip.y - 12,
            }}
          >
            <div className="flex items-center gap-1.5">
              <span className="font-medium">{displayName}</span>
              <span className="text-[10px] text-[#d9c7ae]">{typeText}</span>
            </div>
            {presLocText && (
              <div className="mt-0.5 text-[11px] text-[#e8d5b7] leading-tight truncate">
                {presLocText}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
};
