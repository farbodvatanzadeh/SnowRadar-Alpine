# SnowRadar 2.0 · release candidate 20261213.3

Prepared locally on feature/snowradar-2 from main bd151e1. No push, merge or publication. The release preserves the existing SnowRadar-Alpine Pages path, app identity and data keys.

## Validation

71 Node tests passed with no failures or skips. This includes all original test cases and three new product tests. The previous visual shell snapshot was deliberately refreshed for the new CSS, markup cleanup and version. The eleven original script hashes and the original controls inventory are still checked. The numerical regressions compare hourly ensembles, summaries, ski rankings, model agreement, missing data and fallback behavior with frozen outputs. The historical replay exercises the archived Tochal visibility case. Tests use disposable databases.

The existing render-smart-edge and render-final-edge suites both passed. The former compares the current UI with its historical reference at five widths. It exercises warning links, hourly selection, source selection, visibility values and heatmap, Persian number isolation, temperatures, wind labels and saved display mode. The latter covers the original visibility integration at 390 and 1000 pixels.

In a separate browser test, production 20261202.16 was opened with generated seven-day data, Best Match, a custom 3500 m elevation, Professional mode, compact density and a folded Ski Guide. Reloading 2.0 with weather fetches forced offline retained those settings, all seven cached sources and days, and the displayed -11.0 °C / -4.0 °C range. In an empty isolated browser profile without network data the temperature was an em dash, with zero day cards. The updater and worker tests use simulated responses to exercise SHA-256 checks, failed installs, offline shell recovery, cache cleanup scope, partial deployment and reload guards.

The new browser review used Windows Edge in a temporary profile with touch emulation through 768 pixels and Android user-agent emulation at 430 pixels. The two themes were captured at every width. The Auto setting, Simple/Professional transition, settings link, glass popup, chart and navigation targets, day selection, snow background, saved density, daily card fit and page overflow were checked. No duplicate DOM IDs or visible buttons and selects lacking text, title or accessible label were found in the sampled state. This is a limited accessibility check. Screenshots use deterministic synthetic forecasts and are not actual ski reports. The hero is an original illustration, not an image of the selected mountain.

## Performance comparison

The same local seven-day forecast fixture and headless browser were used for each build. Measurements are a snapshot around 1.1 seconds after navigation, with one run per width. The counts include active transitions. Layout and style counts are browser diagnostics, not frame times. Guide offsets are CSS pixels from the top of the document. Arrows run from production to 2.0.

| Width | Elements | Running animations | Layout passes | Style recalculations | Ski Guide offset |
|---:|---:|---:|---:|---:|---:|
| 320 | 2976 → 2877 | 44 → 8 | 41 → 13 | 43 → 44 | 2398 → 722 |
| 375 | 2983 → 2884 | 27 → 8 | 58 → 14 | 62 → 56 | 2302 → 722 |
| 390 | 2990 → 2891 | 40 → 8 | 57 → 14 | 58 → 63 | 2268 → 722 |
| 430 | 2997 → 2898 | 27 → 8 | 60 → 14 | 60 → 65 | 2244 → 722 |
| 768 | 3004 → 2905 | 27 → 8 | 59 → 16 | 60 → 61 | 2237 → 704 |
| 1000 | 3004 → 2905 | 153 → 8 | 48 → 15 | 53 → 64 | 1921 → 704 |
| 1440 | 3004 → 2905 | 153 → 8 | 55 → 14 | 57 → 67 | 1918 → 704 |

The HTML decreased from 313,758 to 273,717 bytes (12.8%). Both versions made seven simulated provider requests per initial load. Navigation and UI changes in the review made zero additional weather requests. No page overflow was detected at any width. The 2.0 build produced fewer layouts and running animations, with higher style-recalculation counts at six widths. Small local samples do not establish device battery life or network load time.

## Remaining limitations

No physical iPhone, iOS Home Screen installation, native WebKit, Android hardware, assistive technology session, production API, production history write, live six-hour collection or hosted update was exercised. The Intelligence checks use fixtures. A live Pages deployment requires owner approval. Numerical tests cover archived and generated cases, not every possible weather input. Some previous renderers still generate contents for closed panels.

## Build and verification

Run the following from the Git checkout with Node 24. The Edge runners require Windows Edge and the repository's historical commits.

```sh
node --test intelligence/tests/*.test.mjs
node intelligence/tests/render-smart-edge.mjs
node intelligence/tests/render-final-edge.mjs
```

The packaged HTML is already prepared. After a later source edit, rebuild with node intelligence/build-dashboard.mjs if the Intelligence dashboard changed, then node intelligence/build-visibility.mjs and node prepare-release.mjs YYYYMMDD.N using a fresh, higher build. Rerun tests and keep all generated shell files together. The HTML SHA-256 for this candidate is 3d329716739d55b753dd257176bf55e1fc873684bf86378da7cd7f0b3584c109.

## Deployment after owner approval

1. Review the local feature branch and compare against the current main. Preserve any subsequent production changes. If another build has gone live, prepare a higher build and rerun validation.
2. With approval, push the branch to the existing repository. Open a pull request to main. Check the Intelligence validation workflow and review the diff before approving the merge.
3. Confirm Pages uses GitHub Actions and the repository variable SNOWRADAR_PAGES_ENABLED is true. Merge only with approval. The existing Pages workflow stages index.html, sw.js, version.json, update.html, manifest.webmanifest, the three PNG icons and .nojekyll together. Keep the validation folder and archive outside the published site.
4. Verify https://farbodvatanzadeh.github.io/SnowRadar-Alpine/ and version.json. Verify the served HTML SHA-256, header version, normal Safari reload, Home Screen launch, a cached offline reload and saved selections. The existing update.html route provides manual recovery. Check the six-hour collection separately.

## Rollback after owner approval

Create a rollback branch from the deployed main. Revert the release commit or merge through Git, preserving later unrelated work. Restore the previous release's source and generated files from bd151e1 if necessary. Use the previous version manifest as the base and run node prepare-release.mjs with a new, higher build ID so installed clients can detect the rollback. Run the tests on that branch, review the four synchronized shell files, and deploy through the same approved pull request process. Do not reset main, wipe browser storage, restore historical databases or rewrite archive branches.
