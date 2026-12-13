# SnowRadar 2.0 product audit

The recovery point is bd151e1 (build 20261202.16). Its HTML matches the release SHA-256. The local backup branch is backup/snowradar-20261202.16. Production and the previous development tip had identical trees at the start.

## Inventory and design decisions

| Area | Decision | Findings and implementation |
|---|---|---|
| Header, refresh, appearance, glass | REDESIGN | Two navigation bars and the form occupied most of a phone screen. The brand row now includes refresh, theme and glass. The credit and copyright remain in About and the footer. |
| Resort, elevation, lead time, forecast source | SIMPLIFY | Keep resort and three elevation buttons visible. Options opens the remaining controls, model help, exact fetch status, CSV export and custom elevation. The age control opens that same panel. |
| Daily overview, Ski Guide | MERGE | Place the ski window or adverse visibility label, four key readings, warning links and agreement alongside the selected forecast. The guide retains gusts, lift risk, interactive hours, tomorrow comparison, glossary and update time. Model agreement remains a descriptive index. |
| Daily forecast | REDESIGN | Scrollable strip on phones and tablets, parallel list on wide layouts. Temperature bands share the existing extrema scale. The fresh snow bar compares each available daily amount with the maximum in this forecast only. Its label is the actual amount. Missing values have no bar. |
| Weather scene | REDESIGN | A seeded canvas draws a stylized mountain range once. It is decorative terrain, unrelated to resort topography. The live sky uses the selected daily description and hourly phase. Limit simultaneous precipitation particles and pause offscreen motion. |
| Hours, periods and timeline | MERGE | The guide and full timeline share hour selection. Repeated hourly icons reference a small SVG library. The period table remains horizontally scrollable. The heatmap retains fixed bands, labels and direct warning navigation. |
| Wind, UV, snow accumulation, Powder Day and lift disruption | KEEP | Preserve original scales, compass, indices and warnings. Put secondary readings under weather details, style the specialist gauges and retain their original numerical sources. |
| Forecast trend and model charts | SIMPLIFY | The line chart and graphical comparison take priority. Secondary columns and raw model totals are available by disclosure. Sources retain error, partial and cache status. |
| Recommended days | REDESIGN | The existing top-ranked date links directly from the daily header. The simple navigation also opens rankings. The score continues to describe relative forecast suitability. |
| Visibility and fog | KEEP | Preserve the separate risk evaluator, model breakdown, warning thresholds, disagreement chart and operational notes. Emphasize the selected hour and make counts distinct from distance. |
| Intelligence, observations, calibration | KEEP | Keep the opt-in controls, site filters, diagnostics, observation downloads and scientific disclosures. Retain the Intelligence 1.1 subsystem label. The application version is 2.0. |
| History, personalization, settings, links, ownership | KEEP | Combined and source-specific history use the same local keys. Density, section order, folding, preferences, data sources and export handlers remain available. No database or preference migration is required. |
| Navigation | MERGE | One safe-area-aware bottom bar. The overview shortcut returns to the resort controls. Professional mode adds chart access. Links to UV and comparison are included where space permits. |
| Decorative and redundant elements | REMOVE | Removed the duplicate navigation container at runtime, redundant scene objects, obsolete hill artwork, repeated ski-window text, and old CSS for banners, icon masks, conflicting hero sizing, header motion and superseded themes. No distinct feature was deleted. |

## Architecture and limitations

The original application interleaves DOM output with forecast functions. Changing their source would invalidate the eleven script integrity locks. The release preserves them and moves existing controls after initialization. This leaves some startup cost for old DOM construction. Some legacy renderers still build folded content, and formatting still relies on DOM observers and Persian label matches. A complete extraction of the engine would require separate regression work.

The new UI modules live under ui/. The visibility build script embeds them together with the existing Intelligence, skier and formatting layers. The Pages workflow publishes only the self-contained runtime. No remote font, analytics, new service or additional weather request is needed. The test for the former whole-page visual checksum was updated to cover the audited 2.0 shell. The protected numerical scripts, control inventory, archived fixtures and original numerical locks are retained.

The review included the HTML and inline presentation layers, UI generators, test and regression fixtures, Intelligence modules and documentation, release metadata, offline worker and Pages workflow. Data collection and archives were assessed as protected boundaries. No production collection job or history migration ran.
