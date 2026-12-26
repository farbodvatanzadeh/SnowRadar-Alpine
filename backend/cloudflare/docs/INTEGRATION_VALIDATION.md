# SnowRadar Live Ski Group V1 — repository integration validation

**Date:** 2026-12-26  
**Branch:** feature/live-ski-group  
**HEAD:** 2f45bd35835fc0260bb69a1e562f0a94f7acd5f0 (uncommitted work preserved)  
**Validated source stage:** 20261226.9, Wrangler 4.177.0  
**Root shell:** 20261226.8, SHA-256
061450f82da6dd7b68d5de1e1c2904d60e443565eb96db0146f4b33991b4e086  
**Integrated-generated local preview only:** 20261226.10, SHA-256
eef62b4a4f32db90fd3c3b16c920ba6950b80c01622cd3dc82e865ba0597216d

## Integration scope

The actual validated Worker/Durable Object implementation, protocol, minimal
non-personal resort terrain bounds, pinned package.json/package-lock.json,
repeatable local preparation/runner/reload and backend/browser tests are in
backend/cloudflare, with setup instructions and a defensive .gitignore.
Source stage protocol, dependencies and config are retained. The sole Worker
behavioral/environment adjustment is the exact local origin localhost:4202
rather than localhost:4201, so that the original .9 prototype remains available.
The generated integrated local shell gets its own release marker/hash; only the
port gate and build labels differ from the root .8 shell.

A new external runtime sibling contains generated shell, dependencies, Wrangler
local state, temporary databases, logs and screenshots. The runtime preparation
and cert path helpers reject paths within the repository, including existing
junction/symlink targets, and require an ownership marker for reused runtime.
The certificate and key remain outside Git; no key, certificate, credentials,
node_modules, temp databases, test logs, photos, actual GPS data, or generated
shell included in backend. Test GPS locations are synthetic public-resort
fixtures; no personal location was collected. The lockfile uses public npm
registry URLs and pinned integrity metadata. Clean offline npm ci from the
previously populated local package cache succeeded (48 packages).

The original 22-file baseline was byte-for-byte identical before the requested
append to DEVELOPMENT_PROGRESS.md; no existing uncommitted code was replaced,
discarded or reset. Only the new backend directory and appended development
log are new work. Pages workflow remains unmodified and its explicit shell
allowlist excludes backend files. The deployed public website remains build
20261226.5, HTTP 200, no group code or integrated endpoint detected.

## Re-executed validations

| Test | Result |
| --- | --- |
| Root node --test intelligence/tests/*.test.mjs tools/*.test.mjs | **127/127 PASS**, no failures/skips (9.29 s) |
| Backend node --test tests/*.test.mjs | **17/17 PASS**, no failures/skips (91.94 s) |
| Integrated Worker TLS and WSS route, Host/Origin checks, malformed, binary and excessive-size frames | PASS |
| Group membership, one-use invitation/replay, isolation, consent and GPS freshness, meeting sync, owner removal and reconnect | PASS |
| Actual Durable Object alarms with no client traffic | PASS: unauth connection expired after 30.16 s; fix cleared after 60.14 s; next fix denied |
| Five independent browser contexts on integrated preview | PASS, 28.92 s, 320–1440 px, no horizontal overflow or extra forecast calls; consent, stop, permission denial, hidden-page pause, invite URL scrub, no invite in Web Storage, meetup, disconnect/resume, removal/end |
| Full Chrome mountain/forecast/offline | PASS, 64.24 s: 3/3 offline resort packages, GPS, sun/measurement, WebGL recovery, offline reload and normal reconnect (+7 forecast requests) |
| Edge compatibility smoke | PASS, 7.61 s: controlling verified SW, stage shell cache, group panel |
| Real runtime reload | PASS, old socket closed, resume token and invitation rejected, no position restored; external runtime source restored exactly |
| SQLite inspection (local synthetic tests only) | PASS: actual DO database contained only __miniflare_do_name and _cf_METADATA (one row each); emulator metadata database had one _cf_ALARM row; no app storage rows |
| Baseline vs candidate hourly forecast digest | IDENTICAL 2af25c5ffbb4d3b40b63af4e7069c01e4924df705f090440385cdb9180006758 |
| Source and Git filesystem checks | PASS: original protocol parity, integrated config/shell/hash, dependency lock only, ignore rules, Pages allowlist; Git diff --check line-ending warnings only |
| Local trusted TLS and published site | PASS: local preview build .10, public build .5 with group absent |

No real GPS or network communications backend beyond localhost were used in
the tests. Browser weather fixtures were intercepted; published site checked
read-only. Full logs and screenshots stay in the external runtime evidence
directory. The previous standalone validated .9 stage is not modified.

## Review and next gate

Current checkout local review: https://localhost:4202/ (same Windows host only).
Reproduce from backend/cloudflare with the documented external runtime steps;
never serve the backend source directory publicly. In this environment the
prior loopback TLS certificate is outside Git and expires 2027-01-02.
Root release .8 and previous stage .9 remain separate from this local .10
integration build.

A hosted Cloudflare deployment, actual Iranian eligibility and connectivity,
actual iPhone PWA/Android/GPS field behavior, hosted storage/log retention
and quota/billing are **not verified**. Do not enable the group in production
until these checks and explicit owner approval. No account creation,
commit, push, merge, billing or deployment performed. All changes remain
uncommitted and unstaged on the existing branch.