import type maplibregl from 'maplibre-gl';
import type { HistoricalPlace, Language } from '../types';
import {
  TOWN_YEARS,
  type TownTuple,
  type TownYear,
  buildTownGeoJSON,
} from '../data/townsStore';
import {
  TOWN_DISPLAY_MIN_ZOOM,
  createTierTimeFilter,
  createTimeFilter,
  getDualLabelTextField,
  getTownLabelTextField,
  getTownLayerIds,
} from './mapConfig';

export interface HistoricalSourcesData {
  prefPolygons: GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon>;
  prefPoints: GeoJSON.FeatureCollection<GeoJSON.Point>;
  countyPoints?: GeoJSON.FeatureCollection<GeoJSON.Point>;
}

const EMPTY_POINTS: GeoJSON.FeatureCollection<GeoJSON.Point> = {
  type: 'FeatureCollection',
  features: [],
};

/**
 * Registers core CHGIS GeoJSON sources and rendering layers on initial map load.
 */
export function addHistoricalSourcesAndLayers(
  map: maplibregl.Map,
  initialYear: number,
  lang: Language = 'zh',
  initialData: HistoricalSourcesData
): void {
  const timeFilter = createTimeFilter(initialYear);
  const labelTextField = getDualLabelTextField(lang);

  map.addSource('pref-polygons', {
    type: 'geojson',
    data: initialData.prefPolygons,
    maxzoom: 13,
    buffer: 64,
  });

  map.addSource('pref-points', {
    type: 'geojson',
    data: initialData.prefPoints,
    maxzoom: 13,
    buffer: 64,
  });

  map.addSource('county-points', {
    type: 'geojson',
    data: initialData.countyPoints ?? EMPTY_POINTS,
    maxzoom: 13,
    buffer: 64,
  });

  map.addSource('selected-pin', {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
  });

  // 1. Prefecture Polygons Fill (warm antique parchment/ochre tone)
  map.addLayer({
    id: 'pref-fill',
    type: 'fill',
    source: 'pref-polygons',
    filter: timeFilter,
    paint: {
      'fill-color': [
        'case',
        ['boolean', ['feature-state', 'hover'], false],
        '#b85c42',
        '#c9965b',
      ],
      'fill-opacity': [
        'interpolate',
        ['linear'],
        ['zoom'],
        3.5,
        ['case', ['boolean', ['feature-state', 'hover'], false], 0.52, 0.40],
        7,
        ['case', ['boolean', ['feature-state', 'hover'], false], 0.42, 0.28],
        10,
        ['case', ['boolean', ['feature-state', 'hover'], false], 0.30, 0.16],
      ],
    },
  });

  // 2. Prefecture Polygons Outline
  map.addLayer({
    id: 'pref-outline',
    type: 'line',
    source: 'pref-polygons',
    filter: timeFilter,
    paint: {
      'line-color': [
        'case',
        ['boolean', ['feature-state', 'hover'], false],
        '#8c2d1f',
        '#7a5233',
      ],
      'line-width': ['interpolate', ['linear'], ['zoom'], 3.5, 0.65, 6, 1.15, 9, 1.8],
      'line-opacity': 0.72,
    },
  });

  // 3. Selected Prefecture Highlight Outline
  map.addLayer({
    id: 'pref-selected-outline',
    type: 'line',
    source: 'pref-polygons',
    filter: ['==', ['get', 'id'], '__none__'],
    paint: {
      'line-color': '#9e3b2e',
      'line-width': 2.8,
      'line-opacity': 0.95,
    },
  });

  // 4. County Seats (Zoom in: >= 7.0)
  map.addLayer({
    id: 'county-dots',
    type: 'circle',
    source: 'county-points',
    minzoom: 7.0,
    filter: timeFilter,
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 7, 2.2, 10, 4],
      'circle-color': '#faf6ee',
      'circle-stroke-color': '#6e563f',
      'circle-stroke-width': 1.2,
      'circle-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0.5, 8, 0.95],
    },
  });

  map.addLayer({
    id: 'county-labels',
    type: 'symbol',
    source: 'county-points',
    minzoom: 7.2,
    filter: timeFilter,
    layout: {
      'text-field': labelTextField,
      'text-font': ['Noto Sans Regular'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 7.2, 10.5, 10, 12.5],
      'text-line-height': 1.12,
      'text-offset': [0, 0.85],
      'text-anchor': 'top',
      'text-padding': 5,
      'symbol-sort-key': ['get', 's'],
    },
    paint: {
      'text-color': '#4a3d31',
      'text-halo-color': 'rgba(250, 246, 238, 0.92)',
      'text-halo-width': 1.4,
    },
  });

  // 5. Regular Prefecture Seats (Dots visible from overview zoom 2.0; labels from zoom 5.2)
  map.addLayer({
    id: 'pref-tier2-dots',
    type: 'circle',
    source: 'pref-points',
    minzoom: 2.0,
    filter: createTierTimeFilter(initialYear, 2),
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 2.5, 1.5, 3.5, 1.8, 5.2, 2.5, 8, 4.2],
      'circle-color': '#faf6ee',
      'circle-stroke-color': '#8a482d',
      'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 3.5, 1.0, 5.2, 1.5],
      'circle-opacity': ['interpolate', ['linear'], ['zoom'], 2.5, 0.58, 3.5, 0.72, 5.2, 0.95],
    },
  });

  map.addLayer({
    id: 'pref-tier2-labels',
    type: 'symbol',
    source: 'pref-points',
    minzoom: 5.2,
    filter: createTierTimeFilter(initialYear, 2),
    layout: {
      'text-field': labelTextField,
      'text-font': ['Noto Sans Regular'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 5.2, 11, 8, 13.5],
      'text-line-height': 1.12,
      'text-offset': [0, 0.85],
      'text-anchor': 'top',
      'text-padding': 7,
      'symbol-sort-key': ['get', 's'],
    },
    paint: {
      'text-color': '#382b20',
      'text-halo-color': 'rgba(250, 246, 238, 0.95)',
      'text-halo-width': 1.6,
    },
  });

  // 6. Tier 1 Capitals & Major Historical Hubs
  map.addLayer({
    id: 'pref-tier1-dots',
    type: 'circle',
    source: 'pref-points',
    minzoom: 1.5,
    filter: createTierTimeFilter(initialYear, 1),
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 2.4, 3.5, 3.2, 7, 5.2],
      'circle-color': '#9e3b2e',
      'circle-stroke-color': '#faf6ee',
      'circle-stroke-width': 1.6,
    },
  });

  map.addLayer({
    id: 'pref-tier1-labels',
    type: 'symbol',
    source: 'pref-points',
    minzoom: 1.5,
    filter: createTierTimeFilter(initialYear, 1),
    layout: {
      'text-field': labelTextField,
      'text-font': ['Noto Sans Regular'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 2, 10, 3.5, 11.5, 6, 13.5, 9, 15.5],
      'text-line-height': 1.12,
      'text-offset': [0, 0.9],
      'text-anchor': 'top',
      'text-padding': 8,
      'symbol-sort-key': ['get', 's'],
    },
    paint: {
      'text-color': '#231912',
      'text-halo-color': 'rgba(250, 246, 238, 0.96)',
      'text-halo-width': 2.0,
    },
  });

  // 7. Selected Pin Marker
  map.addLayer({
    id: 'selected-pin-halo',
    type: 'circle',
    source: 'selected-pin',
    paint: {
      'circle-radius': 13,
      'circle-color': '#9e3b2e',
      'circle-opacity': 0.22,
    },
  });

  map.addLayer({
    id: 'selected-pin-core',
    type: 'circle',
    source: 'selected-pin',
    paint: {
      'circle-radius': 6,
      'circle-color': '#9e3b2e',
      'circle-stroke-color': '#faf6ee',
      'circle-stroke-width': 2.5,
    },
  });
}

/**
 * Replaces the GeoJSON data of core prefecture and county sources after background hydration.
 */
export function updateHistoricalSources(
  map: maplibregl.Map,
  data: HistoricalSourcesData
): void {
  const prefPolySrc = map.getSource('pref-polygons') as maplibregl.GeoJSONSource | undefined;
  if (prefPolySrc) prefPolySrc.setData(data.prefPolygons);

  const prefPtsSrc = map.getSource('pref-points') as maplibregl.GeoJSONSource | undefined;
  if (prefPtsSrc) prefPtsSrc.setData(data.prefPoints);

  const countyPtsSrc = map.getSource('county-points') as maplibregl.GeoJSONSource | undefined;
  if (countyPtsSrc && data.countyPoints) countyPtsSrc.setData(data.countyPoints);
}

/**
 * Adds a lazily loaded 1820/1911 village/town source and its dot/label layers.
 */
export function addTownYearSourceAndLayers(
  map: maplibregl.Map,
  townYear: TownYear,
  tuples: TownTuple[],
  isVisible: boolean,
  lang: Language = 'zh'
): void {
  const { sourceId, dotsId, labelsId } = getTownLayerIds(townYear);
  const visibility = isVisible ? 'visible' : 'none';

  if (!map.getSource(sourceId)) {
    map.addSource(sourceId, {
      type: 'geojson',
      data: buildTownGeoJSON(tuples),
      maxzoom: 12,
      buffer: 64,
      tolerance: 0.375,
    });
  }

  if (!map.getLayer(dotsId)) {
    map.addLayer(
      {
        id: dotsId,
        type: 'circle',
        source: sourceId,
        minzoom: TOWN_DISPLAY_MIN_ZOOM,
        layout: { visibility },
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 2.2, 10.5, 2.7, 12, 3.1],
          'circle-color': '#7a5e42',
          'circle-stroke-color': '#faf6ee',
          'circle-stroke-width': 1.0,
          'circle-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.72, 9.6, 0.92],
          'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 9, 0.72, 9.6, 0.95],
        },
      },
      map.getLayer('county-dots') ? 'county-dots' : undefined
    );
  }

  if (!map.getLayer(labelsId)) {
    map.addLayer(
      {
        id: labelsId,
        type: 'symbol',
        source: sourceId,
        minzoom: 9.4,
        layout: {
          visibility,
          'text-field': getTownLabelTextField(lang),
          'text-font': ['Noto Sans Regular'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 9.4, 10, 11.5, 11.5],
          'text-offset': [0, 0.75],
          'text-anchor': 'top',
          'text-padding': 4,
          'text-optional': true,
          'symbol-sort-key': 200,
        },
        paint: {
          'text-color': '#5a4a3b',
          'text-halo-color': 'rgba(250, 246, 238, 0.94)',
          'text-halo-width': 1.4,
        },
      },
      map.getLayer('county-labels') ? 'county-labels' : undefined
    );
  }
}

/**
 * Updates GPU time filters across all prefecture/county layers and toggles town visibility.
 */
export function applyYearFilters(map: maplibregl.Map, year: number): void {
  const timeFilter = createTimeFilter(year);
  const tier2Filter = createTierTimeFilter(year, 2);
  const tier1Filter = createTierTimeFilter(year, 1);

  const simpleTimeLayers = ['pref-fill', 'pref-outline', 'county-dots', 'county-labels'] as const;
  for (const layerId of simpleTimeLayers) {
    if (map.getLayer(layerId)) map.setFilter(layerId, timeFilter);
  }

  if (map.getLayer('pref-tier2-dots')) map.setFilter('pref-tier2-dots', tier2Filter);
  if (map.getLayer('pref-tier2-labels')) map.setFilter('pref-tier2-labels', tier2Filter);
  if (map.getLayer('pref-tier1-dots')) map.setFilter('pref-tier1-dots', tier1Filter);
  if (map.getLayer('pref-tier1-labels')) map.setFilter('pref-tier1-labels', tier1Filter);

  for (const townYr of TOWN_YEARS) {
    const visibility = year === townYr ? 'visible' : 'none';
    const { dotsId, labelsId } = getTownLayerIds(townYr);
    if (map.getLayer(dotsId)) map.setLayoutProperty(dotsId, 'visibility', visibility);
    if (map.getLayer(labelsId)) map.setLayoutProperty(labelsId, 'visibility', visibility);
  }
}

/**
 * Switches MapLibre symbol label expressions instantaneously between Chinese and Pinyin.
 */
export function applyMapLanguage(map: maplibregl.Map, lang: Language): void {
  const dualField = getDualLabelTextField(lang);
  for (const layerId of ['pref-tier1-labels', 'pref-tier2-labels', 'county-labels'] as const) {
    if (map.getLayer(layerId)) {
      map.setLayoutProperty(layerId, 'text-field', dualField);
    }
  }

  const townField = getTownLabelTextField(lang);
  for (const townYr of TOWN_YEARS) {
    const { labelsId } = getTownLayerIds(townYr);
    if (map.getLayer(labelsId)) {
      map.setLayoutProperty(labelsId, 'text-field', townField);
    }
  }
}

/**
 * Updates the selected location pin marker and highlighted prefecture polygon outline.
 */
export function applySelectedPlaceHighlight(
  map: maplibregl.Map,
  selectedPlace: HistoricalPlace | null,
  year: number
): void {
  const pinSrc = map.getSource('selected-pin') as maplibregl.GeoJSONSource | undefined;
  if (pinSrc) {
    pinSrc.setData({
      type: 'FeatureCollection',
      features: selectedPlace
        ? [
            {
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'Point',
                coordinates: [selectedPlace.lon, selectedPlace.lat],
              },
            },
          ]
        : [],
    });
  }

  if (map.getLayer('pref-selected-outline')) {
    if (selectedPlace && selectedPlace.layer === 'prefecture') {
      map.setFilter('pref-selected-outline', [
        'all',
        ['<=', ['get', 'b'], year],
        ['>=', ['get', 'e'], year],
        ['==', ['get', 'n'], selectedPlace.name],
      ]);
    } else {
      map.setFilter('pref-selected-outline', ['==', ['get', 'id'], '__none__']);
    }
  }
}
