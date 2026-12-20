import type { HistoricalPlace, Language } from '../types';

type PresLocTranslatorModule = typeof import('./presLocTranslator');

let loadedModule: PresLocTranslatorModule | null = null;
let loadPromise: Promise<PresLocTranslatorModule> | null = null;

/**
 * Lazily loads the presLoc English + Pinyin converter chunk when English mode is activated.
 */
export function ensurePresLocTranslator(): Promise<PresLocTranslatorModule> {
  if (loadedModule) return Promise.resolve(loadedModule);
  if (!loadPromise) {
    loadPromise = import('./presLocTranslator').then((mod) => {
      loadedModule = mod;
      return mod;
    });
  }
  return loadPromise;
}

export function isPresLocTranslatorReady(): boolean {
  return loadedModule !== null;
}

/**
 * Official CHGIS Pinyin for the 15 frontier/pasture/league parent units defined in the compact
 * polygon bundles (`bootstrap_1911.json` / `history_polygons.json`) that do not appear in the
 * prefecture/county point datasets (`history_pref_points.json` / `county_points.json`).
 */
export const FRONTIER_PARENT_PY: Record<string, string> = {
  乌兰察布盟: 'Wulanchabu Meng',
  伊克昭盟: 'Yikezhao Meng',
  养息牧场: 'Yangxi Muchang',
  口北三厅: 'Koubei Santing',
  哲里木盟: 'Zhelimu Meng',
  唐努乌梁海: 'Tannu Uriankhai',
  土谢图汗部: 'Tuxietuhan Bu',
  大凌河牧场: 'Dalinghe Muchang',
  归绥六厅: 'Guisui Liuting',
  扎萨克图汗部: 'Zhasaketuhan Bu',
  昭乌达盟: 'Zhaowuda Meng',
  车臣汗部: 'Chechenhan Bu',
  达里冈爱牧场: "Daligang'ai Muchang",
  锡林郭勒盟: 'Xilinguole Meng',
  青海: 'Qinghai',
};

/**
 * English/Pinyin overrides for the rare polygon record(s) lacking NAME_PY in CHGIS.
 */
export const SPECIAL_PLACE_NAME_EN: Record<string, string> = {
  中俄尼布楚条约待议地区: 'Treaty of Nerchinsk Undemarcated Area',
};

const CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;
const CJK_CHAR_GLOBAL_RE = /[\u3400-\u9fff\uf900-\ufaff]/g;

/**
 * Fallback Pinyin map for the ~25 rare Hanzi characters left untransliterated
 * inside CHGIS's own NAME_PY field (3 counties + 27 1911 towns).
 */
const RARE_NAME_PY_CHAR: Record<string, string> = {
  郪: 'Qi',
  鞞: 'bing',
  廮: 'Ying',
  掇: 'duo',
  窪: 'Wa',
  塆: 'wan',
  泔: 'gan',
  荍: 'Qiao',
  铃: 'ling',
  垱: 'dang',
  壋: 'dang',
  坽: 'ling',
  硿: 'kong',
  妪: 'yu',
  橦: 'tong',
  坵: 'qiu',
  堎: 'leng',
  濛: 'Meng',
  瀼: 'Rang',
  叔: 'shu',
  墕: 'yan',
  椑: 'Bei',
  漥: 'wa',
  煖: 'Nuan',
  蔈: 'Biao',
};

export function sanitizeChgisPinyin(py: string): string {
  if (!py) return '';
  let out = py.replace(/（/g, ' (').replace(/）/g, ') ').replace(/\s+/g, ' ').trim();
  if (CJK_RE.test(out)) {
    out = out.replace(CJK_CHAR_GLOBAL_RE, (ch) => RARE_NAME_PY_CHAR[ch] ?? '');
    if (CJK_RE.test(out) && loadedModule) {
      out = loadedModule.transliterateHanzi(out);
    }
    out = out.replace(/\s+/g, ' ').trim();
  }
  return out;
}

function transliterateIfReady(text: string): string {
  if (!text) return '';
  if (!CJK_RE.test(text)) return text;
  if (loadedModule) return loadedModule.transliterateHanzi(text);
  return '';
}

export function getPlaceDisplayName(
  place: Pick<HistoricalPlace, 'name' | 'namePy'>,
  lang: Language
): string {
  if (lang === 'zh') return place.name;
  const py = sanitizeChgisPinyin(place.namePy?.trim() ?? '');
  if (py && !CJK_RE.test(py)) return py;
  return SPECIAL_PLACE_NAME_EN[place.name] ?? (transliterateIfReady(place.name) || 'Unnamed Place');
}

export function getParentDisplayName(
  parentName: string | undefined,
  placeNameToPy: Map<string, string>,
  lang: Language
): string | undefined {
  if (!parentName) return undefined;
  if (lang === 'zh') return parentName;
  return (
    placeNameToPy.get(parentName) ||
    FRONTIER_PARENT_PY[parentName] ||
    (transliterateIfReady(parentName) || undefined)
  );
}

export function formatPresLoc(presLoc: string | undefined, lang: Language): string | undefined {
  if (!presLoc) return undefined;
  if (lang === 'zh') return presLoc;
  if (!CJK_RE.test(presLoc)) return presLoc;
  if (loadedModule) {
    return loadedModule.translatePresLoc(presLoc);
  }
  // Never leak raw Chinese strings in English mode while the lazy chunk loads
  return '…';
}
