# Architecture

## Shape of the system

```
Browser ──► nginx (web container) ──► /            static Angular bundle
                     │
                     └──────────────► /api/v1/*    proxied to the API container
                                             │
                                             └────► MongoDB
```

Serving the SPA and proxying the API from the same origin is a deliberate choice: it removes
CORS from the runtime picture entirely and lets the refresh token live in a plain httpOnly,
`SameSite=Strict` cookie.

## Frontend (`apps/web`)

Angular 22, standalone components, **zoneless** change detection (the v22 default — `zone.js`
is not a dependency at all). State is expressed with signals, so the framework only re-renders
what actually derives from changed state.

```
src/app/
├── core/                  cross-cutting, no feature knowledge
│   ├── api/               typed HTTP clients (character, game)
│   ├── auth/              session service, interceptor, route guards
│   ├── config/            runtime configuration loading
│   ├── http/              error normalisation, script loader
│   ├── notifications/     toast service + host
│   └── wow/               domain models, game rules, icon URLs
├── features/              one folder per route area, all lazy-loaded
│   ├── auth/  characters/  home/  search/  about/
│   └── planner/
│       ├── planner.store.ts     session state for one character
│       ├── domain/             pure logic: stats engine, talent rules
│       ├── services/           3D viewer wrapper + slot mapping
│       └── components/         paperdoll, picker, stats, talents, glyphs, viewer
└── styles/                design tokens, reset, typography, shared primitives
```

### Why a store, and why it is provided per route

`PlannerStore` is provided by `PlannerPage`, not `providedIn: 'root'`. One planner session
gets one store, and closing the page disposes it — no cross-character leakage, no manual reset.

Everything the UI reads is **derived**:

```
character (signal) ─┐
                    ├─► pieces ─► totals (stats)  ─► stats panel
catalogue (signal) ─┘         └─► averageItemLevel
                    └─────────► viewerItems       ─► 3D model
```

The legacy app mutated a global stat object on every click, so a missed subtraction silently
corrupted the totals for the rest of the session. Here a mutation only ever changes the
character document; the numbers are recomputed from scratch, so they cannot drift.

### Pure domain logic

`domain/stats-engine.ts` and `domain/talent-rules.ts` are plain TypeScript — no Angular, no
HTTP, no DOM. That is what makes them straightforward to unit test, and they carry the rules
most likely to be argued about:

- stat aggregation order: items → gems → enchants → socket bonuses → multipliers → derived values
- socket-colour matching, including hybrid gems and prismatic sockets
- level-80 rating conversions (hit, crit, haste, expertise, armour penetration, defence…)
- talent tier unlocking, prerequisites, and which points may be removed

The talent rules enforce a **reachable-state invariant**: a tier requires five points per row
*above* it, and a point may only be removed if the resulting build is one you could have
levelled into. That makes removal symmetric with learning instead of a special case.

### Runtime configuration

`config.json` is fetched before the first component renders and provides the API base URL,
icon CDN and 3D viewer settings. The nginx entrypoint regenerates that file from environment
variables at container start, so **one image is promoted across environments** rather than
rebuilt per environment.

### Authentication

Access tokens are held in memory only. The refresh token is an httpOnly cookie scoped to
`/api/v1/auth`. On a 401 the interceptor performs a single silent refresh (concurrent calls
are deduplicated) and replays the original request; if that fails the session is cleared.
Nothing sensitive is written to `localStorage`, so an XSS bug cannot walk off with a session.

## Backend (`apps/api`)

Express 5 on Node 24, TypeScript with `strict` and `noUncheckedIndexedAccess`.

```
src/
├── config/         env validation (Zod) and database connection
├── lib/            logger, HTTP errors, pagination helpers
├── middleware/     auth, validation, rate limiting, error handling
├── modules/
│   ├── auth/       user model, tokens, service, controller, routes
│   ├── characters/ character model, service, controller, routes
│   ├── game/       items, gems, enchants, talents, glyphs
│   └── health/     liveness and readiness probes
└── scripts/seed.ts idempotent data loader
```

Each module is a vertical slice: model → schema → service → controller → routes. Services hold
the business rules and know nothing about HTTP; controllers only translate between the two.

**Environment validation happens at import time.** A missing or too-short `JWT_SECRET` stops
the process at boot with a readable message, instead of producing tokens anyone can forge.

### Data model decisions

*Equipment stores references, not snapshots.* The legacy schema embedded a full copy of every
item — plus its gems and enchant — in each of 17 slot fields, so one character document could
carry hundreds of duplicated fields and a data fix never reached saved builds. Now a slot is:

```json
{ "slot": "head", "itemId": 51228, "enchantId": 3819, "gems": [41285, 40017] }
```

Documents stay small, and correcting an item in the catalogue fixes every character at once.
The client resolves ids in a single bulk request and caches them for the session.

*Items, gems and enchants share one collection*, discriminated by `category`. They have the
same shape and are always queried the same way, which keeps the item picker uniform.

## Testing

- **API** — Vitest over the pure helpers (pagination, regex escaping).
- **Web** — Vitest over the stat engine, talent rules and the 3D slot mapping: 29 tests
  covering the logic where a regression would be invisible in the UI but wrong in the numbers.

Run everything with `npm test`.
