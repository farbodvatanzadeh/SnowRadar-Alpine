# Validated source stage — 20261226.9

Prior standalone local prototype: Wrangler 4.177.0, Node 24.24.0, SQLite-backed
Durable Object, actual local workerd on HTTPS 4201, no Cloudflare account or
deployment. Stage HTML SHA-256:
a773335319635725181f802388f8712e52e95e865ddb2017d2a58a6e9c5a4c67.

17/17 automated tests passed, including original protocol, local HTTP/TLS/WSS,
precise expiration, real 30 s unauthenticated and 60 s fix lease alarms.
Five Chrome contexts (320 to 1440 px), Edge smoke, three resorts/offline/GPS,
WebGL recovery, forecast hash equality and real Worker reload with invalidation
of old memberships and invitations passed. DO SQLite inspection showed only
runtime metadata and alarm timestamp, no application tables/records.
No actual GPS, physical phones, cloud billing, Iran connectivity or hosted
eligibility established. No logs, screenshots, certificates, keys, databases,
or personal location data included here. The detailed stage report is retained
outside Git. The new integrated stage uses a separate exact local origin/port
and generated build; the main root remains .8, not the staging .9 artifact.