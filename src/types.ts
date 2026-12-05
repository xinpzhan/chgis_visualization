export type Language = 'zh' | 'en';

export type PlaceLayer = 'prefecture' | 'county' | 'town';

export interface HistoricalPlace {
  id: string;
  sysId: string;
  name: string;         // Simplified Chinese (e.g. 京兆府 / 长安县)
  nameTrad: string;     // Traditional Chinese
  namePy: string;       // Pinyin
  type: string;         // Admin type in Simplified Chinese (e.g. 府, 州, 郡, 县, 村镇)
  layer: PlaceLayer;
  beg: number;          // Start year (negative for BCE)
  end: number;          // End year
  tier: 1 | 2 | 3 | 4;  // 1 = Capital / Major seat, 2 = Prefecture, 3 = County, 4 = Village/Town
  lon: number;
  lat: number;
  parentName?: string;  // Parent admin unit (e.g. 高安县 for 1911 village)
  presLoc?: string;     // Present-day location note from CHGIS (e.g. 今陕西西安市西北)
  modernShort?: string; // Concise contemporary place name for map dual-labels (e.g. 西安市)
}

export interface FlyToTarget {
  lon: number;
  lat: number;
  zoom: number;
  seq: number;
}

export interface HoverTip {
  x: number;
  y: number;
  name: string;
  namePy: string;
  type: string;
  layer: PlaceLayer;
  parentName?: string;
  presLoc?: string;
}

export interface DynastyPeriod {
  id: string;
  name: string;
  nameEn: string;
  shortName: string;
  shortNameEn: string;
  startYear: number;
  endYear: number;
  defaultYear: number;
}

export interface CoverageReport {
  generatedAt: string;
  source: string;
  timeSpan: {
    minYear: number;
    maxYear: number;
  };
  datasets: {
    prefPolygons: {
      totalRecords: number;
      validRecords: number;
      minYear: number;
      maxYear: number;
      bbox: [number, number, number, number];
    };
    prefPoints: {
      totalRecords: number;
      validRecords: number;
      minYear: number;
      maxYear: number;
      bbox: [number, number, number, number];
    };
    countyPoints: {
      totalRecords: number;
      validRecords: number;
      minYear: number;
      maxYear: number;
      bbox: [number, number, number, number];
    };
    townPoints?: {
      totalRecords: number;
      validRecords: number;
      minYear: number;
      maxYear: number;
      bbox: [number, number, number, number];
    };
  };
  eraSnapshots: Array<{
    year: number;
    label: string;
    prefPolygonCount: number;
    prefPointCount: number;
    countyPointCount: number;
    townPointCount?: number;
  }>;
  sparseYears: Array<{
    startYear: number;
    endYear: number;
    minPrefPolygons: number;
  }>;
  limitations: string[];
}
