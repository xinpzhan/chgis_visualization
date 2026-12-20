import type maplibregl from 'maplibre-gl';
import type { TownYear } from '../data/townsStore';
import type { Language } from '../types';

// Covers the full 1911 CHGIS extent (71.95°E–135.10°E, 18.16°N–53.56°N) with balanced margin,
// while also keeping 1820's extended frontier regions visible on standard desktop viewports.
export const CHINA_INITIAL_BOUNDS: [[number, number], [number, number]] = [
  [71.0, 17.0],
  [136.5, 54.5],
];
export const MAP_MIN_ZOOM = 1.5;
export const MAP_MAX_ZOOM = 13;
// Wide enough to allow fitBounds + bottom timeline padding on ultrawide desktop and portrait mobile
// without MapLibre clamping the zoom inward.
export const MAP_MAX_BOUNDS: [[number, number], [number, number]] = [
  [20, -45],
  [180, 78],
];

/**
 * Returns responsive viewport padding (in px) so the initial full-extent fit
 * stays clear of the top search/header bars and the bottom floating TimelineBar.
 */
export function getInitialFitPadding(viewportWidth: number): maplibregl.PaddingOptions {
  if (viewportWidth < 640) {
    return { top: 72, right: 16, bottom: 176, left: 16 };
  }
  return { top: 64, right: 56, bottom: 164, left: 48 };
}

export const LOCAL_IDEOGRAPH_FONT_FAMILY =
  '"PingFang SC", "Noto Sans SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

export const TOWN_LOAD_MIN_ZOOM = 8.2;
export const TOWN_DISPLAY_MIN_ZOOM = 9.0;

export const INTERACTIVE_POINT_LAYERS = [
  'pref-tier1-dots',
  'pref-tier1-labels',
  'pref-tier2-dots',
  'pref-tier2-labels',
  'county-dots',
  'county-labels',
] as const;

export function getDualLabelTextField(lang: Language): maplibregl.ExpressionSpecification {
  if (lang === 'en') {
    return [
      'match',
      ['coalesce', ['get', 'py'], ''],
      '',
      ['get', 'n'],
      '郪 Xian',
      'Qi Xian',
      'Niu鞞 Xian',
      'Niubing Xian',
      '廮tao Guo',
      'Yingtao Guo',
      ['get', 'py'],
    ];
  }
  return [
    'case',
    ['all', ['has', 'ms'], ['!=', ['get', 'ms'], '']],
    [
      'format',
      ['get', 'n'],
      {},
      '\n',
      {},
      ['concat', '今', ['get', 'ms']],
      { 'font-scale': 0.76, 'text-color': '#6e5e4f' },
    ],
    ['get', 'n'],
  ];
}

export function getTownLabelTextField(lang: Language): maplibregl.ExpressionSpecification {
  if (lang === 'en') {
    return [
      'case',
      ['!=', ['coalesce', ['get', 'py'], ''], ''],
      ['get', 'py'],
      ['get', 'n'],
    ];
  }
  return ['get', 'n'];
}

export const DUAL_LABEL_TEXT_FIELD: maplibregl.ExpressionSpecification = getDualLabelTextField('zh');

/**
 * Returns the borderless physical-terrain MapLibre basemap style with self-hosted
 * Natural Earth offline relief (z=0–6) and high-zoom online Esri terrain detail (z>=6).
 */
export function createBasemapStyle(): maplibregl.StyleSpecification {
  // String concatenation only: never wrap MapLibre URL templates in `new URL()` (it encodes `{}` braces).
  const baseHref =
    typeof window !== 'undefined'
      ? `${window.location.origin}${import.meta.env.BASE_URL}`
      : import.meta.env.BASE_URL;

  return {
    version: 8,
    glyphs: `${baseHref}fonts/{fontstack}/{range}.pbf`,
    sources: {
      'offline-relief-world': {
        type: 'raster',
        tiles: [`${baseHref}tiles/relief/{z}/{x}/{y}.webp`],
        tileSize: 256,
        minzoom: 0,
        maxzoom: 3,
        attribution:
          'Terrain: Natural Earth & Esri World Physical / Shaded Relief (No Modern Borders) · Historical Data: Harvard CHGIS v6',
      },
      'offline-relief-china': {
        type: 'raster',
        tiles: [`${baseHref}tiles/relief/{z}/{x}/{y}.webp`],
        tileSize: 256,
        minzoom: 4,
        maxzoom: 6,
        bounds: [55, 5, 150, 62],
      },
      'esri-physical': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Physical_Map/MapServer/tile/{z}/{y}/{x}',
          'https://services.arcgisonline.com/ArcGIS/rest/services/World_Physical_Map/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        minzoom: 6,
        maxzoom: 8,
      },
      'esri-hillshade': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}',
          'https://services.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        minzoom: 6,
        maxzoom: 14,
      },
    },
    layers: [
      {
        id: 'basemap-offline-world',
        type: 'raster',
        source: 'offline-relief-world',
        paint: {
          'raster-saturation': -0.25,
          'raster-brightness-min': 0.05,
          'raster-brightness-max': 0.96,
          'raster-contrast': -0.05,
        },
      },
      {
        id: 'basemap-offline-china',
        type: 'raster',
        source: 'offline-relief-china',
        minzoom: 4,
        paint: {
          'raster-saturation': -0.25,
          'raster-brightness-min': 0.05,
          'raster-brightness-max': 0.96,
          'raster-contrast': -0.05,
        },
      },
      {
        id: 'basemap-physical',
        type: 'raster',
        source: 'esri-physical',
        minzoom: 6,
        paint: {
          'raster-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.0, 6.8, 1.0],
          'raster-saturation': -0.28,
          'raster-brightness-min': 0.04,
          'raster-brightness-max': 0.96,
          'raster-contrast': -0.05,
        },
      },
      {
        id: 'basemap-relief-detail',
        type: 'raster',
        source: 'esri-hillshade',
        minzoom: 6,
        paint: {
          'raster-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            6,
            0.0,
            8,
            0.36,
            11,
            0.55,
          ],
          'raster-contrast': 0.08,
        },
      },
    ],
  };
}

export function createTimeFilter(year: number): maplibregl.ExpressionSpecification {
  return ['all', ['<=', ['get', 'b'], year], ['>=', ['get', 'e'], year]];
}

export function createTierTimeFilter(
  year: number,
  tier: 1 | 2
): maplibregl.ExpressionSpecification {
  return ['all', createTimeFilter(year), ['==', ['get', 'r'], tier]];
}

export function getTownLayerIds(townYear: TownYear): {
  sourceId: string;
  dotsId: string;
  labelsId: string;
} {
  return {
    sourceId: `town-points-${townYear}`,
    dotsId: `town-dots-${townYear}`,
    labelsId: `town-labels-${townYear}`,
  };
}
