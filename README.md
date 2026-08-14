# Warmains

A Wrath of the Lich King (3.3.5) character planner: fill the paperdoll, spend talent points,
slot glyphs, watch every stat update live — and see the result on an interactive 3D armory model.

This is a ground-up rewrite of the original Express 4 + Jade + AngularJS 1.x application.
See [`docs/MIGRATION.md`](docs/MIGRATION.md) for what changed and why.

```
warmains/
├── apps/
│   ├── api/          TypeScript REST API (Express 5, Mongoose, JWT)
│   └── web/          Angular 22 single-page application
├── data/             Normalised game data used by the seeder
├── docker/           Dockerfiles, nginx config, runtime config entrypoint
├── docs/             Architecture, API reference, deployment, migration notes
└── tools/            One-off migration script for the legacy data files
```

---

## Quick start (Docker)

Everything runs in containers. You need Docker with the Compose plugin — nothing else.

```bash
cp .env.example .env
# Generate a real secret and paste it into .env:
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"

make up          # builds the images, starts the stack, seeds the game data
```

Open **http://localhost:8080**, create an account, and start building.

| Command      | What it does                                        |
| ------------ | --------------------------------------------------- |
| `make up`    | Build + start the stack, then seed the game data     |
| `make down`  | Stop everything                                      |
| `make logs`  | Follow container logs                                |
| `make seed`  | Re-run the seeder (safe at any time)                 |
| `make clean` | Remove containers, volumes and build output          |

Without `make`:

```bash
docker compose up --build -d
docker compose --profile seed run --rm seed
```

### Services

| Service | Image / build          | Port          | Notes                                        |
| ------- | ---------------------- | ------------- | -------------------------------------------- |
| `web`   | nginx + Angular build  | `8080` → `80` | Serves the SPA and proxies `/api` to the API  |
| `api`   | Node 24 (multi-stage)  | internal      | Not published: reached through the web proxy  |
| `mongo` | `mongo:8`              | internal      | Data persisted in the `mongo-data` volume     |
| `seed`  | same image as `api`    | —             | One-shot job, runs under the `seed` profile   |

Because nginx proxies `/api`, the browser talks to a single origin: no CORS, and the
httpOnly refresh cookie works without extra configuration.

---

## Development

### Option A — containerised, hot reload

```bash
make dev        # or: docker compose -f docker-compose.dev.yml up
```

Angular dev server on **http://localhost:4200**, API on `:4000`, MongoDB on `:27017`.
Both apps reload on save; the API seeds itself on first start.

### Option B — on your machine

Requires Node **22.22.3+** (or 24 LTS) and a MongoDB instance.

```bash
docker compose up -d mongo        # or use your own MongoDB
npm run install:all

cp apps/api/.env.example apps/api/.env
npm run seed                       # one time
npm run dev:api                    # http://localhost:4000
npm run dev:web                    # http://localhost:4200 (proxies /api to :4000)
```

### Everyday commands

```bash
npm test          # unit tests for API and web
npm run typecheck # strict TypeScript check, both apps
npm run build     # production builds, both apps
```

---

## The 3D model viewer

The preview panel wraps **ZamModelViewer**, the same runtime the public armories use. Your
equipped items' display IDs are translated into the viewer's slot space and rendered on the
character model, with rotation, zoom, animation and pause controls. Legacy WotLK display IDs
are resolved server-side before they reach the current Zam asset tree.

Two things are worth knowing:

- **The runtime is loaded lazily through the app's same-origin `/modelviewer/` gateway**,
  while jQuery remains lazy and viewer-only. This avoids depending on browser CORS support
  from the upstream model CDN.
- **The API resolves the complete `[slot, displayId]` pair, not only the ID.** The browser calls
  the same-origin `/api/v1/game/model-viewer/display-id/...` endpoint. The API tries the legacy
  pair, the WotLK-to-live translation and the item fallback, and validates each candidate against
  the live metadata tree before returning it. This prevents valid IDs from being requested from
  the wrong `meta/armor/...` or `meta/item/...` namespace.
- **The web and API containers need network access to the model CDN.** The web gateway serves
  viewer assets to the browser and the API probes metadata candidates before returning them. If
  the upstream host is unreachable, the affected model/item degrades cleanly without breaking
  the rest of the planner.
- **Rows with `displayId: 0` are no longer skipped up front.** The API attempts to recover a
  current display ID from the item ID and validates the resulting metadata pair. If the upstream
  model CDN exposes no usable model for an item, that single item is omitted from the 3D payload
  instead of producing repeated browser-side 404s; stats and equipment remain unaffected.

Configure it per environment (no rebuild needed) via the `web` service:

```yaml
environment:
  MODEL_VIEWER_ENABLED: "true"
  MODEL_VIEWER_CONTENT_PATH: /modelviewer/live/
  MODEL_VIEWER_SCRIPT_URL: /modelviewer/live/viewer/viewer.min.js
  MODEL_VIEWER_WOTLK_DISPLAY_ID_API: /api/v1/game/model-viewer/display-id
```

Set `MODEL_VIEWER_ENABLED=false` for air-gapped deployments, or point the paths at your own
mirror. The slot translation table lives in one file:
`apps/web/src/app/features/planner/services/model-viewer.mapping.ts`.

---

## Game data

`data/` holds the normalised catalogue produced from the legacy project:

| File             | Entries | Contents                                    |
| ---------------- | ------: | ------------------------------------------- |
| `items.json`     |   5,236 | Equippable gear across all 17 slots         |
| `gems.json`      |     113 | Cut gems including jewelcrafting-only ones  |
| `enchants.json`  |     155 | Permanent enchants, each with every slot it fits |
| `talents.json`   |      10 | All ten classes: 829 talents with per-rank tooltips |
| `glyphs.json`    |     345 | Major and minor glyphs                      |

`make seed` upserts all of it. The seeder is idempotent and never touches users or characters,
so it is safe to run on every deploy. To regenerate the files from an original checkout:

```bash
node tools/convert-legacy-data.mjs /path/to/legacy/warmains ./data
```

Item and spell icons are loaded from the public Wowhead icon CDN rather than bundled —
that is ~6,000 images the repository does not have to carry.

---

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — structure, data flow, and the reasoning behind the design
- [`docs/API.md`](docs/API.md) — endpoint reference
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — production deployment, security checklist, backups
- [`docs/MIGRATION.md`](docs/MIGRATION.md) — what changed from the legacy application

---

## Licence and attribution

Warmains is a fan project. It is not affiliated with, endorsed by, or sponsored by Blizzard
Entertainment. World of Warcraft item data, icons and character models are the property of
their respective owners.
