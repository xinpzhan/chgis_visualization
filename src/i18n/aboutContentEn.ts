import type { CoverageReport } from '../types';
import type { ReadmeBlock } from '../utils/readmeSections';

export type AboutSectionKey = 'positioning' | 'origin' | 'sources' | 'disclaimer' | 'openSource';

export const ABOUT_SECTIONS_EN: Record<AboutSectionKey, ReadmeBlock[]> = {
  positioning: [
    {
      type: 'paragraph',
      text: 'The Historical Gazetteer of China is an interactive visual lookup tool built for the China Historical Geographic Information System (CHGIS), presenting the spatiotemporal evolution of historical prefectures, counties, and towns across China through an interactive map and continuous timeline.',
    },
  ],
  origin: [
    {
      type: 'paragraph',
      text: '**Huairentang Conversations on History (1954):** In autumn 1954, while discussing the Zizhi Tongjian with historian Wu Han at Huairentang in Zhongnanhai, Mao Zedong remarked that readers of history should keep a historical atlas close at hand to verify historical place names and locations. Wu Han proposed revising and redrawing Yang Shoujing’s late-Qing Historical Atlas (Lidai Yudi Tu) alongside the punctuation edition of Zizhi Tongjian, and was entrusted with organizing the effort.',
    },
    {
      type: 'paragraph',
      text: '**Tan Qixiang’s Pioneering Scholarship (1955–1987):** Wu Han and fellow scholars invited Fudan University historical geographer **Tan Qixiang** to Beijing to lead the compilation. Rather than merely patching older maps, Tan rebuilt the project from the ground up to modern cartographic standards. Over nearly three decades of painstaking textual and geographical research, his team completed the eight-volume Historical Atlas of China (Zhongguo Lishi Dituji), laying the modern foundation for Chinese historical geography.',
    },
    {
      type: 'paragraph',
      text: '**Fudan & Harvard’s Digital Relay (2001–Present):** To overcome the static cross-sectional limits of printed atlases, the Center for Historical Geographical Studies at Fudan University (led by Ge Jianxiong and colleagues) and Harvard University (led by Peter K. Bol and colleagues) jointly launched the **China Historical Geographic Information System (CHGIS)** in 2001. Building on Tan Qixiang’s Historical Atlas of China and related scholarship, the team digitized and vectorized dynastic administrative units and seats year by year from 221 BCE to 1911 CE as an open spatial database.',
    },
  ],
  sources: [
    {
      type: 'paragraph',
      text: 'All historical place names and administrative records on this site come exclusively from the official **CHGIS v6** dataset jointly developed by Harvard University and Fudan University (CC BY-NC 4.0), integrating three official subsets:',
    },
    {
      type: 'list',
      items: [
        '**CHGIS v6 Continuous Time Series**: Year-by-year records of prefecture polygons as well as prefecture and county seats from 221 BCE to 1911 CE.',
        '**CHGIS v6 1820 & 1911 National Time Slices**: High-precision national benchmark cross-sections for 1820 (Jiaqing 25) and 1911 (Xuantong 3), supplementing frontier administrative polygons and seats.',
        '**CHGIS Temporal Gazetteer (TGAZ)**: CHGIS’s official historical gazetteer archive (not an external third-party database), supplementing high-level/frontier jurisdictions and over 48,000 village and town micro-points for 1820 and 1911.',
      ],
    },
    {
      type: 'paragraph',
      text: '**Physical Terrain Basemap**: Uses self-hosted Natural Earth (CC0) offline relief tiles (zoom 0–6) paired with Esri World Physical and World Hillshade online tiles (high-zoom detail), without overlaying contemporary administrative divisions or national borders.',
    },
  ],
  disclaimer: [
    {
      type: 'list',
      items: [
        'This site is **intended solely for academic lookup, historical evolution research, and location reference for historical prefectures, counties, and towns in China**, and **does not represent or imply any position on historical or contemporary national territories, sovereignty, or borders**.',
        'All polygons and seat points displayed on the map come directly from the public CHGIS academic dataset. Due to limitations in historical sources and ongoing digitization, coverage varies by era and region and may be incomplete, simplified, or schematic; it must not be used as an official map, administrative standard, or territorial reference.',
        'The basemap intentionally uses natural physical terrain without contemporary national boundaries or administrative borders to avoid conflating historical and modern jurisdictions.',
      ],
    },
  ],
  openSource: [
    {
      type: 'paragraph',
      text: 'The frontend visualization and data preparation scripts are open-source on GitHub. Feedback and contributions are welcome: [github.com/xinpzhan/chgis_visualization](https://github.com/xinpzhan/chgis_visualization)',
    },
  ],
};

export const ERA_SNAPSHOT_LABELS_EN: Record<number, string> = {
  [-210]: 'Qin',
  [-100]: 'Western Han',
  140: 'Eastern Han',
  240: 'Three Kingdoms',
  285: 'Western Jin',
  380: 'Eastern Jin & Sixteen Kingdoms',
  500: 'Northern & Southern Dynasties',
  609: 'Sui',
  742: 'Tang',
  940: 'Five Dynasties & Ten Kingdoms',
  1080: 'Northern Song',
  1200: 'Southern Song',
  1330: 'Yuan',
  1580: 'Ming',
  1820: 'Qing · Jiaqing (Full Slice)',
  1911: 'Late Qing (Full Slice)',
};

export function getEnglishLimitations(report: CoverageReport): string[] {
  const snap1820 = report.eraSnapshots.find((s) => s.year === 1820)?.townPointCount ?? 0;
  const snap1911 = report.eraSnapshots.find((s) => s.year === 1911)?.townPointCount ?? 0;

  return [
    'Combines the CHGIS v6 Continuous Time Series, 1820/1911 National Static Slices (including complete polygons and Banner/Dzong/League/Tusi points for Xinjiang, Tibet, Qinghai, Inner/Outer Mongolia, Northeast China, and Taiwan), and TGAZ high-level jurisdictions (Han–Tang Western Regions Protectorates, Anxi Four Garrisons Jiedushi, Jimi prefectures, provinces, and regimes).',
    'Complete national frontier polygons and seats are available for 1820 and 1911; polygon boundaries for other years mainly reflect core interior prefectures from the CHGIS v6 Time Series, while frontier regions are represented by point seats such as protectorates, garrisons, and Jimi prefectures.',
    'From the Qin through Three Kingdoms period (221 BCE–259 CE), prefecture polygons (pref_pgn) are digitized for only a subset of regions (9–24 polygons), though prefecture and county seat points are broadly covered.',
    `Imports over 48,000 village/town micro-points from the 1820/1911 slices (${snap1820.toLocaleString()} in 1820; ${snap1911.toLocaleString()} in 1911). To keep browser performance smooth, town layers load lazily on demand in 1820 or 1911 and appear progressively when zoomed in (zoom level ≥ 9).`,
  ];
}
