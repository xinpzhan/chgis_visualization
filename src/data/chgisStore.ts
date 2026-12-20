import type { CoverageReport, HistoricalPlace, PlaceLayer } from '../types';
import { MIN_YEAR, MAX_YEAR } from './dynasties';

/**
 * Compact delta-encoded polygon geometry:
 * - [0, rings] for Polygon, where each ring is flat [x0, y0, dx1, dy1, ...] scaled by 1000.
 * - [1, polys] for MultiPolygon, where each poly is an array of rings.
 */
export type CompactPolygonGeom = [0, number[][]] | [1, number[][][]];

/**
 * Compact 13-element polygon feature tuple:
 * [featId, id, sid, name, nameTradOrEmpty, namePy, type, beg, end, presLoc, cx, cy, geomIdx]
 */
export type CompactPolygonFeatureTuple = [
  featId: number,
  id: string,
  sid: string,
  name: string,
  nameTradOrEmpty: string,
  namePy: string,
  type: string,
  beg: number,
  end: number,
  presLoc: string,
  cx: number,
  cy: number,
  geomIdx: number,
];

export interface CompactPolygonBundle {
  g: CompactPolygonGeom[];
  f: CompactPolygonFeatureTuple[];
}

/**
 * Compact 13-element point tuple:
 * [id, sid, name, nameTradOrEmpty, namePy, type, beg, end, tier, sortKey, lon, lat, presLoc]
 */
export type CompactPointTuple = [
  id: string,
  sid: string,
  name: string,
  nameTradOrEmpty: string,
  namePy: string,
  type: string,
  beg: number,
  end: number,
  tier: 1 | 2 | 3 | 4,
  sortKey: number,
  lon: number,
  lat: number,
  presLoc: string,
];

export interface Bootstrap1911Payload {
  report: CoverageReport;
  pgn: CompactPolygonBundle;
  pref: CompactPointTuple[];
}

export interface YearCountTables {
  minYear: number;
  maxYear: number;
  prefCounts: Int32Array;
  countyCounts: Int32Array;
}

export interface DecodedBootstrapData {
  report: CoverageReport;
  bootstrap: Bootstrap1911Payload;
  prefPolygons: GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon>;
  prefPoints: GeoJSON.FeatureCollection<GeoJSON.Point>;
  prefPlaces: HistoricalPlace[];
}

export interface DecodedFullMapData {
  allPrefPolygons: GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon>;
  allPrefPoints: GeoJSON.FeatureCollection<GeoJSON.Point>;
  countyPoints: GeoJSON.FeatureCollection<GeoJSON.Point>;
  allPlaces: HistoricalPlace[];
  yearCountTables: YearCountTables;
}

const COORD_SCALE = 1000;

/**
 * Yields back to the browser main thread between heavy JSON decode steps.
 */
export function yieldToMain(): Promise<void> {
  const sched = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (typeof sched?.yield === 'function') {
    return sched.yield();
  }
  return new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
}

function decodeRing(flat: number[]): GeoJSON.Position[] {
  const count = flat.length >>> 1;
  const ring = new Array<GeoJSON.Position>(count);
  let x = 0;
  let y = 0;
  for (let i = 0; i < count; i++) {
    const idx = i << 1;
    x += flat[idx];
    y += flat[idx + 1];
    ring[i] = [x / COORD_SCALE, y / COORD_SCALE];
  }
  return ring;
}

function decodeGeometry(geom: CompactPolygonGeom): GeoJSON.Polygon | GeoJSON.MultiPolygon {
  if (geom[0] === 0) {
    const rawRings = geom[1];
    const rings = new Array<GeoJSON.Position[]>(rawRings.length);
    for (let i = 0; i < rawRings.length; i++) {
      rings[i] = decodeRing(rawRings[i]);
    }
    return { type: 'Polygon', coordinates: rings };
  }
  const rawPolys = geom[1];
  const polys = new Array<GeoJSON.Position[][]>(rawPolys.length);
  for (let i = 0; i < rawPolys.length; i++) {
    const rawRings = rawPolys[i];
    const rings = new Array<GeoJSON.Position[]>(rawRings.length);
    for (let j = 0; j < rawRings.length; j++) {
      rings[j] = decodeRing(rawRings[j]);
    }
    polys[i] = rings;
  }
  return { type: 'MultiPolygon', coordinates: polys };
}

/**
 * Decodes a compact delta-encoded polygon bundle back into a standard GeoJSON FeatureCollection.
 */
export function decodePolygonBundle(
  bundle: CompactPolygonBundle
): GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon> {
  const decodedGeoms = new Array<GeoJSON.Polygon | GeoJSON.MultiPolygon>(bundle.g.length);
  const features = new Array<GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon>>(bundle.f.length);

  for (let i = 0; i < bundle.f.length; i++) {
    const [featId, id, sid, name, nameTradOrEmpty, namePy, type, beg, end, presLoc, cx, cy, geomIdx] =
      bundle.f[i];
    let geometry = decodedGeoms[geomIdx];
    if (!geometry) {
      geometry = decodeGeometry(bundle.g[geomIdx]);
      decodedGeoms[geomIdx] = geometry;
    }
    features[i] = {
      type: 'Feature',
      id: featId,
      properties: {
        id,
        sid,
        n: name,
        nt: nameTradOrEmpty || name,
        py: namePy,
        t: type,
        b: beg,
        e: end,
        p: presLoc,
        cx,
        cy,
      },
      geometry,
    };
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Decodes compact point tuples into a GeoJSON FeatureCollection for MapLibre sources.
 */
export function decodePointsToGeoJSON(
  tuples: CompactPointTuple[],
  idOffset = 1
): GeoJSON.FeatureCollection<GeoJSON.Point> {
  const features = new Array<GeoJSON.Feature<GeoJSON.Point>>(tuples.length);

  for (let i = 0; i < tuples.length; i++) {
    const [id, sid, name, nameTradOrEmpty, namePy, type, beg, end, tier, sortKey, lon, lat, presLoc] =
      tuples[i];
    features[i] = {
      type: 'Feature',
      id: idOffset + i,
      properties: {
        id,
        sid,
        n: name,
        nt: nameTradOrEmpty || name,
        py: namePy,
        t: type,
        b: beg,
        e: end,
        r: tier,
        s: sortKey,
        p: presLoc,
      },
      geometry: {
        type: 'Point',
        coordinates: [lon, lat],
      },
    };
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Decodes compact point tuples into HistoricalPlace records for search and detail views.
 */
export function decodePointsToPlaces(
  tuples: CompactPointTuple[],
  layer: PlaceLayer
): HistoricalPlace[] {
  const places = new Array<HistoricalPlace>(tuples.length);

  for (let i = 0; i < tuples.length; i++) {
    const [id, sid, name, nameTradOrEmpty, namePy, type, beg, end, tier, , lon, lat, presLoc] =
      tuples[i];
    places[i] = {
      id,
      sysId: sid,
      name,
      nameTrad: nameTradOrEmpty || name,
      namePy,
      type,
      layer,
      beg,
      end,
      tier,
      lon,
      lat,
      presLoc: presLoc || undefined,
    };
  }

  return places;
}

/**
 * Builds prefix-sum count tables indexed by `year - minYear` for O(1) timeline counter lookups.
 */
export function buildYearCountTables(places: HistoricalPlace[]): YearCountTables {
  const span = MAX_YEAR - MIN_YEAR + 1;
  const prefDiff = new Int32Array(span + 1);
  const countyDiff = new Int32Array(span + 1);

  for (let i = 0; i < places.length; i++) {
    const p = places[i];
    const startYear = Math.max(MIN_YEAR, p.beg);
    const endYear = Math.min(MAX_YEAR, p.end);
    if (startYear > endYear) continue;

    const startIdx = startYear - MIN_YEAR;
    const endIdx = endYear - MIN_YEAR;
    if (p.layer === 'prefecture') {
      prefDiff[startIdx] += 1;
      prefDiff[endIdx + 1] -= 1;
    } else if (p.layer === 'county') {
      countyDiff[startIdx] += 1;
      countyDiff[endIdx + 1] -= 1;
    }
  }

  const prefCounts = new Int32Array(span);
  const countyCounts = new Int32Array(span);
  let runningPref = 0;
  let runningCounty = 0;
  for (let i = 0; i < span; i++) {
    runningPref += prefDiff[i];
    runningCounty += countyDiff[i];
    prefCounts[i] = runningPref;
    countyCounts[i] = runningCounty;
  }

  return {
    minYear: MIN_YEAR,
    maxYear: MAX_YEAR,
    prefCounts,
    countyCounts,
  };
}

let cachedBootstrap: DecodedBootstrapData | null = null;
let inflightBootstrap: Promise<DecodedBootstrapData> | null = null;

let cachedFull: DecodedFullMapData | null = null;
let inflightFull: Promise<DecodedFullMapData> | null = null;

async function fetchJson<T>(relativePath: string): Promise<T> {
  const res = await fetch(`${import.meta.env.BASE_URL}${relativePath}`);
  if (!res.ok) {
    throw new Error(`Failed to load ${relativePath} (${res.status})`);
  }
  return res.json() as Promise<T>;
}

/**
 * Fetches and decodes the initial 1911 bootstrap payload (deduplicated singleton).
 */
export function loadBootstrap1911(): Promise<DecodedBootstrapData> {
  if (cachedBootstrap) return Promise.resolve(cachedBootstrap);
  if (inflightBootstrap) return inflightBootstrap;

  inflightBootstrap = fetchJson<Bootstrap1911Payload>('data/bootstrap_1911.json')
    .then(async (bootstrap) => {
      const prefPolygons = decodePolygonBundle(bootstrap.pgn);
      await yieldToMain();
      const prefPoints = decodePointsToGeoJSON(bootstrap.pref, 1);
      const prefPlaces = decodePointsToPlaces(bootstrap.pref, 'prefecture');
      const decoded: DecodedBootstrapData = {
        report: bootstrap.report,
        bootstrap,
        prefPolygons,
        prefPoints,
        prefPlaces,
      };
      cachedBootstrap = decoded;
      inflightBootstrap = null;
      return decoded;
    })
    .catch((err) => {
      inflightBootstrap = null;
      throw err;
    });

  return inflightBootstrap;
}

/**
 * Fetches and decodes remaining historical polygons, prefecture points, and county points
 * in the background, yielding to the main thread between heavy decode steps.
 */
export function loadRemainingHistory(
  bootstrap: Bootstrap1911Payload
): Promise<DecodedFullMapData> {
  if (cachedFull) return Promise.resolve(cachedFull);
  if (inflightFull) return inflightFull;

  inflightFull = Promise.all([
    fetchJson<CompactPolygonBundle>('data/history_polygons.json'),
    fetchJson<CompactPointTuple[]>('data/history_pref_points.json'),
    fetchJson<CompactPointTuple[]>('data/county_points.json'),
  ])
    .then(async ([historyPgnBundle, historyPrefTuples, countyTuples]) => {
      const basePolygons =
        cachedBootstrap && cachedBootstrap.bootstrap === bootstrap
          ? cachedBootstrap.prefPolygons
          : decodePolygonBundle(bootstrap.pgn);
      const basePrefPoints =
        cachedBootstrap && cachedBootstrap.bootstrap === bootstrap
          ? cachedBootstrap.prefPoints
          : decodePointsToGeoJSON(bootstrap.pref, 1);
      const basePrefPlaces =
        cachedBootstrap && cachedBootstrap.bootstrap === bootstrap
          ? cachedBootstrap.prefPlaces
          : decodePointsToPlaces(bootstrap.pref, 'prefecture');

      const historyPolygons = decodePolygonBundle(historyPgnBundle);
      await yieldToMain();

      const historyPrefPoints = decodePointsToGeoJSON(historyPrefTuples, 1 + bootstrap.pref.length);
      const historyPrefPlaces = decodePointsToPlaces(historyPrefTuples, 'prefecture');
      await yieldToMain();

      const countyPoints = decodePointsToGeoJSON(countyTuples, 1);
      const countyPlaces = decodePointsToPlaces(countyTuples, 'county');
      await yieldToMain();

      const allPlaces = basePrefPlaces.concat(historyPrefPlaces, countyPlaces);
      const yearCountTables = buildYearCountTables(allPlaces);

      const full: DecodedFullMapData = {
        allPrefPolygons: {
          type: 'FeatureCollection',
          features: basePolygons.features.concat(historyPolygons.features),
        },
        allPrefPoints: {
          type: 'FeatureCollection',
          features: basePrefPoints.features.concat(historyPrefPoints.features),
        },
        countyPoints,
        allPlaces,
        yearCountTables,
      };
      cachedFull = full;
      inflightFull = null;
      return full;
    })
    .catch((err) => {
      inflightFull = null;
      throw err;
    });

  return inflightFull;
}
