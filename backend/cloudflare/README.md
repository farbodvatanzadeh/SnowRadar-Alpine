# Cloudflare Live Ski Group V1 — local integration

This backend contains the validated Cloudflare Local Stage .9 implementation,
originally integrated alongside SnowRadar 2.0 build 20261226.8. The only Worker difference
is the exact **local** origin, port 4202, to avoid interfering with the
validated separate prototype on port 4201. The raw protocol, resort bounds,
authorization, consent, expiry and meeting-point handling are unchanged.

Nothing here is deployed. The Pages workflow stages only root shell assets;
backend files are not included. The root group UI remains guarded by exact
localhost:4199, and the isolated local integrated shell uses localhost:4202.
No public group origin is enabled.

## Local setup (Node 24; npm only for dependencies)

From this directory:

    node scripts/prepare-local.mjs

That command verifies the root 20261227.1 shell hash and copies only an explicit
allowlist to an external sibling runtime folder, by default
SnowRadar-Cloudflare-Integrated-Runtime next to the repository. It also
generates a **local-only build 20261227.2 (reserved for local validation)** and matching hashes. Production
root assets are never modified. The source code and dependency lockfile
are copied from this backend and validated at startup.

Use npm ci --ignore-scripts --no-audit --no-fund in the external runtime
folder (or use npm ci --prefix <external-runtime>). The pinned package lock
is included; do not use global install or install inside the repository.
If npm is unavailable, install official Node/npm outside the repository
or use an existing local npm CLI. The review machine uses the previously
downloaded, verified npm CLI and cache. No credentials or Cloudflare
account are required. The optional SNOWRADAR_BACKEND_RUNTIME environment
variable must point outside the repo; an unknown existing folder is refused.

Set SNOWRADAR_TLS_CERT and SNOWRADAR_TLS_KEY to existing **external** paths
for a trusted local development certificate and matching private key.
On the review machine, the default is ../SnowRadar-Group/localhost.pem and
localhost.key relative to the repository. Never copy or commit them.
Certificate expiry: 2027-01-02. Create/renew on the review machine only.
Do not install a system root or globally bypass browser TLS.

    node scripts/local-dev.mjs

This exclusively launches Wrangler dev --local, loopback 127.0.0.1:4202,
HTTPS, with telemetry disabled and auth variables excluded. No remote
override or deployment argument is accepted. Open
https://localhost:4202/ in a dedicated local browser with the trusted
development certificate. For the existing validated cert, browser tests
derive its public SPKI at runtime rather than storing it. No actual GPS
is required for validation. Stop the local process after review.

## Tests

From backend/cloudflare, with integrated local preview running:

    node --test tests/*.test.mjs
    node scripts/test-reload.mjs

The reload test temporarily edits only the external runtime Worker; it closes
old sessions and verifies fail-closed behavior, then restores exact source.
Run separately from other tests. Browser harnesses also use the external
runtime evidence directory and synthetic weather/GPS fixtures:

    node tests/browser/five-final.mjs
    node tests/browser/toolkit-final.mjs
    node tests/browser/edge-smoke.mjs

Set SNOWRADAR_BROWSER to the desired browser executable. The last smoke is
for Edge. No generated shell, test output, profile, logs, database, keys,
node_modules, package cache or personal location data belong in Git.
Root regression suite: node --test intelligence/tests/*.test.mjs tools/*.test.mjs
from repository root.

## Security / release gate

The DO holds groups and latest fixes only in volatile memory; only the
alarm timestamp is saved by the runtime. Standard WebSocket mode prevents
hibernation while connected, intentionally fails closed after Worker reload,
and requires future cost/scale evaluation. No raw tokens, locations or
trajectory storage, no end-to-end encryption claim, no emergency guarantee.

See docs/VALIDATION_STAGE_20261226.9.md for sanitized original-stage findings
and docs/INTEGRATION_VALIDATION.md for integrated test results, and
 docs/CLOUDFLARE_SETUP.md for the gated service setup. Before
any hosted deployment: verify account eligibility and actual Iranian
WSS/HTTPS connectivity, physical devices, hosted privacy/retention/costs,
and obtain explicit owner approval. Do not create an account, activate
billing, commit, push, merge, or deploy without authorization.

Official technical references:
https://developers.cloudflare.com/workers/wrangler/commands/workers/
https://developers.cloudflare.com/durable-objects/best-practices/websockets/
https://developers.cloudflare.com/durable-objects/api/alarms/
https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/
https://developers.cloudflare.com/durable-objects/platform/pricing/
https://www.cloudflare.com/terms-update/