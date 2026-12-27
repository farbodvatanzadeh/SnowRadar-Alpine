# SnowRadar Intelligence 1.1 development progress

## Checkpoint: complete — implementation, validation and package ready

- Branch: `feature/intelligence-1.1-visibility`; based on production merge `162dad1`.
- Original production and Intelligence 1.0 files inspected. No forecast-engine edits.
- Public archive downloaded to ignored `state/visibility-audit/`; checksum verified.
- Evidence saved in `intelligence/incidents/`. No fresh weather requests made.
- Exact archived combined minimum: 3126.6667 m at 2026-12-01 14:00 Asia/Tehran.
  Same-hour ICON 3320 m, UKMO 120 m, GFS 5940 m. ICON minimum 240 m occurs at 15:00.
  Separate minima are not simultaneous; their mean is not the combined daily minimum.
- Best Match excluded from independent mean; unavailable models excluded, not zero.
- Closure time and user's exact device/cache snapshot remain unverified. Archive
  retrieval was approximately 08:15 Tehran time; operational report is qualitative.
- Current resume inspection: only incident evidence files are new; risk engine/UI
  implementation had not yet been written. Do not repeat archive downloads.

## Completed implementation

- Pure shared `visibility-core.js` + Node adapter; hourly UTC matching, independent
  min/max/median/counts, separate Best Match, experimental severe warning.
- Explicitly unavailable optional atmospheric variables; datum-aware cloud-base
  comparison, exploratory coincident moisture/obscuration fog indicators.
- Main Liquid Glass visibility card, hour selector, individual models, hourly risks.
- Intelligence details, scrollable hourly comparison, disagreement chart, atmospheric
  availability and qualitative operational-history table. No new browser requests.
- Separate append-only operational ledger/table, CLI import, scheduled collector
  seeding, archive analysis and per-site JSON integration. No observation/training join.
- Original 38 tests passed; first 13 new visibility/incident/history tests passed.
- All 12 production 1.0 scripts locked byte-for-byte; one new read-only UI adapter.

## Completed validation

- 56 automated tests pass (38 existing + 18 new); 29 JS sources pass syntax checks.
- All 12 production 1.0 inline scripts and original 71 static control/section tags
  preserved; model config, engine modules, archive publisher and workflows unchanged.
- Read-only real archive replay confirms all 24 combined visibility hours exactly.
- Separate archive copy: 72 snapshots, 0 observations, 64 attempts, 1 run unchanged;
  one operational report added in a separate table. No numerical training cases.
- Mobile site shards measured ~364–369 KB, index ~2.3 KB; no new weather fetches.
- New UI interaction/cache/history tests pass. Real-device/browser validation remains
  explicitly unperformed; see `intelligence/docs/VALIDATION_1.1.txt`.
- Final prepared build: `20261201.6`, app v0.10.3, Intelligence 1.1.
- Incident, architecture/deployment and validation reports written. Source changes
  remain uncommitted on the feature branch; nothing pushed or published.

## Delivery complete

- Consolidated `outputs/SnowRadar_Intelligence_1.1` package assembled.
- All 56 tests pass again from the package directory.
- ZIP includes deployment files, modules, workflows, tests, reports and evidence;
  a SHA-256 manifest verifies individual files. No database or credentials included.
- Remaining release checks (physical devices and approved deployment) are documented,
  not misrepresented as completed. No push or publication performed.

## Protection and delivery

- Preserve original scripts, API configs, historical DB files and collection schedule.
- No push, merge, or publication during remaining work. Local edits only.
- Final deliverables go under the workspace `outputs` directory.
- Update this file at each completed implementation/validation milestone.

## Minor UI refinement complete — build 20261201.8

- Visibility card now follows Intelligence, immediately before the footer.
- Native collapsed-by-default section reuses shared persistence and animations.
- All 13 production scripts unchanged; calculations/data/workflows untouched.
- 61 regression tests and 31 source syntax checks passed.
- Details: intelligence/docs/VALIDATION_UI_20261201.8.txt.
- Local delivery only; nothing pushed or published.

- Saved custom dashboard order migrated once, moving only visibility to the end.

2026-12-02 — Skier interface branch started from production cc08387. Editing presentation and saved layout only.
Completed skier interface build 20261202.3. All 63 tests passed. Headless Edge smoke check and device limitations are documented in intelligence/docs/SKIER_VIEW_VALIDATION.txt.

2026-12-02 — Final skier UI started from cc08387 successor 40f6017. Reusing the existing hourly visibility evaluation.
Final integration complete. Build 20261202.6 passed 63 regression tests and production-versus-final Edge fixture comparisons at widths 390 and 1000. See intelligence/docs/FINAL_UI_VALIDATION.txt.
Smart skier branch started from production 63ad55e. Adding a local presentation layer and viewport checks.

Smart Skier build 20261202.8 complete on feature/smart-skier-experience. 63 regression tests and 5 responsive Edge viewport comparisons passed. Validation: intelligence/docs/SMART_VALIDATION.txt. Local delivery only.
2026-12-13 · 2.0 audit complete. Verified main bd151e1, SHA-256 578574fbf4593e2e0d5b5feb3b5a1c0c5ceeae3b30b4658adc642769bc49b832. Recovery branch backup/snowradar-20261202.16. Work on feature/snowradar-2. Keep all distinct tools. Consolidate duplicate navigation, redundant scene and conflicting legacy styling.
SnowRadar 2.0 candidate 20261213.3 complete. 71 tests passed, both browser regressions and seven-width review complete. Audit and release instructions under intelligence/docs/SNOWRADAR_2_*. Review assets in sibling SnowRadar-2-review folder. Await owner approval for publication.

## 2026-12-17 · SnowRadar 2.0 weather graphics · 20261217.7

Local review candidate on `feature/weather-3d-engine`, based on `6b4fb32`.
Local main and GitHub main matched at inspection. Production metadata was
`20261215.7`. All work remains uncommitted. No publication or deployment.

### Implementation

The selected forecast hour, coordinates and elevation drive one WebGL scene.
Solar elevation is approximate and independent of theme. The daily cards keep
the approved skiing-window summary. The background uses a GLSL volume sampled
from a packed noise texture, indexed 3D terrain, the existing ridge art and
depth-scaled Canvas particles. The terrain is illustrative, without surveyed
resort geometry. Cloud opacity, fog and precipitation intensity are visual
choices only. Concurrent rain and snow produce mixed artwork. Freezing rain
uses the rain artwork. No new forecast request or numerical output.

Native WebGL keeps the renderer small without a third-party runtime. A Node
ray tracer renders geometry into shared transparent PNG layers. CSS animates
the layers, without creating per-icon contexts. The gallery shows 13 variants.
The appearance menu saves Auto, Battery Saver or Full 3D under
`snowradar-graphics-v1`. Auto limits repeated strip motion and adjusts sky
resolution. Battery Saver and reduced motion render still frames. The approved
CSS sky remains available when WebGL is unavailable. Runtime graphics are
embedded in the verified app shell for offline use.

### Changed files

- `index.html`, `ui/approved.js`, `ui/ski.js` integrate hourly and peer artwork.
- `ui/weather-engine.js`, `ui/weather-engine.css`, `ui/weather-icons.json`
  contain rendering code, styles and generated layers.
- `tools/render-weather-icons.mjs`, `tools/build-weather.mjs` generate and embed
  artwork and produce `weather-gallery.html`.
- `tools/preview.mjs`, `tools/review.mjs`, `tools/weather.test.mjs` support review.
- `sw.js`, `version.json`, `update.html` carry release metadata.
- `DEVELOPMENT_PROGRESS.md` records this handoff.

### Validation and performance

82 tests passed, including all 79 original tests unchanged. The separate Edge
review passed. Synthetic provider fixtures exercised Simple and Professional,
the ski views, day and hour changes, graphics settings, reduced motion,
WebGL disabled, simulated context loss and restoration, local service worker
control and offline reload with cached data. The review used widths 320, 390,
428, 768 and 1280 CSS pixels. Seven normal model calls were intercepted at
startup. No live weather requests were needed for the review. The calculation
fixtures, release integrity and update tests passed. Rebuilding the graphics
preserved the exact HTML SHA-256 digest
`61fd0f6abf6e35ad8be2df104ce554d434ba09580978f2a0a7171d84e0bf82f8`.

| Headless Edge at 428 × 926 | Production | Auto | Auto snow |
| --- | ---: | ---: | ---: |
| HTML bytes | 515353 | 601311 | 601311 |
| gzip bytes | 223743 | 279870 | 279870 |
| Main thread task time / elapsed | 5.9% | 12.5% | 14.0% |
| JS heap after sample, decimal MB | 2.15 | 2.30 | 2.65 |
| Browser animation callbacks / s | 144 | 144 | 144 |

Two-second samples on desktop NVIDIA RTX 2080 via ANGLE. Browser callback
rate measures scheduling availability. The engine draws precipitation at up to
about 30 Hz and updates steady cloud cover more slowly. Auto used a 342 px
drawing buffer width at 428 CSS pixels, Battery Saver 171 and Full 3D 428 at
DPR 1. Samples vary with workload and garbage collection. GPU utilization,
VRAM, battery drain and sustained thermal behavior remain unmeasured.
No physical iPhone, Android or Safari testing. Verify these and the live
upgrade path before release approval. No production update was attempted.

### Continue on another computer

Start with a clean clone at `6b4fb32` and create the local feature branch.
Extract the handoff ZIP over that clean checkout. The ZIP contains changed
files only. Verify `git status` before editing. Use Node 24 from the repository
root. Run `node tools/preview.mjs` and visit `http://localhost:4173/` or
`/weather-gallery.html`. Run `node --test intelligence/tests/*.test.mjs tools/weather.test.mjs`
and, with the preview running, `node tools/review.mjs`. Set `SNOWRADAR_BROWSER`
to a Chromium executable if Edge is unavailable. Review screenshots go into
the sibling SnowRadar-3D-review folder.

After artwork changes run `node tools/render-weather-icons.mjs`. Run
`node tools/build-weather.mjs` after graphics changes. This updates the marked
graphics regions only. Keep the existing UI source mirrors in sync with their
inline counterparts. After further HTML edits use `node prepare-release.mjs YYYYMMDD.N`
with a fresh build number and repeat tests. Await owner approval for Git and
release actions.

## 2026-12-17 · Cinematic weather · SnowRadar 2.0 build 20261217.10

Local review candidate on `feature/weather-3d-engine`, based on `6b4fb32`.
This replaces the graphics and measurements in the preceding checkpoint.
The branch is local, with no commit, push, merge or deployment.

### What changed

- In the existing appearance menu, choose Ultra 3D for the most detailed
  desktop rendering. Auto is the default and adjusts resolution to frame
  timing. Full 3D increases the render budget. Battery Saver draws on demand.
  The existing graphics preference key and reduced-motion behavior are retained.
- `ui/alpine-renderer.js` uses one WebGL 2 context with custom GLSL. Direct
  WebGL allows separate render targets and update rates without a scene graph
  or a Three.js runtime. Terrain is generated locally from warped ridges.
  Ultra uses a 3072 × 2304 height map, a perspective grid with up to 1250
  depth rows, surface normals, slope-based snow and rock, microfacet
  reflections, ambient occlusion and light rays sampled against the terrain.
- Sky rendering includes approximate atmospheric scattering and extinction,
  up to 48 samples per cloud ray, directional self-shadowing and twilight.
  The compositor applies distance fog, drifting cloud shadows, tone mapping
  and dithering. GPU point sprites model wind, fall speed and depth. The
  terrain and sky are cached independently of precipitation. If WebGL 2
  fails, the original lightweight sky remains available.
- `ui/weather-engine.js` reads the selected model, coordinates, elevation,
  date and hour. The renderer uses illustrative terrain and approximate solar
  angles. It does not reconstruct the actual resort or simulate weather physics.
  The UI theme is independent of the forecast lighting.
- `tools/render-weather-icons.mjs` generates shared transparent layers with
  volumetric cloud integration, shadow rays, textured sun and moon, snow
  crystals and droplets. Layer motion is animated at runtime. The icons use
  pre-rendered 3D artwork to avoid per-icon WebGL contexts.
- Four visual passes addressed overly steep spires, snow coverage, midday
  contrast, cloud sampling, sunlight, nighttime framing and caption readability.
  The review uses synthetic forecasts. Terrain and sunset captures hide the UI
  for inspection. The other captures show the integrated interface.

### Files and handoff

The changed-file ZIP includes `index.html`, `version.json`, `update.html`,
`sw.js`, `DEVELOPMENT_PROGRESS.md`, `weather-gallery.html`, the UI files
`ui/alpine-renderer.js`, `ui/weather-engine.js`, `ui/weather-engine.css`,
`ui/weather-icons.json`, `ui/approved.js`, `ui/ski.js` and the tools
`tools/build-weather.mjs`, `tools/render-weather-icons.mjs`, `tools/preview.mjs`,
`tools/review.mjs` and `tools/weather.test.mjs`.

On another computer, create the feature branch from a clean checkout of
`6b4fb32` and extract the changed files over it. Use Node 24. From the root,
run `node tools/preview.mjs` and visit `http://localhost:4173/`. The standalone
icon gallery is at `/weather-gallery.html`. Run
`node --test intelligence/tests/*.test.mjs tools/weather.test.mjs` and, with
the preview running, `node tools/review.mjs`. Set `SNOWRADAR_BROWSER` if needed.
The review writes to the sibling SnowRadar-Cinema folder. After source edits
regenerate icons if applicable, run `node tools/build-weather.mjs` and prepare
a new build with `node prepare-release.mjs YYYYMMDD.N`. Repeat validation.
Keep Git and release actions pending owner approval.

### Verification

82 tests passed, including all 79 original tests without edits. These cover
forecast fixtures, Ski Experience, update guards, tamper rejection and offline
operation. The worker diff contains only the build and digest. No added weather
API calls. SHA-256 of the shipped HTML for this candidate is
`91cbfa0363707df50a074713fdab5a4395cdf5e3a298e76ac5347ec1e5a7b8f6`.
The shell grew from 515,353 to 640,402 bytes, or 223,743 to 307,136 gzip bytes.

The separate Edge browser review passed. It exercised the forecast strip
and main scene, all four quality settings, reduced motion, theme changes,
WebGL loss and restoration, the no-WebGL fallback and an offline reload
under service worker control. Width checks included 320, 390, 428, 768,
1280 and 1920 CSS pixels.

### Snowfall performance

Headless Edge on Windows, ANGLE D3D11, GeForce RTX 2080. The comparison
uses the same synthetic snowfall selection in the production HTML from
`6b4fb32` and this candidate. The phone viewport uses desktop hardware
at device scale 1. Samples ran for four seconds each after settling.

| Viewport and mode | Scene draws/s | Sky draws/s | Main thread busy | JS heap MB | GPU median |
| --- | ---: | ---: | ---: | ---: | ---: |
| 428 × 926 baseline | — | — | 16.5% | 2.55 | 11% |
| 428 × 926 Auto | 29.0 | 5.7 | 14.0% | 2.76 | 13% |
| 1920 × 1080 baseline | — | — | 8.4% | 2.56 | 8% |
| 1920 × 1080 Auto | 29.0 | 6.0 | 14.5% | 2.85 | 10% |
| 1920 × 1080 Full 3D | 47.9 | 12.0 | 21.6% | 2.76 | 20% |
| 1920 × 1080 Ultra 3D | 48.1 | 24.2 | 20.4% | 2.79 | 33% |

Draw rates count WebGL submissions. Displayed FPS can differ. The baseline
uses CSS. No terrain redraws occurred during steady snowfall. Battery Saver
also stopped scene draws when idle. At 1080p the measured Auto, Full and
Ultra backing widths were 1687, 1920 and 2592 pixels respectively.

Main thread time and JS heap come from browser performance metrics.
GPU utilization was sampled every 500 ms with nvidia-smi and includes
all desktop activity. The samples cannot isolate app VRAM or establish
sustained performance, power use or a reliable speedup.

### Remaining validation

Physical iPhone Safari and Android testing is still needed for high-DPI
rendering, sustained frame pacing, memory pressure, battery and thermal
behavior. Review the visuals with the owner before any release action.

## 2026-12-17 · Final UI refinements · 2.0 build 20261217.13

Local branch `feature/final-ui-refinements` starts at verified origin/main
`8dc8b2a`. GitHub Pages and the baseline agreed on build 20261217.10 and
its HTML digest. No commit, push, merge or deployment.

- Graphics now offers Auto, Full 3D and Ultra 3D. Legacy Battery Saver
  preferences migrate to Auto. Adaptive scaling, reduced motion, context
  recovery and the lightweight sky remain available.
- The appearance slider covers 0–100% in 5% increments. Glass tint and blur
  reach zero at 100%. Text shadows support contrast. Active controls and
  the settings popover retain contrast. The UI layer stores values above
  80% with a companion preference to survive the original shell's startup
  clamp without changing the audited shell or update code.
- The UV panel reuses the existing 3D sun. Its segmented dial follows the
  original peak marker. A monotone curve and shaded bands use the original
  hourly sample positions, retaining data gaps and the 3/6/8/11 breakpoints.
  Calculations, recommendations, request paths and languages are unchanged.
- Sources are in `ui/weather-engine.js`, `ui/weather-engine.css` and
  `ui/alpine-renderer.js`. Rebuild with `node tools/build-weather.mjs`
  for index.html and weather-gallery.html. Release markers are in index.html,
  version.json, sw.js and update.html. Candidate HTML SHA-256 is
  `5f02c501962eb48428d2e3eddef751cf7e607a46c4bfebfc8f10065ed14bc057`.

All 82 tests passed with `node --test intelligence/tests/*.test.mjs tools/weather.test.mjs`.
Run `node tools/preview.mjs` and `node tools/review.mjs` separately from
the suite. One concurrent browser run hit the Ski test timeout. Both its
isolated rerun and the full suite passed. Browser checks use intercepted
fixtures on desktop Edge with emulated mobile viewports. No physical
phone or live update rollout was tested.

Edge review passed graphics migration and all three modes, all 21 slider
positions, zero panel alpha and blur at 100%, reload and offline persistence,
WebGL recovery and fallback. Both 390 and 1280 px previews matched all 24
UV readings and peak 7.4. The fixture retained seven forecast requests.
Only three screenshots are saved by default. Owner review remains pending.

## 2026-12-17 · Dashboard optimization · 2.0 build 20261217.17

Local feature/dashboard-optimization from origin/main 209ce86. Production
20261217.13 matched the remote manifest and baseline HTML digest. All changes
remain uncommitted pending owner approval.

- The daily outlook, timeline, skiing guide, UV and recommended days remain
  available. The guide's nested today/tomorrow comparison starts closed.
  The daily summary explains existing model agreement in Persian and links
  to the original breakdown. It does not estimate a probability of accuracy.
- Conditions focus on lift disruption and loss of visibility in snow.
  The technical values remain expandable. Existing fog and whiteout
  warnings link to details even when the detailed panels are hidden.
- Uncustomized dashboards hide periods, the compact table, trends, model
  comparisons, source status, both revision histories and standalone
  confidence, visibility and Intelligence. Settings opens from navigation.
  Personalization can pin these sections. Reset restores the new defaults.
  Existing hidden lists and orders are retained because past preferences
  cannot distinguish every explicit opt-in. Previously opened sections
  are honored during first migration where fold state exists.
- Optional snow notes use only the existing enabled Intelligence cache.
  They require a matching site, elevation and future forecast hour, data
  under eight hours old and an experimental probability or distinct model
  range. No data load or learning operation is triggered.

Files changed include ui/dashboard.js, ui/dashboard.css, tools/build-weather.mjs,
tools/review.mjs, index.html, version.json, update.html, sw.js and this log.
The HTML SHA-256 is
`7752f2a304ee02065404fb1b30b9fc50980bc05d51d55f66a909bf1b02999439`.
Excluding the two new UI blocks and build labels, the HTML matches
209ce86 byte for byte. The worker changed only in release metadata.

Node 24 verification passed all 82 tests with
`node --test intelligence/tests/*.test.mjs tools/weather.test.mjs`.
With `node tools/preview.mjs` running, run `node tools/review.mjs`
separately. Edge passed personalization, restore/reset, warning drill-down,
cached snow context, graphics, UV, fallback, offline reload and seven
fixture requests with no increase. A separate legacy-layout check preserved
custom order and hidden choices. Mobile widths were emulated on desktop.
No live Intelligence deployment, physical phone or production rollout tested.

To continue elsewhere, transfer the uncommitted files over 209ce86.
Rebuild with `node tools/build-weather.mjs`, then use
`node prepare-release.mjs YYYYMMDD.N` with a fresh ID after HTML changes.
Repeat both validations before review. No Git publication or deployment
without owner approval.

## 2026-12-21 • Cinematic Environment V3 and Dizin map

Local feature/cinematic-environment-v3 from verified origin/main 5e2fb7fc1060931c7410686c55f512c7a1838e75, production 20261217.17. Candidate 20261221.7, SHA-256 c6d3f99a920117da78c901b8687f7a032da3fcba04f9850548e6ccec25d12136. No commit, push or deployment.

Added offline Skadi DEMs for Tochal, Dizin and Darbandsar, procedural fallback, weather-driven snow, fog, cloud shade, lighting, scroll parallax and adaptive glass contrast. The Dizin map is in Mountain only. It shares the context and weather state, with 16 OSM lift ways and 26 directory entries. Eight lack coordinates. See TERRAIN.md for reproduction, map key, attribution, ambiguous anchors and rights still requiring clearance. Do not redistribute resort artwork.

Node 24 ran 85/85 tests including three new terrain checks. Edge review, render-final and custom interactive, touch, offline and recovery checks passed. The old render-smart-edge harness expects #compare immediately visible in Professional mode. Production reproduces that failure because the panel is now opt-in. No assertions or dashboard defaults changed. The 168-hour Dizin comparison matched. Physical iOS, Android, live provider and public update deployment remain untested.

Evidence and screenshots are in ../SnowRadar-V3/Delivery. Preview the shell from ../SnowRadar-V3/Preview with node "../../Snow Radar/tools/preview.mjs" on 127.0.0.1 port 4173. Run node --test intelligence/tests/*.test.mjs tools/*.test.mjs and node tools/review.mjs from project root. Keep the candidate files together. Rebuild only after editing sources and use a fresh release ID. Owner approval is pending.

## 2026-12-21 • Live location • 20261221.10

Uncommitted on feature/cinematic-environment-v3, baseline 3a83651 / 20261221.7. Remote main d0b250c had the same baseline release digest. New HTML SHA-256 f2d4961ad85905479b647bad376ca021e8a6b393e3db3b258f9cdb211af2a7bd. Preview and release hashes verified. No push or deployment.

Added ui/location.js and tools/location.test.mjs. The Mountain atlas uses the original DEM sampler orientation for Dizin, Tochal and Darbandsar, with opt-in local position, uncertainty, reported device values and optional follow. Dizin has an approximate ring. Other resorts show terrain without perimeter claims. Use http://localhost:4187/ for the local PWA preview.

All 89 Node tests, render-final and isolated graphics review passed. Graphics startup was timing-sensitive under concurrent load. Legacy render-smart-edge still fails the known comparison-panel expectation. Simulated Edge permission, site changes, weak and out-of-range fixes, stop and offline reload passed. Physical GPS, Safari, installed iPhone PWA, Android and battery remain unverified. Review ../SnowRadar-GPS/VALIDATION.md and GPS-*.jpg. Owner approval pending.

## 2026-12-22 • Slope sun exposure • 20261222.2

Local feature/slope-sun-exposure from origin/main a5e62c6 (20261221.10). Candidate SHA-256 95981590e6e9e91432aa27b71278b590f1923555fde0b92549f895e569b68367. No commit or publication.

Mountain → آفتاب و سایه on all three DEMs. Optional analytical layer shares the map shader, geographic orientation and forecast timeline. ui/sun-exposure.js removes vertical exaggeration for shadow rays, caches 90 m masks and provides approximate aspect summaries. Distant occluders beyond the DEM and actual cloud attenuation are excluded. No new network calls or forecast changes.

92 Node checks passed plus Edge graphics, render-final, touch-sized timeline, lift controls, simulated GPS and cached offline checks. Legacy render-smart-edge retains the known opt-in comparison panel failure. Physical phones and slope observations remain untested. See ../SnowRadar-Sun/VALIDATION.md and Screenshots. Use http://localhost:4173/ with the matching Preview folder. Approval pending.

## 2026-12-22 • Wind exposure • 20261222.4

Local feature/wind-exposure from verified origin/main 62be000 (20261222.2). SHA-256 ecea33d1df5d7611c921a6ffbb3ca8e7c0f1fab682520711cf30838e93f89212. No commit or publication.

Mountain → باد روی دامنه‌ها. Optional relative terrain exposure and forecast-direction arrows on Dizin, Tochal and Darbandsar. Uses the existing DEM, timeline and renderer. No measured local wind, calibrated safety prediction or additional provider calls. Wind and sun colors are mutually exclusive.

96 Node tests passed. Edge graphics, render-final, wind, lift, sun, simulated GPS and cached offline checks passed. Legacy render-smart-edge still fails the known comparison visibility check. Physical phones and field accuracy unverified. See ../SnowRadar-Wind/VALIDATION.md, Screenshots and http://localhost:4193/. Approval pending.

## 2026-12-22 • Freezing level • 20261222.6

Local feature/freezing-level from verified origin/main cb44bfb, Wind build 20261222.4. SHA-256 1d7297ccd81679467a1ccbf1843e6b20ff8ee31321ccdd82313d14a5b8ee5370. No commit or publication.

Mountain → تراز صفر درجه. ui/freezing-level.js reads selected and cached elevations via the ski view. Exact-hour piecewise linear forecasts support inversions and zero intervals. No level from one sample, no extrapolation and no new weather requests. GLSL displays only supported elevation ranges. This is an air temperature estimate, not a snow or ice boundary.

102 Node tests and graphics, render-final and interactive Edge fixtures passed, including three resorts, GPS, Sun, Wind and offline reload. Identical hourly forecast hashes. Legacy render-smart-edge retains the known opt-in comparison visibility failure. No physical phones or field measurements tested. See ../SnowRadar-Freeze/VALIDATION.md and Screenshots. Preview http://localhost:4196/. Owner approval pending.

## 2026-12-26 • Advanced Mountain Toolkit • 20261226.3

Local feature/advanced-mountain-toolkit from synchronized origin/main c84b7ff (20261222.6). No commit, push, merge or deployment. HTML SHA-256 683b630a9beecbdc8b660cd377645af7c9e5cea5ca6cfcfcfd4d33413f7b0170.

- Mountain → ابزارهای کوهستان contains Sun (point horizon and trajectory), Wind, Freezing Level, multi-point measurement, interactive elevation profile and route availability. Uses the existing atlas camera and 45 m terrain. Horizon timing samples every two minutes and excludes cloud attenuation and obstructions beyond the DEM.
- Smart Ski Route is unavailable for all three resorts pending verified connected trail geometry and reliable operation confirmations. Only synthetic graph tests. No inferred routes.
- Settings → مدیریت آفلاین پیست‌ها stores per-resort checksummed forecast snapshots and original timestamps separately from the verified shared shell. No additional normal-use fetches. Browser eviction and offline GPS remain device-dependent.
- 107/107 Node tests, Chrome graphics, direct-launch Edge final visibility, interactive Edge fixtures, offline recovery, simulated GPS, WebGL restoration, expiry/reconnection and worker upgrade passed. Identical hourly forecast hashes. Legacy Edge dump-DOM required direct launch. Smart Skier 320 px Professional comparison assertion produced the identical failure on HEAD. No physical device testing.
- Local http://localhost:4173/ and ../SnowRadar-Toolkit/VALIDATION.md with screenshots, performance, scripts and logs. Review only.

## 2026-12-26 • Dynamic Snow Materials • 20261226.5

Local feature/dynamic-snow-materials from synchronized origin/main ed24a8c (Advanced Mountain Toolkit). No commit, push, merge or deployment. HTML SHA-256 ff2c9d96e7a2ecad9dcbed9723f7b0e76404869a23bd1ed0996fe645211597b9.

- Existing WebGL 2 background and atlas share seven blended material appearances for Dizin, Tochal and Darbandsar. Forecast-only cues, cached freezing profiles, wind-facing relief, slope lighting and approximate horizon shadows are illustrative. No new texture, data service, forecast logic or weather requests.
- 113/113 Node tests passed. Chrome graphics and offline, simulated Edge scenarios, GPS, toolkit recovery and direct-launch visibility passed. Legacy Smart Skier 320 px Professional comparison failure matches the previous build. Hourly output digest identical. No physical phone tests. Wider-view GPU redraw median rose from 0.757 to 1.208 ms during the selected-hour transition.
- Local http://localhost:4188/ and ../SnowRadar-Snow/VALIDATION.md, Screenshots.html, LIVE_SKI_GROUP.md. Cloudflare Workers + Durable Objects Free is a conditional technical candidate only. No Iran eligibility or VPN-free reliability confirmation. No group backend, credentials, subscription or sharing code created.


## 2026-12-26 — Live Ski Group V1 — 20261226.8

Continued Astra's uncommitted feature/live-ski-group at verified baseline
2f45bd35835fc0260bb69a1e562f0a94f7acd5f0 (origin/main). Preserved all 14
original changed/untracked files. No reset, branch switch, commit, push,
merge or deployment. Candidate SHA-256
061450f82da6dd7b68d5de1e1c2904d60e443565eb96db0146f4b33991b4e086.

- Local HTTPS/WSS five-member group, one-use invites, authenticated membership,
  opt-in foreground sharing and expiry retained. No persistent location history.
- Fixed offline shell installation: Chrome deferred the fourth asset until
  its request timeout when earlier response bodies remained unread.
  Sequential fetch + clone body drain now completes before cache writes.
  Previous integrity checks and cache isolation retained.
- 127/127 Node checks, 3/3 real WSS transport checks, five isolated simulated
  browsers (including 320 px), and full Chrome offline/three-resort/GPS/WebGL
  regression passed. Baseline/candidate hourly digest identical; 7 normal
  requests on offline reconnect. Group made no new weather fetches. Smart
  Skier default comparison visibility change from Astra preserved.
- Production Pages checked live: 20261226.5, no group code or WSS endpoint.
  Candidate activates group only on exact https://localhost:4199 top-level.
- Final review: ../SnowRadar-Group/Build-20261226.8/VALIDATION.md,
  CLOUDFLARE_SETUP.md, START_PREVIEW.cmd, test scripts/logs and screenshots.
  Local https://localhost:4199/ verified. No physical device or Iranian
  eligibility/connectivity proof; Cloudflare adapter/setup remains gated.
  No external endpoint enabled. Owner approval pending.


## 2026-12-26 — Cloudflare Live Ski Group integration (source stage 20261226.9)

Integrated the validated .9 Cloudflare adapter in backend/cloudflare on
feature/live-ski-group. HEAD remains 2f45bd35835fc0260bb69a1e562f0a94f7acd5f0.
All 22 baseline files matched exact bytes before appending this entry.
Root build 20261226.8 and hash 061450f82da6dd7b68d5de1e1c2904d60e443565eb96db0146f4b33991b4e086 unchanged.
No commit, push, merge, deployment, account or billing action.

- Dedicated Worker/DO source, pinned Wrangler 4.177.0 package lock, protocol,
  transport and browser tests plus gated setup docs. Runtime, node_modules,
  generated shell, TLS certificate/key, temporary databases, logs and test
  screenshots remain external; backend .gitignore and Pages shell allowlist
  prevent inclusion. Original .9 stage remains separate at localhost:4201.
- Integrated local-only runtime localhost:4202 generates 20261226.10,
  HTML SHA-256 eef62b4a4f32db90fd3c3b16c920ba6950b80c01622cd3dc82e865ba0597216d.
  Only exact loopback origin and generated build labels differ; original
  protocol and all production source remain unchanged.
- 127/127 root and 17/17 backend automated tests passed; five Chrome
  contexts, full Chrome forecast/offline/3-resort/GPS/WebGL checks and Edge
  offline smoke passed. Real 30s unauth/60s fix expiry, reload invalidation,
  SQLite internal metadata only, identical baseline/candidate forecast digest.
- See backend/cloudflare/README.md and docs/INTEGRATION_VALIDATION.md,
  docs/CLOUDFLARE_SETUP.md. Runtime evidence outside repo. Production live
  GET confirms build .5, group disabled. Physical mobile, actual Iran service
  eligibility/connectivity and hosted privacy/cost remain unverified; approval
  required before any release action.


## 2026-12-27 — GPS privacy teardown fix (local integration)

Created local branch fix/gps-privacy-teardown from latest main
fe26ece8a0b7cc588af6d991f5024d606798703c. The previous
feature/live-ski-group branch and its work remain intact. Copied the five
byte-validated files from the isolated gps-privacy-stage review into this
checkout; no commit, push, merge, or deployment.

- Atlas teardown now calls group.pause() before stopping GPS. The browser
  regression uses synthetic coordinates and verifies a synchronous pause
  message plus the peer receiving share:false and fix:null before the next
  one-second UI tick.
- Rebuilt the embedded local shell. Root version remains 20261226.8 for this
  review, with HTML SHA-256
  134471e83634ebe89698ef9afedad3dae82109a5fa4ff5635df150f5114fa974;
  version.json and sw.js match its exact bytes. The external localhost:4202
  preview generated build 20261226.10 with HTML SHA-256
  36aa670361ea2c33d06c7e1b85daa689bf0bf428e9dad367471ef472fbbd1d69.
  Assign a fresh build identifier and regenerate release metadata before any
  future production deployment; the reused .8 marker is local-review-only.
- 127/127 core tests, 17/17 backend tests, and the five-context synthetic GPS
  browser suite including the new teardown subtest passed. The first backend
  transport run encountered a local Wrangler SQLite path error in a long
  external runtime path; a shorter isolated runtime passed all tests.
- The embedded HTML differs from main only at the teardown call; forecast
  engine, dashboard, and Intelligence sources are unchanged. The production
  origin guard is unchanged and the Pages workflow still stages only shell
  assets. Live Ski Group remains disabled on the public origin.


## 2026-12-27 - GPS teardown release candidate 20261227.1

Release validation: PASS (local candidate; owner approval required to publish).
Initial checkout was clean on fix/gps-privacy-teardown at local commit
8fb649cd80061f5e1bc4486813483a41389e767b (GPS privacy teardown). Base main
fe26ece8a0b7cc588af6d991f5024d606798703c was confirmed against remote refs.
No 20261227.1 or 20261227.2 use was found in the inspected repository history,
refs/tags or local build folders; live Pages metadata remained 20261226.8.

- Prepared SnowRadar 2.0 candidate 20261227.1 with the existing release tool.
  HTML SHA-256: f3d892231218b64b862e474814527df4a9040632e12e92e410c432b3e2c85afd.
  index.html build label, version.json, sw.js BUILD/HTML_HASH, cache namespace
  and update.html recovery target match. HTML is identical to committed GPS
  fix except the build identifiers. publishedAt records preparation, not a
  deployment. Production cache: snowradar-shell-v1:%2FSnowRadar-Alpine%2F:20261227.1.
- Updated pinned adapter setup/test identifiers for this candidate; reserved
  20261227.2 for a separate LOCAL-ONLY Cloudflare-compatible runtime at
  E:/FARBOD BACK UP/snow radar/SR-27; HTTPS/WSS localhost:4202 only.
  Local-stage HTML SHA-256: 565db650d7d6efd6677aacbffa83afb338229d3f484e0a23bc88df6fed67f943.
  Copied existing pinned dependencies; no account, login, remote mode or
  billing. Original runtime/validation evidence preserved.
- 127/127 core and 17/17 backend tests passed (0 failures/skips). Root hash,
  fail-closed public origin guard, nine-file Pages allowlist, invitation,
  five-person consent, real 30s unauthenticated/60s stale-fix alarm, room
  isolation, authorization and cache integrity verified.
- Browser suites: 2/2 five-context Chrome tests including synchronous GPS
  revocation, 1/1 full Chrome toolkit forecast/offline/GPS, and 1/1 Edge
  service-worker/cache smoke passed. Toolkit initially hit Node's 1 MiB
  git-show output limit; raised only its test harness maxBuffer to 16 MiB
  and reran successfully. Forecast fixture digest before/after identical:
  9068bae83b910a5ba8fae45bc0294800c712ac4fe2ec76c8680382371ed6b854.
  Three resort offline snapshots, simulated GPS, 7 ordinary requests on
  reconnect, no browser errors in the completed harnesses.
- Additional Worker reload regression passed: old socket closed, resume
  token/invitation rejected, no position restored; external Worker restored
  byte-for-byte, preview responding, then stopped (port 4202 closed).
- Forecast, Intelligence, UI source including committed GPS fix, Worker
  protocol/source and GitHub workflow unchanged relative to HEAD. No
  certificates, secrets, location data, logs, database or dependencies added
  to Git. Browser test evidence is external, under SR-27/evidence.
- Production is not changed: Live Ski Group disabled on public origin.
  No commit, push, merge, or deployment during this release-preparation step.
  The candidate metadata, version pins, test harness and this report remain
  uncommitted for review. Actual Iranian HTTPS/WSS, eligibility, mobile
  testing and hosted operation remain unverified; NO-GO for activating group.
