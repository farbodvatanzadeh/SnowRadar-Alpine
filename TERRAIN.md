# SnowRadar 2.0 • Cinematic Environment V3 and Dizin

## Terrain and provenance

The DEM is packaged locally in ui/terrain.json and embedded into index.html. This is a terrain visualization for planning, with no route guidance or live lift status. No basemap tiles, elevation lookups or other network calls are made by this module.

Source reviewed 2026-12-21. [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) by Mapzen, including NASA/USGS SRTM and possible gap filling from other global sources such as GMTED2010. Credit for GMTED2010 goes to the U.S. Geological Survey. See [source selection](https://github.com/tilezen/joerd/blob/master/docs/data-sources.md), [source attribution and licensing](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) and [SRTM archive](https://www.usgs.gov/centers/eros/science/usgs-eros-archive-digital-elevation-shuttle-radar-topography-mission-srtm-1). The global US government sources are public domain. The Skadi product combines datasets. Per-cell provenance and independent ground truth are unavailable. Keep credits with the application and check the regional terms again when adding other resorts.

[Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/) was also considered. The selected Skadi HGT tiles support a compact reproducible build directly in Node without a geospatial runtime or TIFF reader. No Copernicus data is included.

Download the original gzip files [N35E051](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N35/N35E051.hgt.gz) and [N36E051](https://s3.amazonaws.com/elevation-tiles-prod/skadi/N36/N36E051.hgt.gz) outside the project. Run `node tools/build-terrain.mjs <tile-directory>`. The tool verifies both SHA-256 digests before decompression. Then run `node tools/build-weather.mjs` and prepare a fresh build with `node prepare-release.mjs YYYYMMDD.N` if changing the release. Preserve the exact bytes of a prepared build.

| Site | Forecast anchor (lat, lon) | View toward | Anchor DEM m | Grid |
|---|---|---|---:|---|
| Tochal | 35.89, 51.41 | north | 3698 | 480 × 240 |
| Dizin | 36.03, 51.42 | south | 3140 | 480 × 320 |
| Darbandsar | 36.021309, 51.465815 | north | 2639 | 480 × 240 |

Source sampling is one arc second (roughly 25 × 31 m here). Bilinear local tangent-plane sampling at 45 m, 2 m height quantization, predictive residuals, deflate and base64 keep the data in the offline shell. Only the matching tile is decoded into a height texture. Width is 21.6 km. Dizin includes 3.6 km extra coverage to the north. The elevation anchor is a reference point, which may differ from the selected forecast or summit elevation. These are historical surface samples with no measured local error bound. Small features, rock detail, wind streaks, lighting, sky and snow material are synthesized. Relief is exaggerated by 1.32×. Perspective and camera heights are artistic. Exact site matching protects custom coordinates. Missing DEM, failed decoding or missing DecompressionStream uses the established procedural scene with a Persian disclosure. Missing WebGL 2 uses the existing static fallback. The interactive map needs both WebGL 2 and a decoded Dizin tile.

## Weather and GPU behavior

One WebGL 2 context and one weather state feed the sky, surface, particle pass and optional Dizin view. Date, latitude, longitude and UTC offset drive approximate solar altitude, with an equation-of-time adjustment. Screen position is stylized. The selected model, day, hour and resort determine the input. Existing codes, precipitation, wind, cloud cover, visibility and the selected warning level drive transitions. Depth and snowfall tint a visual coverage mask. If depth is absent an artistic snow material remains. Fog varies with height and flows across slopes. The map uses simpler shading for atmospheric attenuation, shadows and wind. Its relief is cached between changes, while carriers and projected snowfall update separately. No values are returned to forecast logic. A missing measurement never becomes an asserted observation.

Auto scales resolution with frame timings. Full and Ultra increase quality, with separate bounds for canvas pixels and mesh detail. The background reprojects a cached depth layer on scroll. Reduced motion stops continuous drift and carrier motion. Hidden documents suspend animation and an intersection observer gates map draws. The 3D terrain pass uses a separate target on the same context. Native projected station solids, support posts, tow sheaves, sagging cables and illustrative carriers use the identical terrain transform and a lightweight 2D overlay. Symbols are enlarged, with simplified heights and no terrain occlusion of labels or lines. Movement conveys no evidence of operation. Dense labels are culled at small scales and remain accessible by selection.

## Dizin reference audit

[Official page](https://dizinresort.com/map/) and the saved HTML were checked against the supplied JPG and three PNG layers. These are the supplied equivalents of the WebP names in the brief. The site credits rights to the Rozet group. No grant to republish that artwork was found. No site raster, logos, fonts, HTML or traced pixel coordinates ship here. The directory uses factual identifications in short Persian wording. Keep this work local pending owner clearance. Obtain permission for official material before any public reuse and confirm the directory and altitude rights before release.

| Official layer | Interpretation | Route numbers on the artwork |
|---|---|---|
| Main image | terrain, 26 numbered facilities, spot heights, landmarks and schematic perimeter | POI numbers are a separate namespace |
| 1, cable-car | gondolas, green | 1 Darreh, 2 Chalet, 4 Chaman, 5 summit |
| 2, cable-car-s | chairlifts, orange | 3 Chaman, 6 summit, 7 Sichal |
| 3, ski-man | surface tows, red, shown with lift supports and tow symbols | 2–8, no downhill runs inferred |

The repeated dashed outline is schematic. The interactive boundary uses OSM winter_sports way 632864202. Printed heights include Tochal 3964, Shahneshin 3900, Bazarak 3759 and Dizin 3710 m, plus 3653, 3618, 3267, 3280, 3470, 3403, 3225, 3015, 3105, 3011, 2831 and 2607 m. The app associates only four clearly adjacent printed heights with markers. They are map labels, without independent survey confirmation.

## Geographical cross-check and rights

[OSM snapshot query](https://api.openstreetmap.org/api/0.6/map.json?bbox=51.390,36.000,51.445,36.053), with [OpenSkiMap lift export](https://tiles.openskimap.org/geojson/lifts.geojson) as a consistency check. Both use OpenStreetMap, so their agreement is not an independent survey. No pixel positions were converted into geographic coordinates. [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The extracted and adapted geometry database ui/dizin.json is offered under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Keep visible attribution and provide the machine-readable derivative with applicable share-alike terms on public use. Confirm license obligations before distribution. Routes or structures can be out of date.

The four gondolas and three chairs are ordered by printed lift numbers 1 through 7. OSM way IDs in that order are 30064379, 30064386, 30064402, 632864213, 30064393, 30087978 and 30087983. The nine OSM surface ways are Chaman 632916837, Chalet 632916843, Doppelmayr I 632916847, Race 632916854, Doppelmayr II 632864216, Sichal 632916829, Gavazni 30064405, Beginners 632916812 and Villa 632916819. Both Doppelmayr ways are T-bars, the rest J-bars in this extract. The last two have no clear numbered counterpart. Red tow numbers cannot be unambiguously linked to individual OSM IDs. No tow number assignment is asserted.

| POI | Identification | Placement evidence |
|---:|---|---|
| 1 | Wooden cabins | Directory only |
| 2 | Ticket office | Directory only |
| 3 | Entrance hall | Directory only |
| 4 | Ski school | Directory only |
| 5 | Emergency post | Directory only |
| 6 | Darreh gondola base | Lower terminus 1 |
| 7 | Chalet gondola base | Lower terminus 2 |
| 8 | Chaman chair base | Lower terminus 3 |
| 9 | Chaman gondola base | Lower terminus 4 |
| 10 | Chaman café and VIP lounge | Directory only |
| 11 | Chaman chair top | Upper terminus 3 |
| 12 | Chaman gondola top | Upper terminus 4 |
| 13 | Chaman restaurant | Building 632864198, printed 3015 m |
| 14 | Chalet station | Official list repeats #7 as lower. Tentative upper terminus 2 based on drawing, unresolved |
| 15 | Summit gondola base | Lower terminus 5 |
| 16 | Summit chair base | Lower terminus 6 |
| 17 | Sichal chair base | Lower terminus 7 |
| 18 | Chalet restaurant | Building 632864208 |
| 19 | Snack bar | Building 632916834, tentative |
| 20 | Off-piste restaurant | Directory only |
| 21 | Darreh gondola top | Upper terminus 1, printed 3267 m |
| 22 | Upper parking entrance | Approximate parking area 30087919, gate unknown |
| 23 | Summit gondola top | Upper terminus 5, printed 3653 m |
| 24 | Summit chair top | Upper terminus 6 |
| 25 | Sichal chair top | Upper terminus 7, printed 3403 m |
| 26 | Sichal summit restaurant | Directory only |

Building and parking anchors are footprint vertices. The 18 plotted entries, including inferred matches, are approximate. The eight remaining entries can be selected in the directory without a false pin. Verify them and the Chalet discrepancy with the operator before any navigational use. Terrain and boundary are unsuitable for determining safe ski areas.

## Extending the map

The data registry in ui/resort-map.js is keyed by selected terrain ID. ui/dizin.json contains lat/lon pairs, typed ways, numbered anchors and the perimeter. The overlay shares the map transform in ui/alpine-renderer.js. For another resort supply a separately checked dataset and localize the directory, labels, endpoint pairs, orientation and camera framing per site. Dizin currently looks south. North-facing sites require the opposite signs for both local horizontal axes. Terrain alone does not enable a lift map.
