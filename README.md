# FNX Labs Apps (`dgcosenza/fnxlabs-apps`)

[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/dgcosenza/fnxlabs-apps/badge)](https://scorecard.dev/viewer/?uri=github.com/dgcosenza/fnxlabs-apps)

Unified Cloudflare Worker, Static Assets, D1, and Cron monorepo maintained by **Daniel G. Cosenza from FNX Labs**.

## Applications

Every application is served on its dedicated custom domain with zero `workers.dev` exposure, strict CSP (`script-src 'self'`, `connect-src 'self'`), HSTS preload headers, and the shared Midnight Sapphire design system:

| Custom Domain | App Slug | Purpose |
| --- | --- | --- |
| `check.fnxlabs.net.ar` | `check` | Live HTTP security headers, HTTPS transport, DNSSEC, SPF, DMARC, DKIM, MX, and CAA auditor |
| `status.fnxlabs.net.ar` | `status` | Out-of-band 15-minute Cloudflare Cron uptime monitor for 13 FNX Labs websites, community platforms, and registries |
| `ignis-demo.fnxlabs.net.ar` | `ignis` | Ignis homelab startpage showcase and interactive Midnight theme preview |
| `audit.fnxlabs.net.ar` | `audit` | Static Dockerfile and Docker Compose hardening precheck plus async written email audit intake |
| `compose.fnxlabs.net.ar` | `compose` | Hardened digest-pinned Docker Compose generator backed by the live FNX Labs container catalog |
| `korvus.fnxlabs.net.ar` | `korvus` | Korvus read-only Kubernetes orphan detector showcase and report explorer |
| `cupo.fnxlabs.net.ar` | `cupo` | Cupo free MIT open-source AI quota monitor directory across 46+ providers |
| `roadmap.fnxlabs.net.ar` | `roadmap` | D1-backed community roadmap voting and proposal board |
| `links.fnxlabs.net.ar` | `links` | Official FNX Labs and Daniel G. Cosenza directory and verification links |
| `retro.danielcosenza.com` | `retro` | Retro computing and gaming vault by Daniel G. Cosenza |

## API Endpoints

- `GET /api/health` - Service liveness check
- `GET /api/check?domain=<host>` - Live HTTPS headers, DNSSEC (DoH `do=1`), and email auth audit (rate-limited `30/min`)
- `GET /api/status` - Latest 48 edge probes per target from D1 (`status_checks`), updated every 15 minutes by Cron
- `GET /api/catalog` - Cached proxy for `https://catalog.fnxlabs.net.ar/catalog.json` (15-min edge TTL)
- `GET /api/releases` - Cached GitHub metadata for `cupo`, `ignis`, and `korvus` with static fallback on rate limits
- `POST /api/audit/precheck` - Static security analyzer for `Dockerfile` and `docker-compose.yml`
- `POST /api/audit/submit` - Written audit intake persisted to D1 `audit_requests` (honeypot + `5/hour` rate limit)
- `GET /api/roadmap`, `POST /api/roadmap/vote`, `POST /api/roadmap/suggest` - D1-backed voting and suggestions

## Local Development

```bash
npm install
npm run typecheck
npm test
npm run verify
npm run dev
```

On localhost, switch between applications with `http://localhost:8787/?app=<slug>` (for example `/?app=check` or `/?app=status`).

## Deployment

```bash
npm run types
npm run check
npm run deploy
```

Set an optional production IP hashing salt secret via Wrangler:

```bash
npx wrangler secret put IP_HASH_SALT
```

## License

MIT License. Copyright (c) 2026 **Daniel G. Cosenza from FNX Labs**.
