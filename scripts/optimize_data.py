#!/usr/bin/env python3
"""Optimize CHGIS web assets into lossless compact JSON bundles.

Reads the existing legacy files in `public/data/`:
  - pref_polygons.geojson
  - pref_points.geojson
  - county_points.geojson
  - search_index.json
  - coverage_report.json
  - towns_1820.json
  - towns_1911.json

And writes compact lossless files:
  - bootstrap_1911.json       ({ report, pgn, pref } for b <= 1911 <= e)
  - history_polygons.json     (CompactPolygonBundle for !(b <= 1911 <= e))
  - history_pref_points.json  (CompactPointTuple[] for !(b <= 1911 <= e))
  - county_points.json        (CompactPointTuple[] for all county points)
  - towns_1820.json           (8-element TownTuple[], sorted for gzip)
  - towns_1911.json           (8-element TownTuple[], sorted for gzip)
  - coverage_report.json      (preserved unchanged for deploy smoke tests)

No third-party dependencies are required.
"""

from __future__ import annotations

import argparse
import gzip
import json
from collections import Counter
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATA_DIR = ROOT / "public" / "data"

COORD_SCALE = 1000
BOOTSTRAP_YEAR = 1911
COORD_TOL = 1e-6

OBSOLETE_FILES = (
    "search_index.json",
    "pref_polygons.geojson",
    "pref_points.geojson",
    "county_points.geojson",
)


def is_bootstrap_feature(feature: dict[str, Any], year: int = BOOTSTRAP_YEAR) -> bool:
    """Returns True if the feature is active in `year` (b <= year <= e)."""
    props = feature["properties"]
    return int(props["b"]) <= year <= int(props["e"])


def encode_ring(ring: list[list[float]]) -> list[int]:
    """Delta-encodes a coordinate ring as flat scaled integers."""
    out: list[int] = []
    px = 0
    py = 0
    for i, coord in enumerate(ring):
        qx = round(coord[0] * COORD_SCALE)
        qy = round(coord[1] * COORD_SCALE)
        if i == 0:
            out.append(qx)
            out.append(qy)
        else:
            out.append(qx - px)
            out.append(qy - py)
        px = qx
        py = qy
    return out


def decode_ring(flat: list[int]) -> list[list[float]]:
    """Decodes a flat delta-encoded integer ring back to [lon, lat] floats."""
    if len(flat) % 2 != 0:
        raise ValueError(f"Encoded ring must have even length, got {len(flat)}")
    ring: list[list[float]] = []
    x = 0
    y = 0
    for i in range(0, len(flat), 2):
        x += flat[i]
        y += flat[i + 1]
        ring.append([x / COORD_SCALE, y / COORD_SCALE])
    return ring


def encode_polygon_geometry(geom: dict[str, Any]) -> list[Any]:
    """Encodes a GeoJSON Polygon/MultiPolygon into compact integer form."""
    gtype = geom["type"]
    coords = geom["coordinates"]
    if gtype == "Polygon":
        return [0, [encode_ring(ring) for ring in coords]]
    if gtype == "MultiPolygon":
        return [1, [[encode_ring(ring) for ring in poly] for poly in coords]]
    raise ValueError(f"Unsupported polygon geometry type: {gtype!r}")


def decode_polygon_geometry(encoded: list[Any]) -> dict[str, Any]:
    """Decodes a compact integer geometry back to a GeoJSON geometry dict."""
    kind, data = encoded[0], encoded[1]
    if kind == 0:
        return {"type": "Polygon", "coordinates": [decode_ring(ring) for ring in data]}
    if kind == 1:
        return {
            "type": "MultiPolygon",
            "coordinates": [[decode_ring(ring) for ring in poly] for poly in data],
        }
    raise ValueError(f"Unsupported compact geometry kind: {kind!r}")


def encode_polygon_bundle(features: list[dict[str, Any]]) -> dict[str, Any]:
    """Encodes GeoJSON polygon features into a deduplicated CompactPolygonBundle."""
    geoms: list[list[Any]] = []
    geom_index: dict[str, int] = {}
    tuples: list[list[Any]] = []

    for feat in features:
        p = feat["properties"]
        enc_geom = encode_polygon_geometry(feat["geometry"])
        key = json.dumps(enc_geom, separators=(",", ":"))
        gidx = geom_index.get(key)
        if gidx is None:
            gidx = len(geoms)
            geom_index[key] = gidx
            geoms.append(enc_geom)

        name = p["n"]
        name_trad = p["nt"]
        name_trad_compact = "" if name_trad == name else name_trad
        tuples.append([
            feat["id"],
            p["id"],
            p["sid"],
            name,
            name_trad_compact,
            p["py"],
            p["t"],
            p["b"],
            p["e"],
            p["p"],
            p["cx"],
            p["cy"],
            gidx,
        ])

    return {"g": geoms, "f": tuples}


def decode_polygon_bundle(bundle: dict[str, Any]) -> dict[str, Any]:
    """Decodes a CompactPolygonBundle back to a GeoJSON FeatureCollection."""
    geoms = bundle["g"]
    decoded_geoms = [decode_polygon_geometry(g) for g in geoms]
    features: list[dict[str, Any]] = []
    for row in bundle["f"]:
        (
            feat_id,
            fid,
            sid,
            name,
            nt_compact,
            py,
            typ,
            beg,
            end,
            pres_loc,
            cx,
            cy,
            gidx,
        ) = row
        features.append({
            "type": "Feature",
            "id": feat_id,
            "properties": {
                "id": fid,
                "sid": sid,
                "n": name,
                "nt": nt_compact if nt_compact else name,
                "py": py,
                "t": typ,
                "b": beg,
                "e": end,
                "p": pres_loc,
                "cx": cx,
                "cy": cy,
            },
            "geometry": decoded_geoms[gidx],
        })
    return {"type": "FeatureCollection", "features": features}


def encode_point_tuple(feature: dict[str, Any]) -> list[Any]:
    """Encodes a GeoJSON Point feature into a 13-element CompactPointTuple."""
    p = feature["properties"]
    lon, lat = feature["geometry"]["coordinates"]
    name = p["n"]
    name_trad = p["nt"]
    name_trad_compact = "" if name_trad == name else name_trad
    return [
        p["id"],
        p["sid"],
        name,
        name_trad_compact,
        p["py"],
        p["t"],
        p["b"],
        p["e"],
        p["r"],
        p["s"],
        lon,
        lat,
        p["p"],
    ]


def sort_point_tuples(tuples: list[list[Any]]) -> list[list[Any]]:
    """Sorts CompactPointTuple rows by (presLoc[:6], name, beg) for better gzip."""
    return sorted(tuples, key=lambda r: (r[12][:6], r[2], r[6]))


def encode_point_tuples(features: list[dict[str, Any]]) -> list[list[Any]]:
    """Encodes and sorts GeoJSON Point features into CompactPointTuple[]."""
    return sort_point_tuples([encode_point_tuple(f) for f in features])


def decode_point_tuples_to_geojson(
    tuples: list[list[Any]], id_offset: int = 1
) -> dict[str, Any]:
    """Decodes CompactPointTuple[] back to a GeoJSON FeatureCollection."""
    features: list[dict[str, Any]] = []
    for i, row in enumerate(tuples):
        fid, sid, name, nt_compact, py, typ, beg, end, tier, sort_key, lon, lat, pres_loc = row
        features.append({
            "type": "Feature",
            "id": id_offset + i,
            "properties": {
                "id": fid,
                "sid": sid,
                "n": name,
                "nt": nt_compact if nt_compact else name,
                "py": py,
                "t": typ,
                "b": beg,
                "e": end,
                "r": tier,
                "s": sort_key,
                "p": pres_loc,
            },
            "geometry": {"type": "Point", "coordinates": [lon, lat]},
        })
    return {"type": "FeatureCollection", "features": features}


def decode_point_tuples_to_places(
    tuples: list[list[Any]], layer: str
) -> list[dict[str, Any]]:
    """Decodes CompactPointTuple[] back to HistoricalPlace/search_index dicts."""
    places: list[dict[str, Any]] = []
    for row in tuples:
        fid, sid, name, nt_compact, py, typ, beg, end, tier, _sort_key, lon, lat, pres_loc = row
        places.append({
            "id": fid,
            "sysId": sid,
            "name": name,
            "nameTrad": nt_compact if nt_compact else name,
            "namePy": py,
            "type": typ,
            "layer": layer,
            "beg": beg,
            "end": end,
            "tier": tier,
            "lon": lon,
            "lat": lat,
            "presLoc": pres_loc,
        })
    return places


def sort_town_tuples(rows: list[list[Any]]) -> list[list[Any]]:
    """Re-sorts TownTuple[] by (parent, presLoc, lon, lat) for better gzip."""
    return sorted(rows, key=lambda r: (r[6], r[7], r[4], r[5]))


def dump_compact_json(path: Path, obj: Any) -> int:
    """Writes minified UTF-8 JSON and returns its byte size."""
    payload = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    path.write_bytes(payload)
    return len(payload)


def write_optimized_outputs(
    out_dir: Path,
    pgn_features: list[dict[str, Any]],
    pref_features: list[dict[str, Any]],
    county_features: list[dict[str, Any]],
    towns_1820: list[list[Any]],
    towns_1911: list[list[Any]],
    report: dict[str, Any],
) -> None:
    """Writes all compact lossless CHGIS outputs into `out_dir`."""
    out_dir.mkdir(parents=True, exist_ok=True)

    pgn_1911 = [f for f in pgn_features if is_bootstrap_feature(f)]
    pgn_hist = [f for f in pgn_features if not is_bootstrap_feature(f)]
    pref_1911 = [f for f in pref_features if is_bootstrap_feature(f)]
    pref_hist = [f for f in pref_features if not is_bootstrap_feature(f)]

    bootstrap_payload = {
        "report": report,
        "pgn": encode_polygon_bundle(pgn_1911),
        "pref": encode_point_tuples(pref_1911),
    }

    outputs = [
        ("bootstrap_1911.json", bootstrap_payload),
        ("history_polygons.json", encode_polygon_bundle(pgn_hist)),
        ("history_pref_points.json", encode_point_tuples(pref_hist)),
        ("county_points.json", encode_point_tuples(county_features)),
        ("towns_1820.json", sort_town_tuples(towns_1820)),
        ("towns_1911.json", sort_town_tuples(towns_1911)),
        ("coverage_report.json", report),
    ]

    for filename, obj in outputs:
        path = out_dir / filename
        size = dump_compact_json(path, obj)
        print(f"Wrote {path} ({size / (1024 * 1024):.3f} MB, {size:,} B)")


def _assert_coords_close(actual: Any, expected: Any, tol: float, ctx: str) -> None:
    """Recursively asserts polygon coordinate arrays match within `tol`."""
    if isinstance(expected, (int, float)):
        if not isinstance(actual, (int, float)) or abs(actual - expected) > tol:
            raise AssertionError(f"Coord mismatch at {ctx}: actual={actual!r}, expected={expected!r}")
        return
    if len(actual) != len(expected):
        raise AssertionError(f"Coord length mismatch at {ctx}: {len(actual)} != {len(expected)}")
    for idx, (a, e) in enumerate(zip(actual, expected)):
        _assert_coords_close(a, e, tol, f"{ctx}[{idx}]")


def _file_sizes(path: Path) -> tuple[int, int]:
    raw = path.read_bytes()
    gz = gzip.compress(raw, compresslevel=9)
    return len(raw), len(gz)


def print_size_report(label: str, data_dir: Path, filenames: list[str]) -> tuple[int, int]:
    """Prints raw and gzip-9 byte sizes for `filenames` in `data_dir`."""
    total_raw = 0
    total_gz = 0
    print(f"\n=== {label} ===")
    for name in filenames:
        path = data_dir / name
        raw_sz, gz_sz = _file_sizes(path)
        total_raw += raw_sz
        total_gz += gz_sz
        print(
            f"  {name:<28} raw={raw_sz:>10,} B ({raw_sz / 1024 / 1024:.3f} MB)  "
            f"gz9={gz_sz:>9,} B ({gz_sz / 1024:.1f} KiB)"
        )
    print(
        f"  {'TOTAL':<28} raw={total_raw:>10,} B ({total_raw / 1024 / 1024:.3f} MB)  "
        f"gz9={total_gz:>9,} B ({total_gz / 1024 / 1024:.3f} MB)"
    )
    return total_raw, total_gz


def verify_against_originals(
    data_dir: Path,
    orig_pgn: list[dict[str, Any]],
    orig_pref: list[dict[str, Any]],
    orig_county: list[dict[str, Any]],
    orig_search: list[dict[str, Any]],
    orig_report: dict[str, Any],
    orig_towns_1820: list[list[Any]],
    orig_towns_1911: list[list[Any]],
) -> None:
    """Decodes every generated file from disk and asserts lossless equality."""
    print("\n=== VERIFYING OPTIMIZED OUTPUTS ===")

    bootstrap = json.loads((data_dir / "bootstrap_1911.json").read_text(encoding="utf-8"))
    hist_pgn_bundle = json.loads((data_dir / "history_polygons.json").read_text(encoding="utf-8"))
    hist_pref_tuples = json.loads((data_dir / "history_pref_points.json").read_text(encoding="utf-8"))
    county_tuples = json.loads((data_dir / "county_points.json").read_text(encoding="utf-8"))
    towns_1820 = json.loads((data_dir / "towns_1820.json").read_text(encoding="utf-8"))
    towns_1911 = json.loads((data_dir / "towns_1911.json").read_text(encoding="utf-8"))
    cov_report = json.loads((data_dir / "coverage_report.json").read_text(encoding="utf-8"))

    # Report check
    assert bootstrap["report"] == orig_report, "bootstrap.report mismatch vs original coverage_report.json"
    assert cov_report == orig_report, "coverage_report.json mismatch vs original"

    # Decode polygons
    dec_pgn_1911 = decode_polygon_bundle(bootstrap["pgn"])["features"]
    dec_pgn_hist = decode_polygon_bundle(hist_pgn_bundle)["features"]
    all_dec_pgn = dec_pgn_1911 + dec_pgn_hist

    # Assert exact polygon counts & partition
    assert len(dec_pgn_1911) == 394, f"Expected 394 bootstrap polygons, got {len(dec_pgn_1911)}"
    assert len(dec_pgn_hist) == 3533, f"Expected 3533 history polygons, got {len(dec_pgn_hist)}"
    assert len(all_dec_pgn) == 3927, f"Expected 3927 total polygons, got {len(all_dec_pgn)}"
    for f in dec_pgn_1911:
        assert is_bootstrap_feature(f), f"Non-1911 polygon in bootstrap: {f['properties']['id']}"
    for f in dec_pgn_hist:
        assert not is_bootstrap_feature(f), f"1911 polygon in history: {f['properties']['id']}"

    # Globally unique featIds 1..3927
    feat_ids = [f["id"] for f in all_dec_pgn]
    assert len(feat_ids) == len(set(feat_ids)), "Duplicate polygon featId detected"
    assert set(feat_ids) == set(range(1, 3928)), "Polygon featIds do not match 1..3927"

    # Exact polygon property & coord equality vs originals
    orig_pgn_by_feat_id = {f["id"]: f for f in orig_pgn}
    max_coord_err = 0.0
    for f in all_dec_pgn:
        orig_f = orig_pgn_by_feat_id[f["id"]]
        assert f["properties"] == orig_f["properties"], (
            f"Polygon properties mismatch for featId={f['id']}: {f['properties']} != {orig_f['properties']}"
        )
        assert f["geometry"]["type"] == orig_f["geometry"]["type"], (
            f"Polygon geometry type mismatch for featId={f['id']}"
        )
        _assert_coords_close(f["geometry"]["coordinates"], orig_f["geometry"]["coordinates"], COORD_TOL, f"pgn[{f['id']}]")

        # Track max error for summary
        def track_err(a: Any, e: Any) -> None:
            nonlocal max_coord_err
            if isinstance(e, (int, float)):
                max_coord_err = max(max_coord_err, abs(a - e))
            else:
                for aa, ee in zip(a, e):
                    track_err(aa, ee)

        track_err(f["geometry"]["coordinates"], orig_f["geometry"]["coordinates"])

    # Decode points
    dec_pref_1911_gj = decode_point_tuples_to_geojson(bootstrap["pref"], id_offset=1)["features"]
    dec_pref_hist_gj = decode_point_tuples_to_geojson(hist_pref_tuples, id_offset=len(dec_pref_1911_gj) + 1)["features"]
    dec_county_gj = decode_point_tuples_to_geojson(county_tuples, id_offset=1)["features"]

    assert len(dec_pref_1911_gj) == 941, f"Expected 941 bootstrap pref points, got {len(dec_pref_1911_gj)}"
    assert len(dec_pref_hist_gj) == 9137, f"Expected 9137 history pref points, got {len(dec_pref_hist_gj)}"
    assert len(dec_pref_1911_gj) + len(dec_pref_hist_gj) == 10078
    assert len(dec_county_gj) == 14086, f"Expected 14086 county points, got {len(dec_county_gj)}"

    for f in dec_pref_1911_gj:
        assert is_bootstrap_feature(f), f"Non-1911 pref point in bootstrap: {f['properties']['id']}"
    for f in dec_pref_hist_gj:
        assert not is_bootstrap_feature(f), f"1911 pref point in history: {f['properties']['id']}"

    # Exact point property & coordinate equality vs original GeoJSON
    orig_pref_by_id = {f["properties"]["id"]: f for f in orig_pref}
    dec_pref_all = dec_pref_1911_gj + dec_pref_hist_gj
    assert len({f["properties"]["id"] for f in dec_pref_all}) == len(orig_pref_by_id)
    for f in dec_pref_all:
        orig_f = orig_pref_by_id[f["properties"]["id"]]
        assert f["properties"] == orig_f["properties"], f"Pref props mismatch: {f['properties']['id']}"
        assert f["geometry"]["coordinates"] == orig_f["geometry"]["coordinates"], (
            f"Pref coord mismatch: {f['properties']['id']}"
        )

    orig_county_by_id = {f["properties"]["id"]: f for f in orig_county}
    assert len({f["properties"]["id"] for f in dec_county_gj}) == len(orig_county_by_id)
    for f in dec_county_gj:
        orig_f = orig_county_by_id[f["properties"]["id"]]
        assert f["properties"] == orig_f["properties"], f"County props mismatch: {f['properties']['id']}"
        assert f["geometry"]["coordinates"] == orig_f["geometry"]["coordinates"], (
            f"County coord mismatch: {f['properties']['id']}"
        )

    # Search index equality check (0 mismatches)
    dec_places = (
        decode_point_tuples_to_places(bootstrap["pref"], "prefecture")
        + decode_point_tuples_to_places(hist_pref_tuples, "prefecture")
        + decode_point_tuples_to_places(county_tuples, "county")
    )
    assert len(dec_places) == 24164, f"Expected 24164 search places, got {len(dec_places)}"
    assert len(orig_search) == 24164, f"Expected 24164 original search places, got {len(orig_search)}"

    orig_search_by_id = {r["id"]: r for r in orig_search}
    dec_search_by_id = {r["id"]: r for r in dec_places}
    assert set(orig_search_by_id.keys()) == set(dec_search_by_id.keys()), "Search index ID sets differ"
    search_mismatches = 0
    for pid, expected in orig_search_by_id.items():
        actual = dec_search_by_id[pid]
        if actual != expected:
            search_mismatches += 1
            if search_mismatches <= 5:
                print(f"  SEARCH MISMATCH {pid}: actual={actual} expected={expected}")
    assert search_mismatches == 0, f"Found {search_mismatches} search_index mismatches"

    # Verify point sorting invariant
    for label, rows in [
        ("bootstrap.pref", bootstrap["pref"]),
        ("history_pref_points", hist_pref_tuples),
        ("county_points", county_tuples),
    ]:
        keys = [(r[12][:6], r[2], r[6]) for r in rows]
        assert keys == sorted(keys), f"{label} is not sorted by (presLoc[:6], name, beg)"

    # Verify towns counts, sorting, exact set & multiset equality
    assert len(towns_1820) == 8657, f"Expected 8657 towns_1820, got {len(towns_1820)}"
    assert len(towns_1911) == 39930, f"Expected 39930 towns_1911, got {len(towns_1911)}"
    for label, rows, orig_rows in [
        ("towns_1820", towns_1820, orig_towns_1820),
        ("towns_1911", towns_1911, orig_towns_1911),
    ]:
        assert all(len(r) == 8 for r in rows), f"{label} contains non-8-element tuple"
        keys = [(r[6], r[7], r[4], r[5]) for r in rows]
        assert keys == sorted(keys), f"{label} is not sorted by (row[6], row[7], row[4], row[5])"
        orig_tuples = [tuple(r) for r in orig_rows]
        new_tuples = [tuple(r) for r in rows]
        assert set(orig_tuples) == set(new_tuples), f"{label} set equality failed"
        assert Counter(orig_tuples) == Counter(new_tuples), f"{label} multiset equality failed"

    print(
        f"PASS: polygons=3927 (394+3533), unique_geoms="
        f"({len(bootstrap['pgn']['g'])}+{len(hist_pgn_bundle['g'])}), "
        f"max_polygon_coord_err={max_coord_err:.2e} (tol={COORD_TOL:.0e})"
    )
    print("PASS: pref_points=10078 (941+9137), exact ID/props/coords equality")
    print("PASS: county_points=14086, exact ID/props/coords equality")
    print(f"PASS: search_places=24164, mismatches={search_mismatches}")
    print("PASS: towns_1820=8657, exact set/multiset equality & sorted")
    print("PASS: towns_1911=39930, exact set/multiset equality & sorted")
    print("PASS: coverage_report.json matches bootstrap_1911.json.report")


def verify_only(data_dir: Path) -> None:
    """Validates already-optimized files without requiring legacy source files."""
    print("=== VERIFY-ONLY (NO LEGACY FILES) ===")
    bootstrap = json.loads((data_dir / "bootstrap_1911.json").read_text(encoding="utf-8"))
    hist_pgn_bundle = json.loads((data_dir / "history_polygons.json").read_text(encoding="utf-8"))
    hist_pref_tuples = json.loads((data_dir / "history_pref_points.json").read_text(encoding="utf-8"))
    county_tuples = json.loads((data_dir / "county_points.json").read_text(encoding="utf-8"))
    towns_1820 = json.loads((data_dir / "towns_1820.json").read_text(encoding="utf-8"))
    towns_1911 = json.loads((data_dir / "towns_1911.json").read_text(encoding="utf-8"))
    cov_report = json.loads((data_dir / "coverage_report.json").read_text(encoding="utf-8"))

    assert bootstrap["report"] == cov_report
    dec_pgn_1911 = decode_polygon_bundle(bootstrap["pgn"])["features"]
    dec_pgn_hist = decode_polygon_bundle(hist_pgn_bundle)["features"]
    all_pgn = dec_pgn_1911 + dec_pgn_hist
    assert len(dec_pgn_1911) == 394
    assert len(dec_pgn_hist) == 3533
    assert set(f["id"] for f in all_pgn) == set(range(1, 3928))
    assert len(bootstrap["pref"]) == 941
    assert len(hist_pref_tuples) == 9137
    assert len(county_tuples) == 14086
    assert len(towns_1820) == 8657
    assert len(towns_1911) == 39930
    print(
        "PASS: counts OK — polygons=3927 (394+3533), pref=10078 (941+9137), "
        "county=14086, total_places=24164, towns_1820=8657, towns_1911=39930"
    )


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Pack legacy CHGIS GeoJSON/JSON files into compact lossless bundles."
    )
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=DEFAULT_DATA_DIR,
        help="Directory containing CHGIS JSON/GeoJSON assets (default: public/data)",
    )
    parser.add_argument(
        "--verify",
        action="store_true",
        help="Decode all outputs back and assert lossless equality vs legacy files.",
    )
    parser.add_argument(
        "--prune",
        action="store_true",
        help="Delete obsolete legacy files after --verify succeeds.",
    )
    parser.add_argument(
        "--verify-only",
        action="store_true",
        help="Verify already-optimized files on disk without reading legacy files.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    data_dir: Path = args.data_dir

    if args.prune and not args.verify:
        raise SystemExit("Refusing to --prune without --verify.")

    if args.verify_only:
        verify_only(data_dir)
        return

    legacy_names = [
        "county_points.geojson",
        "coverage_report.json",
        "pref_points.geojson",
        "pref_polygons.geojson",
        "search_index.json",
        "towns_1820.json",
        "towns_1911.json",
    ]
    missing = [n for n in legacy_names if not (data_dir / n).exists()]
    if missing:
        raise SystemExit(f"Missing legacy input files in {data_dir}: {missing}")

    print_size_report("BEFORE (legacy files)", data_dir, legacy_names)

    # Load all legacy inputs into memory before overwriting towns_*.json
    orig_pgn = json.loads((data_dir / "pref_polygons.geojson").read_text(encoding="utf-8"))["features"]
    orig_pref = json.loads((data_dir / "pref_points.geojson").read_text(encoding="utf-8"))["features"]
    orig_county = json.loads((data_dir / "county_points.geojson").read_text(encoding="utf-8"))["features"]
    orig_search = json.loads((data_dir / "search_index.json").read_text(encoding="utf-8"))
    orig_report = json.loads((data_dir / "coverage_report.json").read_text(encoding="utf-8"))
    orig_towns_1820 = json.loads((data_dir / "towns_1820.json").read_text(encoding="utf-8"))
    orig_towns_1911 = json.loads((data_dir / "towns_1911.json").read_text(encoding="utf-8"))

    print("\nWriting compact outputs...")
    write_optimized_outputs(
        data_dir,
        orig_pgn,
        orig_pref,
        orig_county,
        orig_towns_1820,
        orig_towns_1911,
        orig_report,
    )

    new_names = [
        "bootstrap_1911.json",
        "county_points.json",
        "coverage_report.json",
        "history_polygons.json",
        "history_pref_points.json",
        "towns_1820.json",
        "towns_1911.json",
    ]
    print_size_report("AFTER (compact files)", data_dir, new_names)

    if args.verify:
        verify_against_originals(
            data_dir,
            orig_pgn,
            orig_pref,
            orig_county,
            orig_search,
            orig_report,
            orig_towns_1820,
            orig_towns_1911,
        )

    if args.prune:
        print("\nRemoving obsolete legacy files...")
        for name in OBSOLETE_FILES:
            p = data_dir / name
            if p.exists():
                p.unlink()
                print(f"Deleted {p}")


if __name__ == "__main__":
    main()
