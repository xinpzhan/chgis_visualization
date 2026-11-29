import type maplibregl from 'maplibre-gl';
import type { TownYear } from '../data/townsStore';

export const CHINA_INITIAL_CENTER: [number, number] = [108.5, 34.2];
export const CHINA_INITIAL_ZOOM = 4.5;
export const MAP_MIN_ZOOM = 3;
export const MAP_MAX_ZOOM = 13;
export const MAP_MAX_BOUNDS: [[number, number], [number, number]] = [
  [60, 5],
  [150, 60],
];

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

export const DUAL_LABEL_TEXT_FIELD: maplibregl.ExpressionSpecification = [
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

/**
 * Returns the borderless physical-terrain MapLibre basemap style.
 */
export function createBasemapStyle(): maplibregl.StyleSpecification {
  return {
    version: 8,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      'esri-physical': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Physical_Map/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 8,
        attribution:
          'Terrain: Esri World Physical & Shaded Relief (No Modern Borders) · Historical Data: Harvard CHGIS v6',
      },
      'esri-hillshade': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 14,
      },
    },
    layers: [
      {
        id: 'basemap-physical',
        type: 'raster',
        source: 'esri-physical',
        paint: {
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
