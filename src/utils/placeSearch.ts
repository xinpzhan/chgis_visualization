import type { HistoricalPlace, PlaceLayer } from '../types';
import {
  type TownTuple,
  type TownYear,
  townTupleToPlace,
} from '../data/townsStore';

export interface SearchMatch {
  place: HistoricalPlace;
  score: number;
  isCurrent: boolean;
  matchedByModern: boolean;
}

const DEFAULT_LAYER_TYPE_LABEL: Record<PlaceLayer, string> = {
  prefecture: '州府',
  county: '县',
  town: '村镇',
};

/**
 * Returns a human-readable administrative type label with a layer-appropriate fallback.
 */
export function getPlaceTypeLabel(type: string | undefined, layer: PlaceLayer): string {
  return type || DEFAULT_LAYER_TYPE_LABEL[layer];
}

/**
 * Searches prefecture/county records and loaded 1820/1911 town tuples,
 * prioritizing exact matches, active historical year, and administrative tier.
 */
export function searchPlaces(
  places: HistoricalPlace[],
  townsByYear: Partial<Record<TownYear, TownTuple[]>>,
  query: string,
  currentYear: number,
  limit = 12
): SearchMatch[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const matches: SearchMatch[] = [];

  for (let i = 0; i < places.length; i++) {
    const p = places[i];
    const nameLower = p.name.toLowerCase();
    const tradLower = p.nameTrad.toLowerCase();
    const pyLower = p.namePy.toLowerCase();
    const presLower = (p.presLoc ?? '').toLowerCase();
    const modernShortLower = (p.modernShort ?? '').toLowerCase();

    let score = 0;
    let matchedByModern = false;

    if (nameLower === q || tradLower === q || pyLower === q) {
      score = 100;
    } else if (nameLower.startsWith(q) || tradLower.startsWith(q) || pyLower.startsWith(q)) {
      score = 70;
    } else if (nameLower.includes(q) || tradLower.includes(q) || pyLower.includes(q)) {
      score = 40;
    } else if (modernShortLower && (modernShortLower === q || modernShortLower.startsWith(q))) {
      score = 52;
      matchedByModern = true;
    } else if (presLower && presLower.includes(q)) {
      score = 28;
      matchedByModern = true;
    } else {
      continue;
    }

    const isCurrent = p.beg <= currentYear && p.end >= currentYear;
    if (isCurrent) score += 35;
    if (p.tier === 1) score += 15;
    else if (p.tier === 2) score += 8;

    matches.push({ place: p, score, isCurrent, matchedByModern });
  }

  // Scan loaded 1820/1911 village tuples without allocating HistoricalPlace objects until top-N selection
  const isAscii = /^[a-z0-9\s'-]+$/i.test(q);
  const townCandidates: Array<{
    townYr: TownYear;
    idx: number;
    tuple: TownTuple;
    score: number;
    isCurrent: boolean;
    matchedByModern: boolean;
  }> = [];

  const townYears: TownYear[] = [1911, 1820];
  for (const townYr of townYears) {
    const tuples = townsByYear[townYr];
    if (!tuples) continue;
    const isCurrent = townYr === currentYear;

    for (let i = 0; i < tuples.length; i++) {
      const t = tuples[i];
      const name = t[1];
      const trad = t[2];

      let score = 0;
      let matchedByModern = false;

      if (name === q || (trad && trad === q)) {
        score = 95;
      } else if (name.startsWith(q) || (trad && trad.startsWith(q))) {
        score = 65;
      } else if (name.includes(q) || (trad && trad.includes(q))) {
        score = 35;
      } else if (isAscii && t[3]) {
        const pyLower = t[3].toLowerCase();
        if (pyLower === q) score = 95;
        else if (pyLower.startsWith(q)) score = 65;
        else if (pyLower.includes(q)) score = 35;
      }

      if (score === 0 && q.length >= 2 && t[7] && t[7].includes(q)) {
        score = 22;
        matchedByModern = true;
      }

      if (score === 0) continue;
      if (isCurrent) score += 35;

      townCandidates.push({ townYr, idx: i, tuple: t, score, isCurrent, matchedByModern });
    }
  }

  if (townCandidates.length > 0) {
    townCandidates.sort((a, b) => b.score - a.score || a.townYr - b.townYr);
    const topTowns = townCandidates.slice(0, limit);
    for (const item of topTowns) {
      matches.push({
        place: townTupleToPlace(item.tuple, item.townYr, item.idx),
        score: item.score,
        isCurrent: item.isCurrent,
        matchedByModern: item.matchedByModern,
      });
    }
  }

  matches.sort((a, b) => b.score - a.score || a.place.beg - b.place.beg);
  return matches.slice(0, limit);
}

/**
 * Finds historical places located near the same coordinates across time.
 */
export function findNearbyHistoricalPlaces(
  place: HistoricalPlace,
  allPlaces: HistoricalPlace[],
  toleranceDeg = 0.06,
  limit = 12
): HistoricalPlace[] {
  return allPlaces
    .filter(
      (p) =>
        p.id !== place.id &&
        Math.abs(p.lat - place.lat) <= toleranceDeg &&
        Math.abs(p.lon - place.lon) <= toleranceDeg
    )
    .sort((a, b) => a.beg - b.beg)
    .slice(0, limit);
}
