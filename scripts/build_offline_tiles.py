#!/usr/bin/env python3
"""Build offline Web Mercator (EPSG:3857) relief tiles from Natural Earth 10m raster.

Downloads the Public Domain (CC0) Natural Earth 10m Cross-Blended Hypsometric Tints
with Shaded Relief, Water & Drainages (HYP_LR_SR_W_DR.zip) into a cache directory
outside the git-tracked public assets, reprojects EPSG:4326 equirectangular imagery
into exact Web Mercator 256x256 XYZ slippy tiles using vectorized numpy bilinear
sampling, and encodes them as WebP under a strict disk-size budget.

Usage:
    uv run --with pillow --with numpy scripts/build_offline_tiles.py \
        --cache-dir /path/to/scratch
"""

from __future__ import annotations

import argparse
import math
import shutil
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None

NATURAL_EARTH_URL = (
    "https://naciscdn.org/naturalearth/10m/raster/HYP_LR_SR_W_DR.zip"
)
ZIP_FILENAME = "HYP_LR_SR_W_DR.zip"

# Exact offline tile coverage
GLOBAL_MAX_ZOOM = 3  # z=0..3: full globe (1 + 4 + 16 + 64 = 85 tiles)
REGION_MIN_ZOOM = 4
REGION_MAX_ZOOM = 6
REGION_BOUNDS = (55.0, 5.0, 150.0, 62.0)  # (min_lon, min_lat, max_lon, max_lat)

TILE_SIZE = 256
MAX_BUDGET_BYTES = 4_400_000  # strictly < 4.4 MB (decimal) and < 4.2 MiB (well under 5 MB)
QUALITY_CANDIDATES = (78, 74, 72, 68, 64, 60, 56, 52, 48)
EXPECTED_FONT_RANGES = (
    "0-255.pbf",
    "8192-8447.pbf",
    "12288-12543.pbf",
    "57344-57599.pbf",
    "65280-65535.pbf",
)


def repo_root() -> Path:
    return Path(__file__).resolve().parent.parent


def download_zip(url: str, dest: Path) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 0:
        print(f"Using cached zip: {dest} ({dest.stat().st_size:,} bytes)")
        return dest

    tmp = dest.with_suffix(dest.suffix + ".tmp")
    print(f"Downloading {url} -> {dest}")
    req = urllib.request.Request(url, headers={"User-Agent": "chgis-tile-builder/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=180) as resp, tmp.open("wb") as fh:
            shutil.copyfileobj(resp, fh, length=1024 * 1024)
    except Exception:
        if tmp.exists():
            tmp.unlink()
        raise
    tmp.replace(dest)
    print(f"Downloaded {dest.stat().st_size:,} bytes")
    return dest


def extract_raster(zip_path: Path, extract_dir: Path) -> tuple[Path, Path | None]:
    extract_dir.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path) as zf:
        names = zf.namelist()
        tif_names = [n for n in names if n.lower().endswith((".tif", ".tiff"))]
        if not tif_names:
            raise RuntimeError(f"No TIFF file found inside {zip_path}: {names}")
        tif_name = tif_names[0]
        tif_path = extract_dir / Path(tif_name).name
        if not tif_path.exists() or tif_path.stat().st_size == 0:
            print(f"Extracting {tif_name} -> {tif_path}")
            with zf.open(tif_name) as src, tif_path.open("wb") as dst:
                shutil.copyfileobj(src, dst, length=1024 * 1024)
        else:
            print(f"Using cached TIFF: {tif_path}")

        tfw_names = [n for n in names if n.lower().endswith(".tfw")]
        tfw_path: Path | None = None
        if tfw_names:
            tfw_name = tfw_names[0]
            tfw_path = extract_dir / Path(tfw_name).name
            if not tfw_path.exists():
                with zf.open(tfw_name) as src, tfw_path.open("wb") as dst:
                    shutil.copyfileobj(src, dst)
    return tif_path, tfw_path


def parse_world_file(tfw_path: Path | None, width: int, height: int) -> tuple[float, float, float, float]:
    """Return (west_lon, north_lat, px_lon_deg, px_lat_deg) for outer pixel edges."""
    if tfw_path is None or not tfw_path.exists():
        return -180.0, 90.0, 360.0 / width, 180.0 / height

    vals = [float(line.strip()) for line in tfw_path.read_text().splitlines() if line.strip()]
    if len(vals) < 6:
        raise ValueError(f"Unexpected world file format in {tfw_path}: {vals}")
    px_lon = vals[0]
    px_lat = abs(vals[3])
    # World file lines 5 & 6 are the CENTER of the upper-left pixel.
    west_edge = vals[4] - px_lon * 0.5
    north_edge = vals[5] + px_lat * 0.5
    print(
        f"World file ({tfw_path.name}): west={west_edge:.6f}, north={north_edge:.6f}, "
        f"dx={px_lon:.8f}, dy={px_lat:.8f}"
    )
    return west_edge, north_edge, px_lon, px_lat


def lon_to_tile_x(lon: float, z: int) -> int:
    n = 1 << z
    return int(math.floor((lon + 180.0) / 360.0 * n))


def lat_to_tile_y(lat: float, z: int) -> int:
    n = 1 << z
    lat_rad = math.radians(max(-85.05112878, min(85.05112878, lat)))
    return int(math.floor((1.0 - math.asinh(math.tan(lat_rad)) / math.pi) / 2.0 * n))


def tile_range_for_bounds(
    bounds: tuple[float, float, float, float], z: int
) -> tuple[int, int, int, int]:
    min_lon, min_lat, max_lon, max_lat = bounds
    n = 1 << z
    x_min = max(0, lon_to_tile_x(min_lon, z))
    x_max = min(n - 1, lon_to_tile_x(max_lon, z))
    y_min = max(0, lat_to_tile_y(max_lat, z))
    y_max = min(n - 1, lat_to_tile_y(min_lat, z))
    return x_min, x_max, y_min, y_max


def build_tile_coords_list() -> dict[int, list[tuple[int, int]]]:
    plan: dict[int, list[tuple[int, int]]] = {}
    for z in range(GLOBAL_MAX_ZOOM + 1):
        n = 1 << z
        plan[z] = [(x, y) for x in range(n) for y in range(n)]
    for z in range(REGION_MIN_ZOOM, REGION_MAX_ZOOM + 1):
        x_min, x_max, y_min, y_max = tile_range_for_bounds(REGION_BOUNDS, z)
        print(
            f"Zoom {z} bounds {REGION_BOUNDS}: "
            f"x=[{x_min}..{x_max}] ({x_max - x_min + 1}), "
            f"y=[{y_min}..{y_max}] ({y_max - y_min + 1}), "
            f"tiles={(x_max - x_min + 1) * (y_max - y_min + 1)}"
        )
        plan[z] = [
            (x, y)
            for x in range(x_min, x_max + 1)
            for y in range(y_min, y_max + 1)
        ]
    return plan


def build_mipmap_pyramid(img: Image.Image) -> list[np.ndarray]:
    """Create EPSG:4326 mipmap levels using high-quality downsampling to prevent aliasing."""
    levels: list[np.ndarray] = [np.asarray(img, dtype=np.uint8)]
    cur = img
    while min(cur.size) > 256:
        new_w = max(1, cur.width // 2)
        new_h = max(1, cur.height // 2)
        cur = cur.resize((new_w, new_h), Image.Resampling.LANCZOS)
        levels.append(np.asarray(cur, dtype=np.uint8))
    print("Mipmap pyramid shapes:", [arr.shape[:2] for arr in levels])
    return levels


def sample_tile_rgb(
    mips: list[np.ndarray],
    z: int,
    x: int,
    y: int,
    west_edge: float,
    north_edge: float,
) -> np.ndarray:
    """Reproject one 256x256 Web Mercator XYZ tile via vectorized numpy bilinear sampling."""
    n = 1 << z
    px = np.arange(TILE_SIZE, dtype=np.float64) + 0.5
    py = np.arange(TILE_SIZE, dtype=np.float64) + 0.5

    x_frac = (x + px / TILE_SIZE) / n  # shape (256,)
    y_frac = (y + py / TILE_SIZE) / n  # shape (256,)

    lons = x_frac * 360.0 - 180.0
    lats = np.degrees(np.arctan(np.sinh(np.pi * (1.0 - 2.0 * y_frac))))
    lats = np.clip(lats, -90.0, 90.0)

    # Choose the finest mip level whose horizontal pixel density is not much denser
    # than the output tile (avoids aliasing at z=0..4 while keeping z=6 native).
    world_tile_px = n * TILE_SIZE
    lat_mid = float(lats[TILE_SIZE // 2])
    cos_lat = max(0.15, math.cos(math.radians(lat_mid)))
    # Effective degrees per output pixel at tile center vs base raster
    base_w = mips[0].shape[1]
    ratio = (base_w / world_tile_px) * cos_lat
    mip_idx = 0
    if ratio > 1.25:
        mip_idx = min(len(mips) - 1, int(math.floor(math.log2(ratio))))
    src = mips[mip_idx]
    h, w, _ = src.shape

    # Map geographic coordinates to pixel indices in this mip level.
    # For global 360x180 coverage, wrapping modulo w eliminates the ±180° seam.
    # Using exact scale based on mip dimensions (360/w, 180/h) matches Natural Earth global rasters.
    sx = ((lons - west_edge) % 360.0) / 360.0 * w - 0.5
    sy = (north_edge - lats) / 180.0 * h - 0.5
    sy = np.clip(sy, 0.0, h - 1.0)

    sx_floor = np.floor(sx)
    wx = (sx - sx_floor).astype(np.float32)  # (256,)
    x0 = np.mod(sx_floor.astype(np.int64), w)
    x1 = np.mod(x0 + 1, w)

    sy_floor = np.floor(sy)
    wy = (sy - sy_floor).astype(np.float32)  # (256,)
    y0 = np.clip(sy_floor.astype(np.int64), 0, h - 1)
    y1 = np.clip(y0 + 1, 0, h - 1)

    # Bilinear interpolation across (256, 256, 3)
    top_left = src[y0[:, None], x0[None, :]].astype(np.float32)
    top_right = src[y0[:, None], x1[None, :]].astype(np.float32)
    bot_left = src[y1[:, None], x0[None, :]].astype(np.float32)
    bot_right = src[y1[:, None], x1[None, :]].astype(np.float32)

    wx3 = wx[None, :, None]
    wy3 = wy[:, None, None]

    top = top_left * (1.0 - wx3) + top_right * wx3
    bot = bot_left * (1.0 - wx3) + bot_right * wx3
    out = top * (1.0 - wy3) + bot * wy3
    return np.clip(np.rint(out), 0, 255).astype(np.uint8)


def render_all_tiles(
    mips: list[np.ndarray],
    plan: dict[int, list[tuple[int, int]]],
    west_edge: float,
    north_edge: float,
) -> list[tuple[int, int, int, Image.Image]]:
    tiles: list[tuple[int, int, int, Image.Image]] = []
    total = sum(len(coords) for coords in plan.values())
    print(f"Reprojecting {total} tiles across z=0..{REGION_MAX_ZOOM}...")
    for z in sorted(plan):
        for x, y in plan[z]:
            rgb = sample_tile_rgb(mips, z, x, y, west_edge, north_edge)
            tiles.append((z, x, y, Image.fromarray(rgb, mode="RGB")))
    return tiles


def write_tiles_webp(
    tiles: list[tuple[int, int, int, Image.Image]],
    out_dir: Path,
    quality: int,
) -> int:
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    total_bytes = 0
    for z, x, y, im in tiles:
        dest = out_dir / str(z) / str(x) / f"{y}.webp"
        dest.parent.mkdir(parents=True, exist_ok=True)
        im.save(dest, format="WEBP", quality=quality, method=6)
        total_bytes += dest.stat().st_size
    return total_bytes


def verify_tiles(out_dir: Path, plan: dict[int, list[tuple[int, int]]]) -> int:
    print("=== Verifying WebP tiles ===")
    total_bytes = 0
    total_files = 0
    for z in sorted(plan):
        expected = len(plan[z])
        z_dir = out_dir / str(z)
        found_files = sorted(z_dir.rglob("*.webp")) if z_dir.exists() else []
        if len(found_files) != expected:
            raise AssertionError(
                f"Zoom {z}: expected {expected} tiles, found {len(found_files)}"
            )
        z_bytes = 0
        for p in found_files:
            data = p.read_bytes()
            if len(data) < 32:
                raise AssertionError(f"Tile too small / empty: {p} ({len(data)} bytes)")
            if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
                raise AssertionError(f"Invalid WebP header: {p} ({data[:12]!r})")
            with Image.open(p) as im:
                if im.size != (TILE_SIZE, TILE_SIZE):
                    raise AssertionError(f"Unexpected tile size {im.size} for {p}")
            z_bytes += len(data)
        total_bytes += z_bytes
        total_files += len(found_files)
        print(f"  z={z}: {len(found_files):3d} tiles, {z_bytes:>9,} bytes ({z_bytes / 1_000_000:.3f} MB)")

    extra_files = [p for p in out_dir.rglob("*") if p.is_file() and p.suffix != ".webp"]
    if extra_files:
        raise AssertionError(f"Unexpected non-WebP files in {out_dir}: {extra_files}")

    all_webp = list(out_dir.rglob("*.webp"))
    if len(all_webp) != total_files:
        raise AssertionError(
            f"Total tile count mismatch: {len(all_webp)} vs expected {total_files}"
        )

    print(
        f"Total: {total_files} tiles, {total_bytes:,} bytes "
        f"({total_bytes / 1_000_000:.3f} MB / {total_bytes / (1024 * 1024):.3f} MiB)"
    )
    if total_bytes >= 4_500_000:
        raise AssertionError(f"Total size {total_bytes:,} bytes exceeds 4.5 MB limit")
    return total_bytes


def verify_fonts(fonts_dir: Path) -> None:
    print("=== Verifying Noto Sans Regular font PBFs ===")
    if not fonts_dir.exists():
        print(f"  (skipping: {fonts_dir} not found)")
        return
    for name in EXPECTED_FONT_RANGES:
        p = fonts_dir / name
        if not p.exists():
            raise AssertionError(f"Missing font PBF: {p}")
        data = p.read_bytes()
        if len(data) == 0:
            raise AssertionError(f"Empty font PBF: {p}")
        if data[:2] == b"\x1f\x8b":
            raise AssertionError(f"Font PBF is gzip-compressed (1f 8b): {p}")
        if data.lstrip()[:1] == b"<":
            raise AssertionError(f"Font PBF looks like HTML error page: {p}")
        if data[0] != 0x0A:
            raise AssertionError(
                f"Font PBF does not start with protobuf field 1 (0x0a): {p} ({data[:8].hex()})"
            )
        print(f"  {name}: {len(data):,} bytes, first8={data[:8].hex(' ')}, valid_raw_pbf=True")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--cache-dir",
        type=Path,
        default=Path(tempfile.gettempdir()) / "chgis_naturalearth_cache",
        help="Directory outside repo to cache downloaded zip and extracted TIFF.",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=repo_root() / "public" / "tiles" / "relief",
        help="Output directory for generated XYZ WebP tiles.",
    )
    parser.add_argument(
        "--fonts-dir",
        type=Path,
        default=repo_root() / "public" / "fonts" / "Noto Sans Regular",
        help="Directory containing Noto Sans Regular .pbf glyph files to verify.",
    )
    parser.add_argument(
        "--max-bytes",
        type=int,
        default=MAX_BUDGET_BYTES,
        help="Maximum allowed total disk size in bytes for generated tiles.",
    )
    args = parser.parse_args()

    zip_path = download_zip(NATURAL_EARTH_URL, args.cache_dir / ZIP_FILENAME)
    tif_path, tfw_path = extract_raster(zip_path, args.cache_dir / "extracted")

    with Image.open(tif_path) as raw_img:
        rgb_img = raw_img.convert("RGB")
        width, height = rgb_img.size
        print(f"Loaded raster: {width}x{height} ({raw_img.mode} -> RGB)")
        west_edge, north_edge, _, _ = parse_world_file(tfw_path, width, height)
        mips = build_mipmap_pyramid(rgb_img)

    plan = build_tile_coords_list()
    tiles = render_all_tiles(mips, plan, west_edge, north_edge)

    chosen_quality: int | None = None
    final_bytes = 0
    for q in QUALITY_CANDIDATES:
        size = write_tiles_webp(tiles, args.out_dir, q)
        print(f"Encoded WebP quality={q} method=6 -> {size:,} bytes ({size / 1_000_000:.3f} MB)")
        chosen_quality = q
        final_bytes = size
        if size <= args.max_bytes:
            break

    if chosen_quality is None or final_bytes > args.max_bytes:
        raise RuntimeError(
            f"Could not fit tiles under {args.max_bytes:,} bytes (best was {final_bytes:,})"
        )

    print(f"Selected WebP quality={chosen_quality} (method=6)")
    verify_tiles(args.out_dir, plan)
    verify_fonts(args.fonts_dir)
    return 0


if __name__ == "__main__":
    sys.exit(main())
