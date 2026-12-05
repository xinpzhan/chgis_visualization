import type { HistoricalPlace } from '../types';
import { sanitizeChgisPinyin } from '../i18n/placeFormat';

export type TownYear = 1820 | 1911;

export const TOWN_YEARS: readonly TownYear[] = [1820, 1911];

/**
 * Compact 8-element tuple stored in /data/towns_<year>.json:
 * [sysId, name, nameTradOrEmpty, namePy, lon, lat, parentName, presLoc]
 */
export type TownTuple = [
  sysId: string,
  name: string,
  nameTrad: string,
  namePy: string,
  lon: number,
  lat: number,
  parent: string,
  presLoc: string,
];

const cache = new Map<TownYear, TownTuple[]>();
const inflight = new Map<TownYear, Promise<TownTuple[]>>();

export function isTownYear(year: number): year is TownYear {
  return year === 1820 || year === 1911;
}

export function getCachedTowns(year: TownYear): TownTuple[] | undefined {
  return cache.get(year);
}

/**
 * Lazily fetches and caches the compact village/town tuple dataset for 1820 or 1911.
 * Deduplicates concurrent requests across map and search components.
 */
export async function loadTownsForYear(year: TownYear): Promise<TownTuple[]> {
  const cached = cache.get(year);
  if (cached) return cached;

  const existing = inflight.get(year);
  if (existing) return existing;

  const promise = fetch(`${import.meta.env.BASE_URL}data/towns_${year}.json`)
    .then((res) => {
      if (!res.ok) {
        throw new Error(`Failed to load towns_${year}.json (${res.status})`);
      }
      return res.json() as Promise<TownTuple[]>;
    })
    .then((data) => {
      cache.set(year, data);
      inflight.delete(year);
      return data;
    })
    .catch((err) => {
      inflight.delete(year);
      throw err;
    });

  inflight.set(year, promise);
  return promise;
}

export function townTupleToPlace(t: TownTuple, year: TownYear, idx: number): HistoricalPlace {
  return {
    id: `town_${year}_${t[0]}_${idx}`,
    sysId: t[0],
    name: t[1],
    nameTrad: t[2] || t[1],
    namePy: t[3],
    type: '村镇',
    layer: 'town',
    beg: year,
    end: year,
    tier: 4,
    lon: t[4],
    lat: t[5],
    parentName: t[6] || undefined,
    presLoc: t[7] || undefined,
  };
}

/**
 * Builds a minimal GeoJSON FeatureCollection with only index + label to keep
 * MapLibre Web Worker structuredClone overhead as small as possible.
 */
export function buildTownGeoJSON(tuples: TownTuple[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  const features: GeoJSON.Feature<GeoJSON.Point>[] = new Array(tuples.length);
  for (let i = 0; i < tuples.length; i++) {
    const t = tuples[i];
    features[i] = {
      type: 'Feature',
      id: i,
      properties: { i, n: t[1], py: sanitizeChgisPinyin(t[3]) },
      geometry: {
        type: 'Point',
        coordinates: [t[4], t[5]],
      },
    };
  }
  return {
    type: 'FeatureCollection',
    features,
  };
}
