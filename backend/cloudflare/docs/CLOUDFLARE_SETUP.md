# Cloudflare service setup — gated, local-only now

The actual Worker and Durable Object adapter is integrated in this backend.
For the verified local setup use README.md; do not use a Cloudflare login,
account creation, infrastructure deployment, billing or production activation.

## 1. Owner / eligibility gate before hosted use

- Verify the real account owner and use in Iran are eligible under the current
  Cloudflare service-specific and self-serve terms. Seek written provider
  confirmation if unclear. Section 7.1 prohibits restricted parties and
  restricted exports. A working website, IP location or access to a free
  plan does not establish eligibility. Do not circumvent restrictions or
  misstate identity or location.
- Obtain explicit owner authorization before registration or a hosted staging
  experiment. Keep payment/billing inactive unless separately authorized.
- With approval and proven eligibility, test DNS, TLS/WSS, latency, reconnect,
  loss/recovery on MCI, Irancell and ordinary Wi-Fi in Iran with synthetic
  coordinates/aliases. No real precise GPS or production feature activation.
- Physical iPhone Safari/installed PWA and Android testing is still needed.
  Foreground location sharing is not reliable background tracking, rescue,
  or navigation assurance.

## 2. Current safe configuration

- Wrangler 4.177.0, SQLite-backed Durable Object, one local coordination
  object, exact local origin/Host, 32 sockets, three rooms, five members.
  Current config sets workers_dev:false, preview_urls:false, no routes/account
  identifier, disabled observability and Worker-first static asset allowlist.
- The repo root is the original .8 shell. No change to production workflow.
  Local integrated .10 shell and Wrangler files are generated outside Git;
  localhost:4202 does not interfere with the previous .9 local :4201 stage.
- Group state, credentials and fixes are volatile. Only expiry alarm timestamp
  is durable. Standard WebSocket mode prevents hibernation while sessions
  are active. Runtime reset invalidates existing sessions and invitations.
  Do not simply switch to Hibernation and persist raw tokens or coordinates.
- Credentials/TLS material and temporary runtime artifacts remain external.
  No current deployed endpoint or public Origin allowlist exists.

## 3. Hosted adaptation after the gates, not a deployment recipe

Prepare a separate synthetic staging config and hostname, independent of the
production Pages workflow. Choose the exact staging HTTPS origin and enforce
WSS authorization, no query credentials, same socket/room limits, consent,
15-minute one-use invitations, 8-hour room expiry and 60-second fix lease.
Re-run protocol/transport/reload/privacy and real device tests on that
environment after separately approved provisioning. Never attach production
routes or enable production frontend until review. Verify logs, storage,
retention, legal eligibility, quota behavior and costs. Do not claim hosted
verification based on Wrangler local.

## 4. Conditional usage estimate

Official Durable Objects Free pricing reviewed 2026-12-26: 100,000 requests/day,
13,000 GB-s/day, 100,000 row writes/day, 5 million row reads/day and 5 GB storage
total for SQLite-backed objects. Incoming WebSocket messages count 20:1
for request billing; connections, HTTP, alarm and RPC calls are separate.
Five clients every 10 seconds for 8 hours: 14,400 synthetic fixes, 57,600 peer
deliveries, 14,400 acknowledgements, approximately 11.32 MB serialized payload,
roughly 720 billed incoming message requests before other overhead. A single
128 MiB object active for 8 h would be about 3,600 GB-s, excluding other work.
This is a technical estimate, not verified account pricing or Iranian access;
Free tier limits may reject operations, and no paid upgrade is authorized.

Official references:
- https://www.cloudflare.com/terms-update/ (section 7.1)
- https://developers.cloudflare.com/workers/wrangler/commands/workers/
- https://developers.cloudflare.com/durable-objects/best-practices/websockets/
- https://developers.cloudflare.com/durable-objects/api/alarms/
- https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/
- https://developers.cloudflare.com/durable-objects/platform/pricing/

The allowed scope for this integration is only repository preparation, local
Wrangler and validation. No create-account, deploy, paid billing, Git commit,
push or merge has been performed or approved.