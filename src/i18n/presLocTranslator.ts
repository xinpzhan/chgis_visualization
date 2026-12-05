import { pinyin } from 'pinyin-pro';

const CJK_SEQ_RE = /[\u3400-\u9fff\uf900-\ufaff]+/g;
const CACHE = new Map<string, string>();

/**
 * Leading Chinese provinces, municipalities, autonomous regions, SARs, and neighboring countries,
 * ordered longest-first so full names match before short prefixes.
 */
const LEADING_REGION_PREFIXES: ReadonlyArray<readonly [string, string]> = [
  ['新疆维吾尔自治区', 'Xinjiang'],
  ['广西壮族自治区', 'Guangxi'],
  ['宁夏回族自治区', 'Ningxia'],
  ['内蒙古自治区', 'Inner Mongolia'],
  ['西藏自治区', 'Tibet'],
  ['香港特别行政区', 'Hong Kong'],
  ['澳门特别行政区', 'Macau'],
  ['黑龙江省', 'Heilongjiang'],
  ['黑龙江', 'Heilongjiang'],
  ['内蒙古', 'Inner Mongolia'],
  ['北京市', 'Beijing'],
  ['上海市', 'Shanghai'],
  ['天津市', 'Tianjin'],
  ['重庆市', 'Chongqing'],
  ['河北省', 'Hebei'],
  ['山西省', 'Shanxi'],
  ['辽宁省', 'Liaoning'],
  ['吉林省', 'Jilin'],
  ['江苏省', 'Jiangsu'],
  ['浙江省', 'Zhejiang'],
  ['安徽省', 'Anhui'],
  ['福建省', 'Fujian'],
  ['江西省', 'Jiangxi'],
  ['山东省', 'Shandong'],
  ['河南省', 'Henan'],
  ['湖北省', 'Hubei'],
  ['湖南省', 'Hunan'],
  ['广东省', 'Guangdong'],
  ['海南省', 'Hainan'],
  ['四川省', 'Sichuan'],
  ['贵州省', 'Guizhou'],
  ['云南省', 'Yunnan'],
  ['陕西省', 'Shaanxi'],
  ['甘肃省', 'Gansu'],
  ['青海省', 'Qinghai'],
  ['台湾省', 'Taiwan'],
  ['哈萨克斯坦', 'Kazakhstan'],
  ['吉尔吉斯斯坦', 'Kyrgyzstan'],
  ['塔吉克斯坦', 'Tajikistan'],
  ['巴基斯坦', 'Pakistan'],
  ['阿富汗', 'Afghanistan'],
  ['蒙古国', 'Mongolia'],
  ['俄罗斯', 'Russia'],
  ['尼泊尔', 'Nepal'],
  ['河北', 'Hebei'],
  ['山西', 'Shanxi'],
  ['辽宁', 'Liaoning'],
  ['吉林', 'Jilin'],
  ['江苏', 'Jiangsu'],
  ['浙江', 'Zhejiang'],
  ['安徽', 'Anhui'],
  ['福建', 'Fujian'],
  ['江西', 'Jiangxi'],
  ['山东', 'Shandong'],
  ['河南', 'Henan'],
  ['湖北', 'Hubei'],
  ['湖南', 'Hunan'],
  ['广东', 'Guangdong'],
  ['海南', 'Hainan'],
  ['四川', 'Sichuan'],
  ['贵州', 'Guizhou'],
  ['云南', 'Yunnan'],
  ['陕西', 'Shaanxi'],
  ['甘肃', 'Gansu'],
  ['青海', 'Qinghai'],
  ['台湾', 'Taiwan'],
  ['北京', 'Beijing'],
  ['上海', 'Shanghai'],
  ['天津', 'Tianjin'],
  ['重庆', 'Chongqing'],
  ['广西', 'Guangxi'],
  ['宁夏', 'Ningxia'],
  ['新疆', 'Xinjiang'],
  ['西藏', 'Tibet'],
  ['香港', 'Hong Kong'],
  ['澳门', 'Macau'],
  ['蒙古', 'Mongolia'],
  ['朝鲜', 'North Korea'],
  ['韩国', 'South Korea'],
  ['越南', 'Vietnam'],
  ['缅甸', 'Myanmar'],
  ['印度', 'India'],
  ['老挝', 'Laos'],
  ['不丹', 'Bhutan'],
];

/**
 * Curated polyphone overrides for Chinese place names so Pinyin matches standard geographic usage.
 */
const POLYPHONE_OVERRIDES: ReadonlyArray<readonly [string, string[]]> = [
  ['黑龙江', ['hei', 'long', 'jiang']],
  ['内蒙古', ['nei', 'meng', 'gu']],
  ['陕西', ['shaan', 'xi']],
  ['重庆', ['chong', 'qing']],
  ['西安', ['xi', 'an']],
  ['长安', ['chang', 'an']],
  ['六安', ['lu', 'an']],
  ['六合', ['lu', 'he']],
  ['番禺', ['pan', 'yu']],
  ['蚌埠', ['beng', 'bu']],
  ['洪洞', ['hong', 'tong']],
  ['单县', ['shan', 'xian']],
  ['蔚县', ['yu', 'xian']],
  ['蔚州', ['yu', 'zhou']],
  ['东莞', ['dong', 'guan']],
  ['乐亭', ['lao', 'ting']],
  ['犍为', ['qian', 'wei']],
  ['涪陵', ['fu', 'ling']],
  ['朝阳', ['chao', 'yang']],
  ['沈阳', ['shen', 'yang']],
  ['阿城', ['a', 'cheng']],
  ['句容', ['ju', 'rong']],
  ['荥阳', ['xing', 'yang']],
  ['荥经', ['ying', 'jing']],
  ['泌阳', ['bi', 'yang']],
  ['铅山', ['yan', 'shan']],
  ['筠连', ['jun', 'lian']],
  ['会稽', ['kuai', 'ji']],
  ['盱眙', ['xu', 'yi']],
  ['天台', ['tian', 'tai']],
  ['台州', ['tai', 'zhou']],
  ['藁城', ['gao', 'cheng']],
  ['柘城', ['zhe', 'cheng']],
  ['鄄城', ['juan', 'cheng']],
  ['郓城', ['yun', 'cheng']],
  ['曲阜', ['qu', 'fu']],
  ['渑池', ['mian', 'chi']],
  ['大埔', ['da', 'bu']],
  ['阆中', ['lang', 'zhong']],
  ['邛崃', ['qiong', 'lai']],
  ['都匀', ['du', 'yun']],
  ['丽水', ['li', 'shui']],
  ['嵊州', ['sheng', 'zhou']],
  ['繁峙', ['fan', 'shi']],
  ['任丘', ['ren', 'qiu']],
  ['大城', ['da', 'cheng']],
  ['柏乡', ['bai', 'xiang']],
  ['乐清', ['yue', 'qing']],
  ['乐陵', ['le', 'ling']],
  ['乐山', ['le', 'shan']],
  ['乐昌', ['le', 'chang']],
  ['乐平', ['le', 'ping']],
  ['乐安', ['le', 'an']],
  ['长乐', ['chang', 'le']],
  ['长汀', ['chang', 'ting']],
  ['长治', ['chang', 'zhi']],
  ['长沙', ['chang', 'sha']],
  ['长春', ['chang', 'chun']],
  ['长寿', ['chang', 'shou']],
  ['长宁', ['chang', 'ning']],
  ['长兴', ['chang', 'xing']],
  ['长葛', ['chang', 'ge']],
  ['长垣', ['chang', 'yuan']],
  ['长子', ['zhang', 'zi']],
  ['长武', ['chang', 'wu']],
  ['长清', ['chang', 'qing']],
  ['浚县', ['xun', 'xian']],
  ['歙县', ['she', 'xian']],
  ['歙', ['she']],
  ['睢', ['sui']],
  ['儋', ['dan']],
  ['亳', ['bo']],
  ['单', ['shan']],
  ['蔚', ['yu']],
  ['长', ['chang']],
  ['乐', ['le']],
];

const PHRASE_REPLACEMENTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(\d+(?:\.\d+)?)\s*(?:公里|千米)/g, ' $1 km '],
  [/(\d+(?:\.\d+)?)\s*里/g, ' $1 li '],
  [/东北侧/g, ' (NE side) '],
  [/西北侧/g, ' (NW side) '],
  [/东南侧/g, ' (SE side) '],
  [/西南侧/g, ' (SW side) '],
  [/东北方/g, ' (NE) '],
  [/西北方/g, ' (NW) '],
  [/东南方/g, ' (SE) '],
  [/西南方/g, ' (SW) '],
  [/东北/g, ' (NE) '],
  [/西北/g, ' (NW) '],
  [/东南/g, ' (SE) '],
  [/西南/g, ' (SW) '],
  [/东北部/g, ' (NE) '],
  [/西北部/g, ' (NW) '],
  [/东南部/g, ' (SE) '],
  [/西南部/g, ' (SW) '],
  [/北侧/g, ' (north side) '],
  [/南侧/g, ' (south side) '],
  [/东侧/g, ' (east side) '],
  [/西侧/g, ' (west side) '],
  [/以北/g, ' (north) '],
  [/以南/g, ' (south) '],
  [/以东/g, ' (east) '],
  [/以西/g, ' (west) '],
  [/北部/g, ' (north) '],
  [/南部/g, ' (south) '],
  [/东部/g, ' (east) '],
  [/西部/g, ' (west) '],
  [/中部/g, ' (central) '],
  [/市区/g, ' Urban Area '],
  [/县城/g, ' County Seat '],
  [/城区/g, ' Urban Core '],
  [/旧城/g, ' Old Town '],
  [/古城/g, ' Ancient City '],
  [/县治/g, ' (seat) '],
  [/市治/g, ' (seat) '],
  [/驻地/g, ' (seat) '],
  [/治所/g, ' (seat) '],
  [/附近/g, ' (vicinity) '],
  [/一带/g, ' (area) '],
  [/境内/g, ' (area) '],
  [/水库库区/g, ' Reservoir Area '],
  [/库区/g, ' Reservoir Area '],
  [/水库/g, ' Reservoir '],
];

const ADMIN_SUFFIXES: ReadonlyArray<readonly [string, string]> = [
  ['自治州', 'Autonomous Prefecture'],
  ['自治县', 'Autonomous County'],
  ['自治旗', 'Autonomous Banner'],
  ['地区', 'Prefecture'],
  ['街道', 'Subdistrict'],
  ['农场', 'Farm'],
  ['牧场', 'Pasture'],
  ['市', 'City'],
  ['县', 'County'],
  ['区', 'District'],
  ['盟', 'League'],
  ['旗', 'Banner'],
  ['镇', 'Town'],
  ['乡', 'Township'],
  ['村', 'Village'],
];

const SINGLE_DIR_EN: Record<string, string> = {
  东: 'E',
  南: 'S',
  西: 'W',
  北: 'N',
};

function joinSyllables(syllables: string[]): string {
  if (syllables.length === 0) return '';
  let out = '';
  for (let i = 0; i < syllables.length; i++) {
    const syl = syllables[i].toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!syl) continue;
    if (i > 0 && /^[aoe]/.test(syl)) {
      out += "'";
    }
    out += syl;
  }
  return out ? out.charAt(0).toUpperCase() + out.slice(1) : '';
}

function hanziToSyllables(text: string): string[] {
  const result: string[] = [];
  let i = 0;
  while (i < text.length) {
    let matched = false;
    for (const [pattern, syls] of POLYPHONE_OVERRIDES) {
      if (text.startsWith(pattern, i)) {
        result.push(...syls);
        i += pattern.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      // Collect run until next override match to batch pinyin-pro call
      let end = i + 1;
      while (end < text.length) {
        let hitOverride = false;
        for (const [pattern] of POLYPHONE_OVERRIDES) {
          if (text.startsWith(pattern, end)) {
            hitOverride = true;
            break;
          }
        }
        if (hitOverride) break;
        end++;
      }
      const chunk = text.slice(i, end);
      const syls = pinyin(chunk, { toneType: 'none', type: 'array', nonZh: 'consecutive' });
      for (const s of syls) {
        if (s.trim()) result.push(s.trim());
      }
      i = end;
    }
  }
  return result;
}

/**
 * Converts an arbitrary Chinese string into Title-Case Pinyin with apostrophes where needed.
 */
export function transliterateHanzi(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed.replace(CJK_SEQ_RE, (seq) => joinSyllables(hanziToSyllables(seq)));
}

function normalizePunctuation(raw: string): string {
  return raw
    .replace(/[（【〔]/g, ' (')
    .replace(/[）】〕]/g, ') ')
    .replace(/[、，]/g, ', ')
    .replace(/。/g, '. ')
    .replace(/；/g, '; ')
    .replace(/：/g, ': ')
    .replace(/[“”「」『』]/g, '"')
    .replace(/[《》]/g, '')
    .replace(/\u3000/g, ' ')
    .replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0));
}

function convertSegment(segment: string): string {
  let work = segment;
  for (const [re, replacement] of PHRASE_REPLACEMENTS) {
    work = work.replace(re, replacement);
  }

  // Convert <stem><admin suffix> tokens (shortest-greedy stem of 1..8 Hanzi before suffix)
  for (const [suffix, enLabel] of ADMIN_SUFFIXES) {
    const escaped = suffix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`([\\u3400-\\u9fff\\uf900-\\ufaff]{1,8})${escaped}`, 'g');
    work = work.replace(re, (_m, stem: string) => {
      const py = joinSyllables(hanziToSyllables(stem));
      return ` ${py} ${enLabel}, `;
    });
  }

  // Trailing or standalone directional char right after space/punctuation/end
  work = work.replace(/(^|[\s,()])([东南西北])(?=($|[\s,()0-9]))/g, (_m, p1: string, dir: string) => {
    return `${p1}(${SINGLE_DIR_EN[dir] ?? dir}) `;
  });

  // Trailing '治' meaning administrative seat
  work = work.replace(/治(?=($|[\s,()]))/g, ' (seat) ');

  // Convert any leftover CJK sequences to Pinyin
  work = work.replace(CJK_SEQ_RE, (seq) => {
    // Handle trailing single direction char attached to a place name like '曲沃东'
    if (seq.length >= 2 && SINGLE_DIR_EN[seq[seq.length - 1]]) {
      const stem = seq.slice(0, -1);
      const dir = SINGLE_DIR_EN[seq[seq.length - 1]];
      return ` ${joinSyllables(hanziToSyllables(stem))} (${dir}) `;
    }
    return ` ${joinSyllables(hanziToSyllables(seq))} `;
  });

  return work;
}

/**
 * Translates a Chinese CHGIS present-day location note (`presLoc`) into structured
 * English + Pinyin with zero remaining Chinese characters.
 */
export function translatePresLoc(raw: string): string {
  const input = raw.trim();
  if (!input) return '';

  const cached = CACHE.get(input);
  if (cached !== undefined) return cached;

  let text = normalizePunctuation(input);
  let isPresentDay = false;
  if (text.startsWith('今')) {
    isPresentDay = true;
    text = text.slice(1).trimStart();
  }

  let provinceEn = '';
  for (const [prefix, en] of LEADING_REGION_PREFIXES) {
    if (text.startsWith(prefix)) {
      provinceEn = en;
      text = text.slice(prefix.length).trimStart();
      break;
    }
  }

  const body = convertSegment(text);

  // Merge adjacent parenthetical markers like "(NW) (seat)" or clean punctuation
  let cleaned = body
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ', ')
    .replace(/,\s*,+/g, ',')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/,\s*\)/g, ')')
    .replace(/\(\s*\)/g, '')
    .replace(/,\s*\(/g, ' (')
    .replace(/^[,\s]+|[,\s]+$/g, '');

  const parts: string[] = [];
  if (provinceEn && cleaned) {
    parts.push(`${provinceEn}, ${cleaned}`);
  } else if (provinceEn) {
    parts.push(provinceEn);
  } else if (cleaned) {
    parts.push(cleaned);
  }

  let result = parts.join(', ');
  if (isPresentDay && result) {
    result = `Present-day ${result}`;
  } else if (isPresentDay) {
    result = 'Present-day location';
  }

  // Final safety pass: guarantee zero CJK characters ever remain
  if (CJK_SEQ_RE.test(result)) {
    result = transliterateHanzi(result).replace(/\s+/g, ' ').trim();
  }

  CACHE.set(input, result);
  return result;
}
