import type { DynastyPeriod, Language } from '../types';

export const MIN_YEAR = -221;
export const MAX_YEAR = 1911;
export const DEFAULT_YEAR = 1911; // 清末宣统三年

export const DYNASTIES: DynastyPeriod[] = [
  { id: 'qin', name: '秦朝', nameEn: 'Qin Dynasty', shortName: '秦', shortNameEn: 'Qin', startYear: -221, endYear: -207, defaultYear: -210 },
  { id: 'w-han', name: '西汉', nameEn: 'Western Han', shortName: '西汉', shortNameEn: 'W. Han', startYear: -206, endYear: 24, defaultYear: -100 },
  { id: 'e-han', name: '东汉', nameEn: 'Eastern Han', shortName: '东汉', shortNameEn: 'E. Han', startYear: 25, endYear: 220, defaultYear: 140 },
  { id: 'three-kingdoms', name: '三国', nameEn: 'Three Kingdoms', shortName: '三国', shortNameEn: '3 Kingdoms', startYear: 221, endYear: 280, defaultYear: 240 },
  { id: 'w-jin', name: '西晋', nameEn: 'Western Jin', shortName: '西晋', shortNameEn: 'W. Jin', startYear: 281, endYear: 316, defaultYear: 285 },
  { id: 'e-jin', name: '东晋十六国', nameEn: 'Eastern Jin & Sixteen Kingdoms', shortName: '东晋', shortNameEn: 'E. Jin', startYear: 317, endYear: 420, defaultYear: 380 },
  { id: 'n-s', name: '南北朝', nameEn: 'Northern & Southern Dynasties', shortName: '南北朝', shortNameEn: 'N. & S.', startYear: 421, endYear: 580, defaultYear: 500 },
  { id: 'sui', name: '隋朝', nameEn: 'Sui Dynasty', shortName: '隋', shortNameEn: 'Sui', startYear: 581, endYear: 617, defaultYear: 609 },
  { id: 'tang', name: '唐朝', nameEn: 'Tang Dynasty', shortName: '唐', shortNameEn: 'Tang', startYear: 618, endYear: 907, defaultYear: 742 },
  { id: 'five-dyn', name: '五代十国', nameEn: 'Five Dynasties & Ten Kingdoms', shortName: '五代', shortNameEn: '5 Dynasties', startYear: 908, endYear: 959, defaultYear: 940 },
  { id: 'n-song', name: '北宋·辽·西夏', nameEn: 'Northern Song · Liao · W. Xia', shortName: '北宋', shortNameEn: 'N. Song', startYear: 960, endYear: 1126, defaultYear: 1080 },
  { id: 's-song', name: '南宋·金', nameEn: 'Southern Song · Jin', shortName: '南宋', shortNameEn: 'S. Song', startYear: 1127, endYear: 1270, defaultYear: 1200 },
  { id: 'yuan', name: '元朝', nameEn: 'Yuan Dynasty', shortName: '元', shortNameEn: 'Yuan', startYear: 1271, endYear: 1367, defaultYear: 1330 },
  { id: 'ming', name: '明朝', nameEn: 'Ming Dynasty', shortName: '明', shortNameEn: 'Ming', startYear: 1368, endYear: 1643, defaultYear: 1580 },
  { id: 'qing', name: '清朝', nameEn: 'Qing Dynasty', shortName: '清·1820', shortNameEn: 'Qing · 1820', startYear: 1644, endYear: 1910, defaultYear: 1820 },
  { id: 'qing-1911', name: '清末 (1911)', nameEn: 'Late Qing (1911)', shortName: '清末·1911', shortNameEn: 'Qing · 1911', startYear: 1911, endYear: 1911, defaultYear: 1911 },
];

export function formatYear(year: number, lang: Language = 'zh'): string {
  if (lang === 'en') {
    if (year < 0) return `${Math.abs(year)} BCE`;
    if (year === 0) return `1 BCE`;
    return `${year} CE`;
  }
  if (year < 0) return `公元前 ${Math.abs(year)} 年`;
  if (year === 0) return `公元前 1 年`;
  return `公元 ${year} 年`;
}

export function formatYearCompact(year: number, lang: Language = 'zh'): string {
  if (lang === 'en') {
    if (year < 0) return `${Math.abs(year)} BCE`;
    return `${year}`;
  }
  if (year < 0) return `前${Math.abs(year)}`;
  return `${year}`;
}

export function getDynastyForYear(year: number): DynastyPeriod {
  return (
    DYNASTIES.find((d) => year >= d.startYear && year <= d.endYear) ??
    DYNASTIES[DYNASTIES.length - 1]
  );
}

/**
 * Parses a user-entered year string (e.g., "前221", "BC 221", "210 BCE", "-221", "742", "742 CE"),
 * skipping year 0 and clamping to [MIN_YEAR, MAX_YEAR].
 */
export function parseYearInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  let parsed: number;
  if (
    trimmed.startsWith('前') ||
    lower.startsWith('bc') ||
    lower.endsWith('bce') ||
    lower.endsWith('bc')
  ) {
    const digits = trimmed.replace(/[^\d]/g, '');
    if (!digits) return null;
    parsed = -parseInt(digits, 10);
  } else if (lower.endsWith('ce') || lower.endsWith('ad') || lower.startsWith('ad')) {
    const digits = trimmed.replace(/[^\d]/g, '');
    if (!digits) return null;
    parsed = parseInt(digits, 10);
  } else {
    parsed = parseInt(trimmed, 10);
  }

  if (Number.isNaN(parsed)) return null;
  if (parsed === 0) parsed = 1;
  return Math.max(MIN_YEAR, Math.min(MAX_YEAR, parsed));
}

/**
 * Returns a representative midpoint year within [beg, end], skipping year 0.
 */
export function getRepresentativeYear(beg: number, end: number): number {
  const mid = Math.round((beg + end) / 2);
  return mid === 0 ? 1 : mid;
}
