#!/usr/bin/env python3
"""Prepare CHGIS v6 Time Series, 1820/1911 National Slices, and TGAZ data for the web app.

Data sources combined:
1. Harvard Dataverse CHGIS v6 Time Series (`v6_time_pref_pgn`, `v6_time_pref_pts`,
   `v6_time_cnty_pts`).
2. Harvard Dataverse CHGIS v6 1820 & 1911 National Slices (`v6_1820_pref_pgn`,
   `v6_1911_pref_pgn`) reprojected to WGS84 for complete frontier polygons.
3. Optional local CHGIS TGAZ JSON archive (`--tgaz-dir` or `CHGIS_TGAZ_DIR`) for
   frontier protectorates, high-level seats, and 1820/1911 village/town micro-points.
"""

from __future__ import annotations

import argparse
import io
import json
import os
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import shapefile
from pyproj import Transformer
from shapely.geometry import mapping, shape
from shapely.ops import transform as shapely_transform

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_RAW_DIR = ROOT / "data" / "raw"
DEFAULT_OUT_DIR = ROOT / "public" / "data"

MAJOR_HUB_KEYWORDS = (
    # Dynastic Capitals & Imperial Seats
    "京兆", "长安", "咸阳", "西安", "内史", "关中",
    "洛阳", "河南", "东都", "西京", "东京", "南京", "北京", "中都", "上都", "大都",
    "开封", "汴州", "陈留", "临安", "杭州", "钱塘",
    "建康", "建业", "应天", "江宁", "集庆", "丹阳", "升州",
    "顺天", "幽州", "范阳", "燕山", "涿郡", "广阳", "蓟",
    "邺", "魏郡", "相州", "平城", "代郡", "大同", "云州", "西京道",
    "盛京", "奉天", "沈阳", "辽阳",
    # Frontier Protectorates & Major Western/Northern/Tibetan Hubs
    "西域都护", "西域长史", "安西都护", "安西大都护", "安西四镇", "北庭都护", "北庭大都护",
    "单于都护", "安北都护", "安东都护", "安南都护", "伊犁", "迪化", "乌鲁木齐",
    "喀什噶尔", "叶尔羌", "和阗", "拉萨", "前藏", "后藏", "西藏", "西宁", "库伦",
    "乌里雅苏台", "科布多", "归化城", "绥远", "黑龙江将军", "吉林将军", "盛京将军", "台湾府",
    # Major Regional Centers across dynasties
    "成都", "益州", "蜀郡", "剑南",
    "广州", "南海", "番禺",
    "扬州", "广陵", "江都",
    "苏州", "平江", "吴郡", "会稽", "绍兴", "越州", "明州", "庆元", "宁波",
    "太原", "并州", "晋阳", "河东", "蒲州",
    "济南", "齐郡", "青州", "兖州", "东平", "徐州", "彭城",
    "武昌", "江夏", "鄂州", "荆州", "江陵", "南郡", "襄阳",
    "长沙", "潭州", "衡州", "岳州",
    "南昌", "洪州", "豫章", "隆兴", "九江", "江州",
    "福州", "长乐", "泉州", "建州", "漳州",
    "桂林", "静江", "始安", "南宁", "邕州",
    "昆明", "中庆", "云南", "大理", "贵阳",
    "重庆", "巴郡", "渝州", "汉中", "兴元",
    "凉州", "武威", "张掖", "甘州", "酒泉", "肃州", "敦煌", "沙州", "兰州", "金城", "天水", "秦州", "灵州", "兴庆", "宁夏",
    "安庆", "庐州", "合肥", "凤阳", "濠州", "徽州",
    "真定", "正定", "常山", "保定", "大名", "邢州", "顺德", "河间", "天津",
    "许昌", "颍川", "南阳", "宛", "汝南", "蔡州", "商丘", "宋州", "归德",
    "交趾", "交州", "安南",
)

HIGH_LEVEL_TYPES = {
    "政权", "行省", "省", "布政司", "都护府", "节度", "节度使", "将军", "盟",
    "府", "府级", "州", "郡", "路", "军", "直隶州", "直隶厅", "羁縻州", "防镇",
    "国", "侯国", "尹", "京", "宣慰司", "安抚司", "宣抚司", "招讨司", "万户府", "万户",
}

SKIP_TGAZ_TYPES = {"村镇", "镇", "乡", "村", "堡", "驿", "站"}

ERA_CHECKS = [
    (-210, "秦"),
    (-100, "西汉"),
    (140, "东汉"),
    (240, "三国"),
    (285, "西晋"),
    (380, "东晋十六国"),
    (500, "南北朝"),
    (609, "隋"),
    (742, "唐"),
    (940, "五代十国"),
    (1080, "北宋"),
    (1200, "南宋"),
    (1330, "元"),
    (1580, "明"),
    (1820, "清·嘉庆(含完整切片)"),
    (1911, "清末(含完整切片)"),
]


def read_zipped_shapefile(zip_path: Path) -> tuple[shapefile.Reader, str | None]:
    """Reads a zipped ESRI shapefile and optional PRJ WKT definition."""
    with zipfile.ZipFile(zip_path) as z:
        shp_name = next(n for n in z.namelist() if n.endswith(".shp"))
        dbf_name = next(n for n in z.namelist() if n.endswith(".dbf"))
        shx_name = next(n for n in z.namelist() if n.endswith(".shx"))
        prj_names = [n for n in z.namelist() if n.endswith(".prj")]
        prj_wkt = z.read(prj_names[0]).decode("utf-8", errors="replace") if prj_names else None
        sf = shapefile.Reader(
            shp=io.BytesIO(z.read(shp_name)),
            dbf=io.BytesIO(z.read(dbf_name)),
            shx=io.BytesIO(z.read(shx_name)),
            encoding="utf-8",
            encodingErrors="replace",
        )
        return sf, prj_wkt


def parse_year(val: Any) -> int | None:
    """Parses a historical year value, rejecting invalid or zero years."""
    if val is None:
        return None
    s = str(val).strip()
    if not s:
        return None
    try:
        y = int(float(s))
        if y == 0 or y < -1000 or y > 2000:
            return None
        return y
    except ValueError:
        return None


def round_coords(coords: Any, precision: int = 3) -> Any:
    """Recursively rounds GeoJSON coordinate arrays to the requested precision."""
    if isinstance(coords, (list, tuple)):
        if len(coords) >= 2 and isinstance(coords[0], (int, float)):
            return [round(coords[0], precision), round(coords[1], precision)]
        return [round_coords(c, precision) for c in coords]
    return coords


def update_bbox(bbox: list[float], lon: float, lat: float) -> None:
    """Expands [min_lon, min_lat, max_lon, max_lat] in place."""
    bbox[0] = min(bbox[0], lon)
    bbox[1] = min(bbox[1], lat)
    bbox[2] = max(bbox[2], lon)
    bbox[3] = max(bbox[3], lat)


def is_within_china_bounds(lon: float, lat: float) -> bool:
    """Checks whether coordinates fall inside the project's geographic bounding box."""
    return 65 <= lon <= 145 and 10 <= lat <= 60


def classify_pref_tier(
    name_ch: str, type_ch: str, lev_rank: str, beg: int, end: int
) -> tuple[int, int]:
    """Assigns rendering tier (1=major capital/hub, 2=regular) and label sort priority."""
    lev = str(lev_rank).strip()
    if lev in ("0", "1", "2"):
        return 1, 10
    if type_ch in ("都护府", "政权", "行省", "省", "布政司", "将军", "京", "尹"):
        return 1, 12

    for kw in MAJOR_HUB_KEYWORDS:
        if kw in name_ch:
            return 1, 20

    span = max(1, end - beg)
    if type_ch in ("府", "府级", "盟"):
        return 2, 40 if span >= 100 else 50
    if type_ch in ("郡", "路", "防镇", "羁縻州"):
        return 2, 55
    if type_ch in ("州", "直隶州"):
        return 2, 65
    return 2, 80


def simplify_polygon(
    raw_shape: shapefile.Shape,
    tolerance: float,
    transformer: Transformer | None = None,
) -> tuple[dict[str, Any], float, float, tuple[float, float, float, float]] | None:
    """Validates, optionally reprojects, simplifies, and serializes a shapefile polygon."""
    if raw_shape.shapeType == 0 or not raw_shape.points:
        return None
    try:
        geom = shape(raw_shape.__geo_interface__)
        if transformer is not None:
            geom = shapely_transform(transformer.transform, geom)
        if geom.is_empty:
            return None
        if not geom.is_valid:
            geom = geom.buffer(0)
        if geom.is_empty:
            return None
        simplified = geom.simplify(tolerance, preserve_topology=True)
        if simplified.is_empty:
            simplified = geom
        rep = simplified.representative_point()
        geo_dict = mapping(simplified)
        geo_dict["coordinates"] = round_coords(geo_dict["coordinates"], 3)
        return geo_dict, round(rep.x, 4), round(rep.y, 4), simplified.bounds
    except Exception:
        return None


def load_time_series_polygons(
    sf_pgn: shapefile.Reader,
) -> tuple[list[dict[str, Any]], list[float], int, int, list[tuple[int, int]], dict[int, set[str]]]:
    """Processes continuous time-series prefecture polygons."""
    features: list[dict[str, Any]] = []
    bbox = [180.0, 90.0, -180.0, -90.0]
    min_yr, max_yr = 9999, -9999
    intervals: list[tuple[int, int]] = []
    existing_names_by_yr: dict[int, set[str]] = {1820: set(), 1911: set()}

    for idx, sr in enumerate(sf_pgn.iterShapeRecords()):
        rec = sr.record.as_dict()
        beg = parse_year(rec.get("BEG_YR"))
        end = parse_year(rec.get("END_YR"))
        if beg is None or end is None or end < beg:
            continue

        result = simplify_polygon(sr.shape, tolerance=0.015)
        if result is None:
            continue
        geo_dict, cx, cy, (minx, miny, maxx, maxy) = result
        update_bbox(bbox, minx, miny)
        update_bbox(bbox, maxx, maxy)

        min_yr = min(min_yr, beg)
        max_yr = max(max_yr, end)
        intervals.append((beg, end))

        name_ch = str(rec.get("NAME_CH", "")).strip() or str(rec.get("NAME_FT", "")).strip()
        name_ft = str(rec.get("NAME_FT", "")).strip() or name_ch
        name_py = str(rec.get("NAME_PY", "")).strip()
        type_ch = str(rec.get("TYPE_CH", "")).strip()
        pres_loc = str(rec.get("PRES_LOC") or rec.get("PERS_LOC") or "").strip()
        sys_id = str(rec.get("SYS_ID", idx)).strip()

        if beg <= 1820 <= end:
            existing_names_by_yr[1820].add(name_ch)
        if beg <= 1911 <= end:
            existing_names_by_yr[1911].add(name_ch)

        features.append({
            "type": "Feature",
            "id": len(features) + 1,
            "properties": {
                "id": f"pgn_{sys_id}_{idx}",
                "sid": sys_id,
                "n": name_ch,
                "nt": name_ft,
                "py": name_py,
                "t": type_ch,
                "b": beg,
                "e": end,
                "p": pres_loc,
                "cx": cx,
                "cy": cy,
            },
            "geometry": geo_dict,
        })

    return features, bbox, min_yr, max_yr, intervals, existing_names_by_yr


def merge_national_slice_polygons(
    raw_dir: Path,
    pgn_features: list[dict[str, Any]],
    pgn_bbox: list[float],
    pgn_intervals: list[tuple[int, int]],
    existing_names_by_yr: dict[int, set[str]],
) -> dict[int, int]:
    """Adds missing 1820 and 1911 frontier polygons reprojected from national slices."""
    slice_added = {1820: 0, 1911: 0}
    slice_files = [
        (1820, "v6_1820_pref_pgn_utf.zip"),
        (1911, "v6_1911_pref_pgn_utf.zip"),
    ]

    for slice_yr, zip_name in slice_files:
        zpath = raw_dir / zip_name
        if not zpath.exists():
            continue
        sf_s, prj_wkt = read_zipped_shapefile(zpath)
        transformer = Transformer.from_crs(prj_wkt, "EPSG:4326", always_xy=True) if prj_wkt else None

        for idx, sr in enumerate(sf_s.iterShapeRecords()):
            rec = sr.record.as_dict()
            name_ch = str(rec.get("NAME_CH", "")).strip() or str(rec.get("NAME_FT", "")).strip()
            if not name_ch or name_ch in existing_names_by_yr[slice_yr]:
                continue

            result = simplify_polygon(sr.shape, tolerance=0.018, transformer=transformer)
            if result is None:
                continue
            geo_dict, cx, cy, (minx, miny, maxx, maxy) = result
            if not is_within_china_bounds(minx, miny):
                continue
            update_bbox(pgn_bbox, minx, miny)
            update_bbox(pgn_bbox, maxx, maxy)

            name_ft = str(rec.get("NAME_FT", "")).strip() or name_ch
            name_py = str(rec.get("NAME_PY", "")).strip()
            type_ch = str(rec.get("TYPE_CH", "")).strip() or str(rec.get("LEV1_CH", "")).strip() or "边疆政区"
            pres_loc = str(rec.get("PRES_LOC") or rec.get("LEV1_CH") or "").strip()
            sys_id = str(rec.get("SYS_ID", idx)).strip()

            existing_names_by_yr[slice_yr].add(name_ch)
            pgn_intervals.append((slice_yr, slice_yr))
            slice_added[slice_yr] += 1

            pgn_features.append({
                "type": "Feature",
                "id": len(pgn_features) + 1,
                "properties": {
                    "id": f"pgn_{slice_yr}_{sys_id}_{idx}",
                    "sid": sys_id,
                    "n": name_ch,
                    "nt": name_ft,
                    "py": name_py,
                    "t": type_ch,
                    "b": slice_yr,
                    "e": slice_yr,
                    "p": pres_loc,
                    "cx": cx,
                    "cy": cy,
                },
                "geometry": geo_dict,
            })

    return slice_added


class PointCollector:
    """Collects, deduplicates, and indexes prefecture and county point features."""

    def __init__(self) -> None:
        self.pref_features: list[dict[str, Any]] = []
        self.county_features: list[dict[str, Any]] = []
        self.search_index: list[dict[str, Any]] = []
        self.pref_bbox = [180.0, 90.0, -180.0, -90.0]
        self.county_bbox = [180.0, 90.0, -180.0, -90.0]
        self.pref_min_yr, self.pref_max_yr = 9999, -9999
        self.county_min_yr, self.county_max_yr = 9999, -9999
        self.pref_intervals: list[tuple[int, int]] = []
        self.county_intervals: list[tuple[int, int]] = []
        self._seen: set[tuple[str, int, int, float, float]] = set()

    def add_point(
        self,
        layer: str,
        fid: str,
        sys_id: str,
        name_ch: str,
        name_ft: str,
        name_py: str,
        type_ch: str,
        lev_rank: str,
        beg: int,
        end: int,
        lon: float,
        lat: float,
        pres_loc: str,
    ) -> bool:
        dedup_key = (name_ch, beg, end, round(lon, 1), round(lat, 1))
        if dedup_key in self._seen:
            return False
        self._seen.add(dedup_key)

        lon_r, lat_r = round(lon, 4), round(lat, 4)
        if layer == "prefecture":
            update_bbox(self.pref_bbox, lon_r, lat_r)
            self.pref_min_yr = min(self.pref_min_yr, beg)
            self.pref_max_yr = max(self.pref_max_yr, end)
            self.pref_intervals.append((beg, end))
            tier, sort_key = classify_pref_tier(name_ch, type_ch, lev_rank, beg, end)
            self.pref_features.append({
                "type": "Feature",
                "id": len(self.pref_features) + 1,
                "properties": {
                    "id": fid,
                    "sid": sys_id,
                    "n": name_ch,
                    "nt": name_ft,
                    "py": name_py,
                    "t": type_ch,
                    "b": beg,
                    "e": end,
                    "r": tier,
                    "s": sort_key,
                    "p": pres_loc,
                },
                "geometry": {"type": "Point", "coordinates": [lon_r, lat_r]},
            })
        else:
            update_bbox(self.county_bbox, lon_r, lat_r)
            self.county_min_yr = min(self.county_min_yr, beg)
            self.county_max_yr = max(self.county_max_yr, end)
            self.county_intervals.append((beg, end))
            tier = 3
            self.county_features.append({
                "type": "Feature",
                "id": len(self.county_features) + 1,
                "properties": {
                    "id": fid,
                    "sid": sys_id,
                    "n": name_ch,
                    "nt": name_ft,
                    "py": name_py,
                    "t": type_ch,
                    "b": beg,
                    "e": end,
                    "r": 3,
                    "s": 100,
                    "p": pres_loc,
                },
                "geometry": {"type": "Point", "coordinates": [lon_r, lat_r]},
            })

        self.search_index.append({
            "id": fid,
            "sysId": sys_id,
            "name": name_ch,
            "nameTrad": name_ft,
            "namePy": name_py,
            "type": type_ch,
            "layer": layer,
            "beg": beg,
            "end": end,
            "tier": tier,
            "lon": lon_r,
            "lat": lat_r,
            "presLoc": pres_loc,
        })
        return True

    def load_shapefile_points(
        self, sf: shapefile.Reader, layer: str, id_prefix: str, default_lev_rank: str | None = None
    ) -> None:
        for idx, sr in enumerate(sf.iterShapeRecords()):
            rec = sr.record.as_dict()
            beg = parse_year(rec.get("BEG_YR"))
            end = parse_year(rec.get("END_YR"))
            if beg is None or end is None or end < beg or not sr.shape.points:
                continue
            lon, lat = sr.shape.points[0][0], sr.shape.points[0][1]
            if not is_within_china_bounds(lon, lat):
                continue

            name_ch = str(rec.get("NAME_CH", "")).strip() or str(rec.get("NAME_FT", "")).strip()
            name_ft = str(rec.get("NAME_FT", "")).strip() or name_ch
            name_py = str(rec.get("NAME_PY", "")).strip()
            type_ch = str(rec.get("TYPE_CH", "")).strip()
            lev_rank = default_lev_rank if default_lev_rank is not None else str(rec.get("LEV_RANK", "")).strip()
            pres_loc = str(rec.get("PRES_LOC", "")).strip()
            sys_id = str(rec.get("SYS_ID", idx)).strip()

            self.add_point(
                layer,
                f"{id_prefix}_{sys_id}_{idx}",
                sys_id,
                name_ch,
                name_ft,
                name_py,
                type_ch,
                lev_rank,
                beg,
                end,
                lon,
                lat,
                pres_loc,
            )


def _extract_tgaz_pres_loc(record: dict[str, Any], spatial: dict[str, Any]) -> str:
    pl = str(record.get("present location", "") or "").strip()
    if pl:
        return pl
    sp_pl = spatial.get("present_location")
    if isinstance(sp_pl, list) and sp_pl and isinstance(sp_pl[0], dict):
        return str(sp_pl[0].get("text", "") or "").strip()
    return ""


def _extract_tgaz_parent(record: dict[str, Any]) -> str:
    hc = record.get("historical_context")
    if isinstance(hc, dict):
        part_of = hc.get("part of")
        if isinstance(part_of, list) and part_of and isinstance(part_of[0], dict):
            return str(part_of[0].get("name", "") or "").strip()
    return ""


def _extract_tgaz_spellings(record: dict[str, Any]) -> tuple[str, str, str]:
    name_ch = ""
    name_ft = ""
    name_py = ""
    for sp in record.get("spellings", []):
        wf = str(sp.get("written form", "")).strip()
        script = str(sp.get("script", "")).lower()
        trans = str(sp.get("transcribed in", "")).lower()
        if "simplified" in script and not name_ch:
            name_ch = wf
        elif "traditional" in script and not name_ft:
            name_ft = wf
        elif "pinyin" in trans and not name_py:
            name_py = wf
    if not name_ch:
        name_ch = name_ft
    if not name_ft:
        name_ft = name_ch
    return name_ch, name_ft, name_py


def merge_tgaz_records(
    tgaz_dir: Path | None, collector: PointCollector
) -> dict[str, Any]:
    """Merges optional TGAZ JSON gazetteer records and 1820/1911 village micro-points."""
    towns_by_year: dict[int, list[list[Any]]] = {1820: [], 1911: []}
    seen_towns: set[tuple[str, int, float, float]] = set()
    town_bbox = [180.0, 90.0, -180.0, -90.0]
    town_min_yr, town_max_yr = 9999, -9999
    town_raw_count = 0
    tgaz_pref_added = 0
    tgaz_cnty_added = 0

    if tgaz_dir and tgaz_dir.exists():
        print(f"Scanning TGAZ archive at {tgaz_dir}...")
        for fn in os.listdir(tgaz_dir):
            if not fn.endswith(".json"):
                continue
            try:
                record = json.loads((tgaz_dir / fn).read_text(encoding="utf-8"))
            except Exception:
                continue

            ft_obj = record.get("feature_type", {})
            type_ch = str(ft_obj.get("name", "")).strip() if isinstance(ft_obj, dict) else ""

            temporal = record.get("temporal", {})
            beg = parse_year(temporal.get("begin"))
            end = parse_year(temporal.get("end"))
            if beg is None or end is None or end < beg:
                continue

            spatial = record.get("spatial", {})
            try:
                lon = float(spatial.get("longitude"))
                lat = float(spatial.get("latitude"))
            except (TypeError, ValueError):
                continue
            if not is_within_china_bounds(lon, lat):
                continue

            name_ch, name_ft, name_py = _extract_tgaz_spellings(record)
            if not name_ch:
                continue

            sys_id = str(record.get("sys_id", fn.replace(".json", ""))).strip()
            pres_loc = _extract_tgaz_pres_loc(record, spatial)

            if type_ch in SKIP_TGAZ_TYPES:
                town_raw_count += 1
                dedup_key = (name_ch, beg, round(lon, 3), round(lat, 3))
                if dedup_key in seen_towns:
                    continue
                seen_towns.add(dedup_key)

                lon_r, lat_r = round(lon, 4), round(lat, 4)
                update_bbox(town_bbox, lon_r, lat_r)
                town_min_yr = min(town_min_yr, beg)
                town_max_yr = max(town_max_yr, end)
                parent_name = _extract_tgaz_parent(record)
                short_id = sys_id[4:] if sys_id.startswith("hvd_") else sys_id
                towns_by_year.setdefault(beg, []).append([
                    short_id,
                    name_ch,
                    "" if name_ft == name_ch else name_ft,
                    name_py,
                    lon_r,
                    lat_r,
                    parent_name,
                    pres_loc,
                ])
                continue

            is_high = type_ch in HIGH_LEVEL_TYPES or any(
                k in name_ch for k in ("都护", "节度", "长史府", "将军", "行省", "政权", "盟")
            )
            layer = "prefecture" if is_high else "county"
            lev_rank = (
                "1"
                if type_ch in ("都护府", "政权", "行省", "省", "布政司", "将军")
                else ("3" if is_high else "6")
            )
            added = collector.add_point(
                layer,
                f"tgaz_{sys_id}",
                sys_id,
                name_ch,
                name_ft,
                name_py,
                type_ch or ("州府" if is_high else "县"),
                lev_rank,
                beg,
                end,
                lon,
                lat,
                pres_loc,
            )
            if added:
                if layer == "prefecture":
                    tgaz_pref_added += 1
                else:
                    tgaz_cnty_added += 1

        print(
            f"Merged TGAZ extra points: prefecture/high-level=+{tgaz_pref_added}, "
            f"county/frontier=+{tgaz_cnty_added}"
        )
        print(
            f"Collected TGAZ town/village micro-points: 1820={len(towns_by_year.get(1820, []))}, "
            f"1911={len(towns_by_year.get(1911, []))} (raw={town_raw_count})"
        )

    return {
        "towns_by_year": towns_by_year,
        "town_bbox": town_bbox,
        "town_min_yr": town_min_yr,
        "town_max_yr": town_max_yr,
        "town_raw_count": town_raw_count,
    }


def compute_sparse_ranges(pgn_intervals: list[tuple[int, int]]) -> list[dict[str, int]]:
    """Identifies year ranges where fewer than 30 prefecture polygons are present."""
    sparse_ranges: list[dict[str, int]] = []
    in_sparse = False
    s_start = 0
    s_min = 99999

    for yr in range(-221, 1912):
        if yr == 0:
            continue
        cnt = sum(1 for b, e in pgn_intervals if b <= yr <= e)
        if cnt < 30:
            if not in_sparse:
                in_sparse = True
                s_start = yr
                s_min = cnt
            else:
                s_min = min(s_min, cnt)
        elif in_sparse:
            sparse_ranges.append({"startYear": s_start, "endYear": yr - 1, "minPrefPolygons": s_min})
            in_sparse = False

    if in_sparse:
        sparse_ranges.append({"startYear": s_start, "endYear": 1911, "minPrefPolygons": s_min})
    return sparse_ranges


def build_coverage_report(
    raw_pgn_count: int,
    slice_pgn_added: dict[int, int],
    pgn_features: list[dict[str, Any]],
    pgn_bbox: list[float],
    pgn_min_yr: int,
    pgn_max_yr: int,
    pgn_intervals: list[tuple[int, int]],
    collector: PointCollector,
    tgaz_summary: dict[str, Any],
) -> dict[str, Any]:
    """Builds dataset statistics, era snapshots, and coverage limitations."""
    towns_by_year = tgaz_summary["towns_by_year"]
    town_count_1820 = len(towns_by_year.get(1820, []))
    town_count_1911 = len(towns_by_year.get(1911, []))
    total_town_valid = sum(len(v) for v in towns_by_year.values())

    era_snapshots = [
        {
            "year": yr,
            "label": label,
            "prefPolygonCount": sum(1 for b, e in pgn_intervals if b <= yr <= e),
            "prefPointCount": sum(1 for b, e in collector.pref_intervals if b <= yr <= e),
            "countyPointCount": sum(1 for b, e in collector.county_intervals if b <= yr <= e),
            "townPointCount": len(towns_by_year.get(yr, [])),
        }
        for yr, label in ERA_CHECKS
    ]

    return {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "source": "Harvard CHGIS v6 Time Series + 1820/1911 National Slices + TGAZ High-Level/Frontier & Town Gazetteer",
        "timeSpan": {
            "minYear": min(pgn_min_yr, collector.pref_min_yr, collector.county_min_yr),
            "maxYear": max(pgn_max_yr, collector.pref_max_yr, collector.county_max_yr),
        },
        "datasets": {
            "prefPolygons": {
                "totalRecords": raw_pgn_count + slice_pgn_added[1820] + slice_pgn_added[1911],
                "validRecords": len(pgn_features),
                "minYear": pgn_min_yr,
                "maxYear": pgn_max_yr,
                "bbox": [round(x, 3) for x in pgn_bbox],
            },
            "prefPoints": {
                "totalRecords": len(collector.pref_features),
                "validRecords": len(collector.pref_features),
                "minYear": collector.pref_min_yr,
                "maxYear": collector.pref_max_yr,
                "bbox": [round(x, 3) for x in collector.pref_bbox],
            },
            "countyPoints": {
                "totalRecords": len(collector.county_features),
                "validRecords": len(collector.county_features),
                "minYear": collector.county_min_yr,
                "maxYear": collector.county_max_yr,
                "bbox": [round(x, 3) for x in collector.county_bbox],
            },
            "townPoints": {
                "totalRecords": tgaz_summary["town_raw_count"],
                "validRecords": total_town_valid,
                "minYear": tgaz_summary["town_min_yr"] if total_town_valid > 0 else 1820,
                "maxYear": tgaz_summary["town_max_yr"] if total_town_valid > 0 else 1911,
                "bbox": [round(x, 3) for x in tgaz_summary["town_bbox"]]
                if total_town_valid > 0
                else [0, 0, 0, 0],
            },
        },
        "eraSnapshots": era_snapshots,
        "sparseYears": compute_sparse_ranges(pgn_intervals),
        "limitations": [
            "已合并 CHGIS v6 连续时间序列、1820/1911 全国静态切片（含新疆、西藏、青海、内外蒙古、东北、台湾完整多边形与旗/宗/盟/土司点位），以及 TGAZ 高阶建制（汉唐西域都护府、安西四镇节度使、羁縻州、行省、政权等）。",
            "1820 年与 1911 年具备完整的全国边疆多边形与治所点；其余年份的面状边界仍以 CHGIS v6 连续时间序列的内地核心州郡为主，边疆地区由都护府、防镇、羁縻州等治所点位呈现。",
            "在秦至三国（前221–259年），面状多边形（pref_pgn）仅数字化了部分省份（9–24个），但同期府/郡治所点与县级治所点分布完整。",
            f"已导入 1820/1911 切片中的 4.8 万余个底层「村镇」微点（1820 年 {town_count_1820:,} 个、1911 年 {town_count_1911:,} 个）；为保证浏览器交互流畅，村镇图层仅在 1820 或 1911 年按需异步加载，并在缩放至近景（缩放级别 ≥ 9）时渐进呈现。",
        ],
    }


def write_json_outputs(
    out_dir: Path,
    pgn_features: list[dict[str, Any]],
    collector: PointCollector,
    towns_by_year: dict[int, list[list[Any]]],
    report: dict[str, Any],
) -> None:
    """Writes compact GeoJSON and JSON files into `out_dir`."""
    out_dir.mkdir(parents=True, exist_ok=True)

    def dump_json(path: Path, obj: Any) -> None:
        with open(path, "w", encoding="utf-8") as f:
            json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
        sz_mb = path.stat().st_size / (1024 * 1024)
        print(f"Wrote {path} ({sz_mb:.2f} MB)")

    dump_json(out_dir / "pref_polygons.geojson", {"type": "FeatureCollection", "features": pgn_features})
    dump_json(out_dir / "pref_points.geojson", {"type": "FeatureCollection", "features": collector.pref_features})
    dump_json(out_dir / "county_points.geojson", {"type": "FeatureCollection", "features": collector.county_features})
    dump_json(out_dir / "towns_1820.json", towns_by_year.get(1820, []))
    dump_json(out_dir / "towns_1911.json", towns_by_year.get(1911, []))
    dump_json(out_dir / "search_index.json", collector.search_index)
    dump_json(out_dir / "coverage_report.json", report)


def parse_args() -> argparse.Namespace:
    env_tgaz = os.environ.get("CHGIS_TGAZ_DIR")
    default_tgaz = Path(env_tgaz) if env_tgaz else ROOT / "data" / "tgaz"

    parser = argparse.ArgumentParser(
        description="Build GeoJSON and search index assets from CHGIS v6 archives."
    )
    parser.add_argument(
        "--raw-dir",
        type=Path,
        default=DEFAULT_RAW_DIR,
        help="Directory containing CHGIS v6 zipped shapefiles (default: data/raw)",
    )
    parser.add_argument(
        "--tgaz-dir",
        type=Path,
        default=default_tgaz,
        help="Optional directory containing CHGIS TGAZ JSON records (default: $CHGIS_TGAZ_DIR or data/tgaz)",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=DEFAULT_OUT_DIR,
        help="Output directory for web-ready GeoJSON/JSON files (default: public/data)",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()

    print("Loading CHGIS v6 Time Series shapefiles...")
    sf_pgn, _ = read_zipped_shapefile(args.raw_dir / "v6_time_pref_pgn_utf_wgs84.zip")
    sf_ppts, _ = read_zipped_shapefile(args.raw_dir / "v6_time_pref_pts_utf_wgs84.zip")
    sf_cpts, _ = read_zipped_shapefile(args.raw_dir / "v6_time_cnty_pts_utf_wgs84.zip")

    print(
        f"Raw Time Series counts: pref_pgn={len(sf_pgn)}, "
        f"pref_pts={len(sf_ppts)}, cnty_pts={len(sf_cpts)}"
    )

    pgn_features, pgn_bbox, pgn_min_yr, pgn_max_yr, pgn_intervals, existing_names_by_yr = (
        load_time_series_polygons(sf_pgn)
    )
    slice_pgn_added = merge_national_slice_polygons(
        args.raw_dir, pgn_features, pgn_bbox, pgn_intervals, existing_names_by_yr
    )
    print(
        f"Added national slice frontier polygons: "
        f"1820=+{slice_pgn_added[1820]}, 1911=+{slice_pgn_added[1911]}"
    )

    collector = PointCollector()
    collector.load_shapefile_points(sf_ppts, "prefecture", "pref")
    collector.load_shapefile_points(sf_cpts, "county", "cnty", default_lev_rank="6")

    tgaz_summary = merge_tgaz_records(args.tgaz_dir, collector)
    report = build_coverage_report(
        len(sf_pgn),
        slice_pgn_added,
        pgn_features,
        pgn_bbox,
        pgn_min_yr,
        pgn_max_yr,
        pgn_intervals,
        collector,
        tgaz_summary,
    )

    write_json_outputs(
        args.out_dir, pgn_features, collector, tgaz_summary["towns_by_year"], report
    )

    print("\n=== UPDATED COVERAGE SUMMARY ===")
    print(f"BBox pref_pgn: {report['datasets']['prefPolygons']['bbox']}")
    print(f"BBox pref_pts: {report['datasets']['prefPoints']['bbox']}")
    print(f"BBox cnty_pts: {report['datasets']['countyPoints']['bbox']}")
    print(f"BBox town_pts: {report['datasets']['townPoints']['bbox']}")
    for s in report["eraSnapshots"]:
        print(
            f"  {s['label']:<14} ({s['year']:>4}): pref_pgn={s['prefPolygonCount']:>3}, "
            f"pref_pts={s['prefPointCount']:>3}, cnty_pts={s['countyPointCount']:>4}, "
            f"town_pts={s['townPointCount']:>5}"
        )


if __name__ == "__main__":
    main()
