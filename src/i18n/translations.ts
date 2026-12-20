import type { Language } from '../types';

export interface TranslationBundle {
  app: {
    title: string;
    pageTitle: string;
    about: string;
    loadingData: string;
  };
  lang: {
    switchLabel: string;
    menuLabel: string;
    zh: string;
    en: string;
  };
  search: {
    placeholder: string;
    ariaLabel: string;
    clearLabel: string;
    loadingHistory: (query: string) => string;
    loadingTowns: (query: string) => string;
    noResults: (query: string) => string;
    modernMatch: string;
    currentYear: string;
    parentPrefix: string;
  };
  detail: {
    closeLabel: string;
    tradPrefix: string;
    presLocTitle: string;
    modernMap: string;
    modernMapTitle: string;
    activePeriod: string;
    parentUnit: string;
    notInCurrentYear: string;
    jumpToEra: string;
    nearbyHistory: string;
  };
  timeline: {
    prefectures: string;
    counties: string;
    towns: string;
    townsTooltip: string;
    jumpToYear: string;
    yearInputAria: string;
    yearInputTitle: string;
    sliderAria: string;
    minYearLabel: string;
    maxYearLabel: string;
  };
  map: {
    loadingHistory: string;
    loadingTowns: (year: number) => string;
    resetView: string;
    resetViewTitle: string;
    resetViewAria: string;
  };
  about: {
    modalTitle: string;
    closeLabel: string;
    sectionPositioning: string;
    sectionOrigin: string;
    sectionSources: string;
    sectionDisclaimer: string;
    sectionDisclaimerAria: string;
    sectionCoverage: string;
    sectionOpenSource: string;
    attribution: string;
    timeSpanLabel: string;
    loadingReport: string;
    statPrefPolygons: string;
    statPrefPoints: string;
    statCountyPoints: string;
    statTownPoints: string;
    eraSnapshotsTitle: string;
    colEraYear: string;
    colPrefPolygons: string;
    colPrefPoints: string;
    colCountyPoints: string;
    colTownPoints: string;
    limitationsTitle: string;
  };
}

export const TRANSLATIONS: Record<Language, TranslationBundle> = {
  zh: {
    app: {
      title: '历代州县地名志',
      pageTitle: '历代州县地名志 · CHGIS v6',
      about: '关于本站',
      loadingData: '正在加载 CHGIS v6 历代地名数据…',
    },
    lang: {
      switchLabel: '切换语言',
      menuLabel: '选择界面语言',
      zh: '中文 (简体)',
      en: 'English',
    },
    search: {
      placeholder: '搜索历史地名或今地名（如 长安、临安、西安）',
      ariaLabel: '搜索历史地名或今地名',
      clearLabel: '清空搜索',
      loadingHistory: (query: string) => `正在加载完整历代州县索引以匹配「${query}」…`,
      loadingTowns: (query: string) => `正在加载 1820/1911 村镇索引以匹配「${query}」…`,
      noResults: (query: string) => `未找到匹配「${query}」的历史地名`,
      modernMatch: '今地匹配',
      currentYear: '当前年份',
      parentPrefix: '隶属',
    },
    detail: {
      closeLabel: '关闭详情',
      tradPrefix: '繁：',
      presLocTitle: '当代地理位置',
      modernMap: '现代地图',
      modernMapTitle: '在 OpenStreetMap 中查看当代地图位置',
      activePeriod: '存续年代：',
      parentUnit: '隶属建制：',
      notInCurrentYear: '当前年份不在该地名存续期内',
      jumpToEra: '跳转年代',
      nearbyHistory: '同地历史沿革（点击跳转）',
    },
    timeline: {
      prefectures: '府/郡',
      counties: '县',
      towns: '村镇',
      townsTooltip: '放大地图至近景（缩放级别 ≥ 9）可查看底层村镇微点',
      jumpToYear: '跳转年份',
      yearInputAria: '输入年份（负数为公元前）',
      yearInputTitle: '输入年份，例如 -210（公元前210年）或 742',
      sliderAria: '历史年份时间轴',
      minYearLabel: '前221',
      maxYearLabel: '1911',
    },
    map: {
      loadingHistory: '正在后台加载历代州县数据…',
      loadingTowns: (year: number) => `正在加载 ${year} 年村镇微点…`,
      resetView: '恢复俯视',
      resetViewTitle: '回到垂直俯视视角',
      resetViewAria: '恢复俯视，回到垂直俯视视角',
    },
    about: {
      modalTitle: '关于本站 · 历代州县地名志',
      closeLabel: '关闭',
      sectionPositioning: '网站定位',
      sectionOrigin: '缘起：从纸本舆图到 CHGIS',
      sectionSources: '数据来源',
      sectionDisclaimer: '免责声明（仅限历史地名检索，不涉及疆域领土立场）',
      sectionDisclaimerAria: '免责声明',
      sectionCoverage: '数据覆盖统计',
      sectionOpenSource: '开源声明',
      attribution: '数据归属：China Historical GIS (Harvard University & Fudan University) · CC BY-NC 4.0',
      timeSpanLabel: '连续时间序列覆盖：',
      loadingReport: '正在加载数据覆盖报告…',
      statPrefPolygons: '府/郡多边形 (pref_pgn)',
      statPrefPoints: '府/郡治所点 (pref_pts)',
      statCountyPoints: '县级治所点 (cnty_pts)',
      statTownPoints: '村镇微点 (town_pts)',
      eraSnapshotsTitle: '代表性朝代切片覆盖情况',
      colEraYear: '朝代 / 年份',
      colPrefPolygons: '府/郡多边形',
      colPrefPoints: '府/郡治所点',
      colCountyPoints: '县级治所点',
      colTownPoints: '村镇微点',
      limitationsTitle: '已知覆盖局限与说明',
    },
  },
  en: {
    app: {
      title: 'Historical Gazetteer of China',
      pageTitle: 'Historical Gazetteer of China · CHGIS v6',
      about: 'About',
      loadingData: 'Loading CHGIS v6 historical gazetteer data…',
    },
    lang: {
      switchLabel: 'Switch language',
      menuLabel: 'Select language',
      zh: '中文 (简体)',
      en: 'English',
    },
    search: {
      placeholder: "Search historical or modern places (e.g., Chang'an, Lin'an, Xi'an)",
      ariaLabel: 'Search historical or modern places',
      clearLabel: 'Clear search',
      loadingHistory: (query: string) =>
        `Loading full historical prefecture & county index to match "${query}"…`,
      loadingTowns: (query: string) =>
        `Loading 1820/1911 village & town index to match "${query}"…`,
      noResults: (query: string) => `No historical places found matching "${query}"`,
      modernMatch: 'Modern match',
      currentYear: 'Active year',
      parentPrefix: 'Under',
    },
    detail: {
      closeLabel: 'Close details',
      tradPrefix: '',
      presLocTitle: 'Present-day Location',
      modernMap: 'Modern Map',
      modernMapTitle: 'View contemporary location on OpenStreetMap',
      activePeriod: 'Active Period: ',
      parentUnit: 'Parent Unit: ',
      notInCurrentYear: 'Not active in the currently selected year',
      jumpToEra: 'Jump to Era',
      nearbyHistory: 'Historical Evolution at This Site (click to jump)',
    },
    timeline: {
      prefectures: 'Prefectures',
      counties: 'Counties',
      towns: 'Villages/Towns',
      townsTooltip: 'Zoom in (level ≥ 9) to view village & town micro-points',
      jumpToYear: 'Jump to Year',
      yearInputAria: 'Enter year (negative for BCE)',
      yearInputTitle: 'Enter year, e.g., -210 (210 BCE) or 742',
      sliderAria: 'Historical year timeline',
      minYearLabel: '221 BCE',
      maxYearLabel: '1911',
    },
    map: {
      loadingHistory: 'Loading full historical prefectures & counties…',
      loadingTowns: (year: number) => `Loading ${year} village & town points…`,
      resetView: 'Reset View',
      resetViewTitle: 'Return to top-down north-up view',
      resetViewAria: 'Reset view to top-down north-up perspective',
    },
    about: {
      modalTitle: 'About · Historical Gazetteer of China',
      closeLabel: 'Close',
      sectionPositioning: 'Site Overview',
      sectionOrigin: 'Origin: From Paper Atlases to CHGIS',
      sectionSources: 'Data Sources',
      sectionDisclaimer: 'Disclaimer (Historical Place-Name Research Only — No Territorial Claims)',
      sectionDisclaimerAria: 'Disclaimer',
      sectionCoverage: 'Data Coverage Statistics',
      sectionOpenSource: 'Open Source',
      attribution:
        'Data Attribution: China Historical GIS (Harvard University & Fudan University) · CC BY-NC 4.0',
      timeSpanLabel: 'Continuous Time-Series Span: ',
      loadingReport: 'Loading data coverage report…',
      statPrefPolygons: 'Prefecture Polygons (pref_pgn)',
      statPrefPoints: 'Prefecture Seats (pref_pts)',
      statCountyPoints: 'County Seats (cnty_pts)',
      statTownPoints: 'Village/Town Points (town_pts)',
      eraSnapshotsTitle: 'Representative Dynastic Snapshot Coverage',
      colEraYear: 'Dynasty / Year',
      colPrefPolygons: 'Pref. Polygons',
      colPrefPoints: 'Pref. Seats',
      colCountyPoints: 'County Seats',
      colTownPoints: 'Villages/Towns',
      limitationsTitle: 'Known Coverage Limitations & Notes',
    },
  },
};
