import type { DynastyPeriod } from '../types';

export const MIN_YEAR = -221;
export const MAX_YEAR = 1911;
export const DEFAULT_YEAR = 1911; // 清末宣统三年

export const DYNASTIES: DynastyPeriod[] = [
  { id: 'qin', name: '秦朝', shortName: '秦', startYear: -221, endYear: -207, defaultYear: -210 },
  { id: 'w-han', name: '西汉', shortName: '西汉', startYear: -206, endYear: 24, defaultYear: -100 },
  { id: 'e-han', name: '东汉', shortName: '东汉', startYear: 25, endYear: 220, defaultYear: 140 },
  { id: 'three-kingdoms', name: '三国', shortName: '三国', startYear: 221, endYear: 280, defaultYear: 240 },
  { id: 'w-jin', name: '西晋', shortName: '西晋', startYear: 281, endYear: 316, defaultYear: 285 },
  { id: 'e-jin', name: '东晋十六国', shortName: '东晋', startYear: 317, endYear: 420, defaultYear: 380 },
  { id: 'n-s', name: '南北朝', shortName: '南北朝', startYear: 421, endYear: 580, defaultYear: 500 },
  { id: 'sui', name: '隋朝', shortName: '隋', startYear: 581, endYear: 617, defaultYear: 609 },
  { id: 'tang', name: '唐朝', shortName: '唐', startYear: 618, endYear: 907, defaultYear: 742 },
  { id: 'five-dyn', name: '五代十国', shortName: '五代', startYear: 908, endYear: 959, defaultYear: 940 },
  { id: 'n-song', name: '北宋·辽·西夏', shortName: '北宋', startYear: 960, endYear: 1126, defaultYear: 1080 },
  { id: 's-song', name: '南宋·金', shortName: '南宋', startYear: 1127, endYear: 1270, defaultYear: 1200 },
  { id: 'yuan', name: '元朝', shortName: '元', startYear: 1271, endYear: 1367, defaultYear: 1330 },
  { id: 'ming', name: '明朝', shortName: '明', startYear: 1368, endYear: 1643, defaultYear: 1580 },
  { id: 'qing', name: '清朝', shortName: '清·1820', startYear: 1644, endYear: 1910, defaultYear: 1820 },
  { id: 'qing-1911', name: '清末 (1911)', shortName: '清末·1911', startYear: 1911, endYear: 1911, defaultYear: 1911 },
];

export function formatYear(year: number): string {
  if (year < 0) return `公元前 ${Math.abs(year)} 年`;
  if (year === 0) return `公元前 1 年`;
  return `公元 ${year} 年`;
}

export function formatYearCompact(year: number): string {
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
 * Parses a user-entered year string (e.g., "前221", "BC 221", "-221", "742"),
 * skipping year 0 and clamping to [MIN_YEAR, MAX_YEAR].
 */
export function parseYearInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let parsed: number;
  if (trimmed.startsWith('前') || trimmed.toLowerCase().startsWith('bc')) {
    const digits = trimmed.replace(/[^\d]/g, '');
    if (!digits) return null;
    parsed = -parseInt(digits, 10);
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
