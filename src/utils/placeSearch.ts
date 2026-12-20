import type { HistoricalPlace, Language, PlaceLayer } from '../types';
import {
  type TownTuple,
  type TownYear,
  townTupleToPlace,
} from '../data/townsStore';
import { translatePlaceType } from '../i18n/placeTypes';

export interface SearchMatch {
  place: HistoricalPlace;
  score: number;
  isCurrent: boolean;
  matchedByModern: boolean;
}

/**
 * Returns a human-readable administrative type label with a layer-appropriate fallback.
 */
export function getPlaceTypeLabel(
  type: string | undefined,
  layer: PlaceLayer,
  lang: Language = 'zh'
): string {
  return translatePlaceType(type, layer, lang);
}

function normalizePinyin(str: string): string {
  return str.toLowerCase().replace(/['’\-\s]+/g, '');
}

const MODERN_EN_TO_ZH: ReadonlyArray<readonly [string, string]> = [
  ['inner mongolia', '内蒙古'],
  ['neimenggu', '内蒙古'],
  ['shaanxi', '陕西'],
  ['shanxi', '山西'],
  ['hebei', '河北'],
  ['henan', '河南'],
  ['shandong', '山东'],
  ['jiangsu', '江苏'],
  ['zhejiang', '浙江'],
  ['anhui', '安徽'],
  ['jiangxi', '江西'],
  ['fujian', '福建'],
  ['guangdong', '广东'],
  ['guangxi', '广西'],
  ['hunan', '湖南'],
  ['hubei', '湖北'],
  ['sichuan', '四川'],
  ['yunnan', '云南'],
  ['guizhou', '贵州'],
  ['gansu', '甘肃'],
  ['qinghai', '青海'],
  ['ningxia', '宁夏'],
  ['xinjiang', '新疆'],
  ['tibet', '西藏'],
  ['xizang', '西藏'],
  ['liaoning', '辽宁'],
  ['jilin', '吉林'],
  ['heilongjiang', '黑龙江'],
  ['hainan', '海南'],
  ['taiwan', '台湾'],
  ['beijing', '北京'],
  ['shanghai', '上海'],
  ['tianjin', '天津'],
  ['chongqing', '重庆'],
  ["xi'an", '西安'],
  ['xian', '西安'],
  ['hangzhou', '杭州'],
  ['nanjing', '南京'],
  ['chengdu', '成都'],
  ['luoyang', '洛阳'],
  ['kaifeng', '开封'],
  ['suzhou', '苏州'],
  ['guangzhou', '广州'],
  ['wuhan', '武汉'],
  ['changsha', '长沙'],
  ['taiyuan', '太原'],
  ['jinan', '济南'],
  ['fuzhou', '福州'],
  ['kunming', '昆明'],
  ['lhasa', '拉萨'],
  ['urumqi', '乌鲁木齐'],
  ['shenyang', '沈阳'],
  ['harbin', '哈尔滨'],
  ['zhengzhou', '郑州'],
  ['hefei', '合肥'],
  ['nanchang', '南昌'],
  ['guiyang', '贵阳'],
  ['lanzhou', '兰州'],
  ['nanning', '南宁'],
  ['xining', '西宁'],
  ['yinchuan', '银川'],
  ['hohhot', '呼和浩特'],
  ['changchun', '长春'],
  ['shijiazhuang', '石家庄'],
  ['ningbo', '宁波'],
  ['yangzhou', '扬州'],
  ['xuzhou', '徐州'],
  ['datong', '大同'],
  ['dunhuang', '敦煌'],
  ['kashgar', '喀什'],
];

function getModernZhAliases(qNorm: string): string[] {
  if (qNorm.length < 3 || !/^[a-z]+$/.test(qNorm)) return [];
  const zhTokens: string[] = [];
  for (const [enKey, zh] of MODERN_EN_TO_ZH) {
    const keyNorm = normalizePinyin(enKey);
    if (keyNorm === qNorm || (qNorm.length >= 4 && keyNorm.startsWith(qNorm))) {
      if (!zhTokens.includes(zh)) zhTokens.push(zh);
    }
  }
  return zhTokens;
}

interface PreparedPlace {
  place: HistoricalPlace;
  nameLower: string;
  tradLower: string;
  pyLower: string;
  pyNorm: string;
  presLower: string;
  modernShortLower: string;
}

const preparedPlacesCache = new WeakMap<HistoricalPlace[], PreparedPlace[]>();

function getPreparedPlaces(places: HistoricalPlace[]): PreparedPlace[] {
  const cached = preparedPlacesCache.get(places);
  if (cached) return cached;

  const prepared = new Array<PreparedPlace>(places.length);
  for (let i = 0; i < places.length; i++) {
    const p = places[i];
    prepared[i] = {
      place: p,
      nameLower: p.name.toLowerCase(),
      tradLower: p.nameTrad.toLowerCase(),
      pyLower: p.namePy.toLowerCase(),
      pyNorm: normalizePinyin(p.namePy),
      presLower: (p.presLoc ?? '').toLowerCase(),
      modernShortLower: (p.modernShort ?? '').toLowerCase(),
    };
  }
  preparedPlacesCache.set(places, prepared);
  return prepared;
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
  const qNorm = normalizePinyin(q);
  const modernZhAliases = getModernZhAliases(qNorm);

  const matches: SearchMatch[] = [];
  const preparedPlaces = getPreparedPlaces(places);

  for (let i = 0; i < preparedPlaces.length; i++) {
    const entry = preparedPlaces[i];
    const p = entry.place;
    const { nameLower, tradLower, pyLower, pyNorm, presLower, modernShortLower } = entry;

    let score = 0;
    let matchedByModern = false;

    if (nameLower === q || tradLower === q || pyLower === q || (qNorm && pyNorm === qNorm)) {
      score = 100;
    } else if (
      nameLower.startsWith(q) ||
      tradLower.startsWith(q) ||
      pyLower.startsWith(q) ||
      (qNorm && pyNorm.startsWith(qNorm))
    ) {
      score = 70;
    } else if (
      nameLower.includes(q) ||
      tradLower.includes(q) ||
      pyLower.includes(q) ||
      (qNorm.length >= 2 && pyNorm.includes(qNorm))
    ) {
      score = 40;
    } else if (modernShortLower && (modernShortLower === q || modernShortLower.startsWith(q))) {
      score = 52;
      matchedByModern = true;
    } else if (presLower && presLower.includes(q)) {
      score = 28;
      matchedByModern = true;
    } else if (
      modernZhAliases.length > 0 &&
      p.presLoc &&
      modernZhAliases.some((zh) => p.presLoc!.includes(zh))
    ) {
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
  const isAscii = /^[a-z0-9\s'’-]+$/i.test(q);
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
        const pyNorm = normalizePinyin(t[3]);
        if (pyLower === q || (qNorm && pyNorm === qNorm)) score = 95;
        else if (pyLower.startsWith(q) || (qNorm && pyNorm.startsWith(qNorm))) score = 65;
        else if (pyLower.includes(q) || (qNorm.length >= 2 && pyNorm.includes(qNorm))) score = 35;
      }

      if (score === 0 && q.length >= 2 && t[7] && t[7].includes(q)) {
        score = 22;
        matchedByModern = true;
      } else if (
        score === 0 &&
        modernZhAliases.length > 0 &&
        t[7] &&
        modernZhAliases.some((zh) => t[7].includes(zh))
      ) {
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
