# 历代州县地名志 · CHGIS Visualization

An interactive web atlas for exploring Chinese historical administrative divisions, seat locations, and place names from **221 BCE to 1911 CE** (Qin through late Qing), built with React, TypeScript, Tailwind CSS, and MapLibre GL using **Harvard–Fudan CHGIS v6** datasets.

**Live Demo**: https://xinpzhan.github.io/chgis_visualization/

## Features

- **Borderless Natural Terrain Basemap**: Renders Esri World Physical and World Hillshade tiles without modern administrative boundaries to avoid anachronistic border confusion.
- **Continuous Timeline (221 BCE – 1911 CE)**: Scrub any year across 2,132 years, enter a specific year directly (e.g. `前221`, `-210`, `742`), or quick-jump across 16 dynastic presets.
- **Multi-Scale Historical Layers**:
  - **Prefecture / Commandery polygons & seats** (`府 / 州 / 郡 / 都护府`), tiered so capitals and major historical hubs remain legible at overview zoom.
  - **County-level seats** (`县 / 厅 / 旗 / 宗`) revealed smoothly as you zoom in (`zoom ≥ 7.0`).
  - **1820 & 1911 Village/Town micro-points** (`村镇`, 48,587 records) loaded lazily on demand and displayed at close zoom (`zoom ≥ 9.0`).
- **Instant Full-Text Search**: Search by Simplified/Traditional Chinese historical name, Hanyu Pinyin, or contemporary location notes (e.g. `长安`, `临安`, `西安`).
- **Same-Site Historical Evolution**: Inspect a place's lifespan, administrative lineage, contemporary location, OpenStreetMap link, and earlier/later names at the same coordinates.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS 4, Lucide Icons
- **Mapping**: MapLibre GL JS 5 (GPU-filtered GeoJSON layers & dynamic lazy sources)
- **Data Pipeline**: Python 3 (`pyshp`, `pyproj`, `shapely`)

## Project Structure

```text
├── public/data/                 # Preprocessed web-ready GeoJSON, search index & coverage report
├── scripts/
│   ├── prepare_data.py          # CHGIS v6 shapefile + TGAZ preprocessing pipeline
│   └── requirements.txt         # Python dependencies for data regeneration
├── src/
│   ├── App.tsx                  # Root layout & state orchestration
│   ├── types.ts                 # Shared TypeScript interfaces
│   ├── components/
│   │   ├── HistoricalMap.tsx    # MapLibre canvas, interactions & overlays
│   │   ├── SearchBox.tsx        # Historical + modern place search dropdown
│   │   ├── PlaceDetailCard.tsx  # Selected place details & same-site history
│   │   ├── TimelineBar.tsx      # Year slider, input & dynasty quick-jump chips
│   │   └── AboutModal.tsx       # Data sources, coverage stats & disclaimer modal
│   ├── data/
│   │   ├── dynasties.ts         # Dynasty definitions & year parsing/formatting helpers
│   │   └── townsStore.ts        # Lazy loader & cache for 1820/1911 town micro-points
│   ├── map/
│   │   ├── mapConfig.ts         # Basemap style, zoom thresholds & filter builders
│   │   ├── mapLayers.ts         # GeoJSON source/layer registration & state updates
│   │   └── mapFeatureMapper.ts  # MapLibre feature-to-domain object mappers
│   └── utils/
│       └── placeSearch.ts       # Ranking, search matching & proximity history lookup
├── index.html
├── package.json
└── vite.config.ts
```

## Getting Started

The preprocessed datasets in `public/data/` are included so the web application runs immediately after cloning.

```bash
# Install dependencies
npm install

# Start the development server
npm run dev

# Type-check and build for production
npm run build

# Preview the production build locally
npm run preview
```

## Optional: Regenerating Data from CHGIS Raw Archives

If you want to rebuild `public/data/` from the original CHGIS v6 archives:

1. Place the Harvard Dataverse CHGIS v6 zipped shapefiles in `data/raw/` (e.g. `v6_time_pref_pgn_utf_wgs84.zip`, `v6_time_pref_pts_utf_wgs84.zip`, `v6_time_cnty_pts_utf_wgs84.zip`, `v6_1820_pref_pgn_utf.zip`, `v6_1911_pref_pgn_utf.zip`).
2. Optionally place the CHGIS TGAZ JSON archive in `data/tgaz/` or pass `--tgaz-dir /path/to/tgaz` (or set `CHGIS_TGAZ_DIR`).
3. Install Python dependencies and run the script:

```bash
pip install -r scripts/requirements.txt
python3 scripts/prepare_data.py --raw-dir data/raw --tgaz-dir data/tgaz --out-dir public/data
```

## Data Attribution & Disclaimer

- **Historical Gazetteer & Administrative Boundaries**: [China Historical GIS (CHGIS v6)](https://sites.fas.harvard.edu/~chgis/) by Harvard University and Fudan University, licensed under **CC BY-NC 4.0**.
- **Terrain Basemap**: Esri World Physical & Esri World Hillshade.
- **Academic Disclaimer**: This project is an academic reference and visualization tool for historical place names and administrative seats. Polygon boundaries and seat coordinates are derived from third-party historical datasets and are simplified/illustrative in nature; they do not represent official maps, administrative standards, or assertions regarding historical or contemporary national borders or territorial sovereignty.
