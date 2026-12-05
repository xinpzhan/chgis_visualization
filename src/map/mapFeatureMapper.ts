import type maplibregl from 'maplibre-gl';
import type { HistoricalPlace, HoverTip, PlaceLayer } from '../types';
import type { TownTuple } from '../data/townsStore';

/**
 * Converts a rendered MapLibre prefecture or county point feature to a HistoricalPlace.
 */
export function pointFeatureToPlace(
  feature: maplibregl.MapGeoJSONFeature
): HistoricalPlace {
  const p = feature.properties;
  const geom = feature.geometry as GeoJSON.Point;
  const isCounty = feature.layer.id.startsWith('county');

  return {
    id: String(p.id),
    sysId: String(p.sid),
    name: String(p.n),
    nameTrad: String(p.nt || p.n),
    namePy: String(p.py || ''),
    type: String(p.t || (isCounty ? '县' : '州府')),
    layer: isCounty ? 'county' : 'prefecture',
    beg: Number(p.b),
    end: Number(p.e),
    tier: (Number(p.r) as 1 | 2 | 3) || (isCounty ? 3 : 2),
    lon: geom.coordinates[0],
    lat: geom.coordinates[1],
    presLoc: p.p ? String(p.p) : undefined,
    modernShort: p.ms ? String(p.ms) : undefined,
  };
}

/**
 * Converts a rendered MapLibre prefecture polygon feature to a HistoricalPlace.
 */
export function polygonFeatureToPlace(
  feature: maplibregl.MapGeoJSONFeature,
  fallbackLngLat: maplibregl.LngLat
): HistoricalPlace {
  const p = feature.properties;

  return {
    id: String(p.id),
    sysId: String(p.sid),
    name: String(p.n),
    nameTrad: String(p.nt || p.n),
    namePy: String(p.py || ''),
    type: String(p.t || '州府'),
    layer: 'prefecture',
    beg: Number(p.b),
    end: Number(p.e),
    tier: 2,
    lon: Number(p.cx ?? fallbackLngLat.lng),
    lat: Number(p.cy ?? fallbackLngLat.lat),
    presLoc: p.p ? String(p.p) : undefined,
    modernShort: p.ms ? String(p.ms) : undefined,
  };
}

/**
 * Builds a HoverTip from a prefecture/county GeoJSON feature, or returns null if unnamed.
 */
export function featureToHoverTip(
  feature: maplibregl.MapGeoJSONFeature,
  point: maplibregl.Point,
  layer: PlaceLayer
): HoverTip | null {
  const props = feature.properties;
  if (!props?.n) return null;

  return {
    x: point.x,
    y: point.y,
    name: String(props.n),
    namePy: String(props.py || ''),
    type: String(props.t || ''),
    layer,
    presLoc: props.p ? String(props.p) : undefined,
  };
}

/**
 * Builds a HoverTip from a compact 1820/1911 village/town tuple.
 */
export function townTupleToHoverTip(
  tuple: TownTuple,
  point: maplibregl.Point
): HoverTip {
  return {
    x: point.x,
    y: point.y,
    name: tuple[1],
    namePy: tuple[3],
    type: '村镇',
    layer: 'town',
    parentName: tuple[6] || undefined,
    presLoc: tuple[7] || undefined,
  };
}
