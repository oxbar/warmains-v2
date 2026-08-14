# Deployment

## Before you go live

- [ ] **Set a real `JWT_SECRET`.** At least 16 characters; the API refuses to start otherwise.
      `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
- [ ] **Terminate TLS in front of the stack.** The refresh cookie is only marked `Secure` when
      `NODE_ENV=production`, and it is worth nothing over plain HTTP.
- [ ] **Do not publish MongoDB.** The compose file keeps it on the internal network; leave it there.
- [ ] **Set `CORS_ORIGINS`** to your actual domain if anything calls the API cross-origin.
- [ ] **Take backups** (below) and verify a restore at least once.

## Standard deployment

```bash
git clone <your-repo> && cd warmains
cp .env.example .env      # then edit JWT_SECRET, WEB_PORT, CORS_ORIGINS

docker compose up --build -d
docker compose --profile seed run --rm seed
docker compose ps         # all services healthy?
```

The web container listens on `WEB_PORT` (default 8080). Put your existing reverse proxy or
load balancer in front of it and terminate TLS there.

### Behind a TLS-terminating proxy

```nginx
server {
    listen 443 ssl http2;
    server_name warmains.example.com;

    ssl_certificate     /etc/letsencrypt/live/warmains.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/warmains.example.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

The API sets `trust proxy`, so rate limiting and logs see the real client IP.

## Configuration

### API (environment variables)

| Variable                 | Default                          | Notes                                   |
| ------------------------ | -------------------------------- | --------------------------------------- |
| `NODE_ENV`               | `development`                    | `production` enables secure cookies      |
| `PORT` / `HOST`          | `4000` / `0.0.0.0`               |                                          |
| `MONGODB_URI`            | `mongodb://mongo:27017/warmains` | Any MongoDB URI, including Atlas         |
| `JWT_SECRET`             | — (**required**)                 | Minimum 16 characters                    |
| `ACCESS_TOKEN_TTL`       | `15m`                            | Access token lifetime                    |
| `REFRESH_TOKEN_TTL_DAYS` | `30`                             | Refresh session lifetime                 |
| `CORS_ORIGINS`           | `http://localhost:4200`          | Comma separated; `*` allows any origin   |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | `60000` / `300` | Global API bucket                |
| `LOG_LEVEL`              | `info`                           | pino levels                              |
| `SEED_DATA_DIR`          | `./data`                         | Where the seeder reads the catalogue     |
| `WOTLK_DISPLAY_ID_API_URL` | `https://wotlk.murlocvillage.com/api/items` | Legacy-to-live display ID translator |
| `DISPLAY_ID_FALLBACK_ITEM_URL` | `https://coatavern.com/item` | Last-resort item/display-ID lookup |
| `MODEL_VIEWER_CDN_URL` | `https://wow.zamimg.com/modelviewer/live` | Server-side metadata validation root |
| `COOKIE_DOMAIN`          | —                                | Set when sharing a cookie across subdomains |

### Web (read at container start)

| Variable                    | Default                                    |
| --------------------------- | ------------------------------------------ |
| `API_BASE_URL`              | `/api/v1`                                  |
| `ICON_BASE_URL`             | Wowhead icon CDN                           |
| `MODEL_VIEWER_ENABLED`      | `true`                                     |
| `MODEL_VIEWER_SCRIPT_URL`   | Zam viewer bundle (live renderer)                  |
| `MODEL_VIEWER_CONTENT_PATH` | `/modelviewer/live/` |
| `MODEL_VIEWER_WOTLK_DISPLAY_ID_API` | `/api/v1/game/model-viewer/display-id` |
| `MODEL_VIEWER_JQUERY_URL`   | jQuery 3.7.1 CDN                           |

These are written into `config.json` by the entrypoint, so **changing them needs a container
restart, not a rebuild**.

## Upgrades

```bash
git pull
docker compose up --build -d
docker compose --profile seed run --rm seed   # only if data/ changed
```

The seeder upserts reference data and never touches users or characters, so it is safe to run
on every deploy. Rolling back is `git checkout <previous-tag> && docker compose up --build -d`;
the database volume is untouched.

## Backups

```bash
# Dump
docker compose exec -T mongo mongodump --archive --gzip --db warmains > warmains-$(date +%F).gz

# Restore
docker compose exec -T mongo mongorestore --archive --gzip --drop < warmains-2026-08-13.gz
```

Only `users` and `characters` matter — everything else is rebuilt by the seeder.

## Operating notes

**Health checks.** `web` exposes `/healthz`; the API has `/health/live` (process up) and
`/health/ready` (MongoDB reachable). Point your orchestrator's readiness probe at the latter.

**Logs.** The API logs structured JSON in production: `docker compose logs -f api`. Pipe it
into whatever you already run. Authorization headers, cookies and passwords are redacted.

**Scaling.** The API is stateless — refresh sessions live in MongoDB — so `docker compose up
--scale api=3` works behind the proxy. MongoDB is the piece that needs real capacity planning.

## Troubleshooting

| Symptom                                   | Likely cause and fix                                                    |
| ----------------------------------------- | ----------------------------------------------------------------------- |
| API exits immediately at boot             | Invalid environment. The log names the offending variable — usually `JWT_SECRET`. |
| Item picker is empty                      | The seeder has not run: `docker compose --profile seed run --rm seed`.  |
| 3D panel shows "could not be loaded"      | The web container cannot reach the model CDN, or the `/modelviewer/` gateway is unavailable. Check the web logs, or set `MODEL_VIEWER_ENABLED=false`. |
| Signed out after every page reload        | The refresh cookie is being dropped — usually HTTP in production or a domain mismatch. Check TLS and `COOKIE_DOMAIN`. |
| `429 too_many_requests` during a load test | Raise `RATE_LIMIT_MAX`, or exempt your test source.                     |
