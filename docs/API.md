# API reference

Base URL: `/api/v1` (proxied by the web container; `http://localhost:4000/api/v1` when the API
runs standalone).

All responses are JSON. Errors share one envelope:

```json
{ "error": { "code": "bad_request", "message": "Validation failed",
             "details": [{ "field": "password", "message": "Password must be at least 8 characters" }] } }
```

| Status | `code`              | Meaning                                  |
| -----: | ------------------- | ---------------------------------------- |
|    400 | `bad_request`       | Request body or query failed validation  |
|    401 | `unauthorized`      | Missing, invalid or expired access token |
|    403 | `forbidden`         | Authenticated, but not your resource     |
|    404 | `not_found`         | No such resource (or it is private)      |
|    409 | `conflict`          | Duplicate username, email or build name  |
|    429 | `too_many_requests` | Rate limit exceeded                      |
|    500 | `internal_error`    | Unexpected failure                       |

## Authentication

Access tokens are short-lived JWTs sent as `Authorization: Bearer <token>`. The refresh token
is an httpOnly cookie (`warmains_rt`, path `/api/v1/auth`) and rotates on every use, so a
stolen refresh token stops working as soon as the legitimate client refreshes.

| Method | Path             | Auth | Description                                     |
| ------ | ---------------- | :--: | ----------------------------------------------- |
| POST   | `/auth/register` |  —   | Create an account, returns tokens               |
| POST   | `/auth/login`    |  —   | Sign in                                         |
| POST   | `/auth/refresh`  | 🍪   | Exchange the refresh cookie for a new token pair |
| POST   | `/auth/logout`   | 🍪   | Revoke the current session                      |
| GET    | `/auth/me`       |  🔒  | Current user                                    |

```bash
curl -X POST http://localhost:8080/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"username":"arthas","displayName":"Arthas","email":"a@example.com","password":"frostmourne1"}'
```

```json
{ "user": { "id": "…", "username": "arthas", "displayName": "Arthas",
            "email": "a@example.com", "roles": ["user"] },
  "accessToken": "eyJhbGciOi…" }
```

Register and login are rate limited to 20 attempts per 15 minutes per IP in production.

## Characters

| Method | Path                          | Auth | Description                            |
| ------ | ----------------------------- | :--: | -------------------------------------- |
| GET    | `/characters`                 |  🔒  | Your roster, most recently updated first |
| POST   | `/characters`                 |  🔒  | Create a character                     |
| GET    | `/characters/:id`             |  ○   | One character (private ones need owner) |
| PATCH  | `/characters/:id`             |  🔒  | Update the build                       |
| DELETE | `/characters/:id`             |  🔒  | Delete                                 |
| POST   | `/characters/:id/clone`       |  🔒  | Copy a build into your roster          |
| GET    | `/characters/by-name/:owner/:name` | ○ | Public armory lookup                 |
| GET    | `/characters/search?q=`       |  —   | Search public builds                   |

○ = optional auth: works anonymously for public builds.

**Create** — `name` is 2–12 letters, `class` one of the ten playable classes:

```json
{ "name": "Bubx", "class": "druid", "race": "nightelf", "gender": "female" }
```

**Update** accepts any subset of the build; unknown fields are rejected outright:

```json
{
  "spec": "feral",
  "talents": { "25": 3, "29": 5 },
  "glyphs": { "major": [40900], "minor": [40923] },
  "equipment": [
    { "slot": "head", "itemId": 51228, "enchantId": 3819, "gems": [41285] },
    { "slot": "neck", "itemId": 51822, "enchantId": null, "gems": [] }
  ],
  "appearance": { "skin": 4, "face": 0, "hairStyle": 5, "hairColor": 5, "facialStyle": 0 },
  "visibility": "public"
}
```

## Game data

Read-only and unauthenticated.

| Method | Path                    | Description                                          |
| ------ | ----------------------- | ---------------------------------------------------- |
| GET    | `/game/items`           | Paginated gear catalogue                             |
| GET    | `/game/items/:itemId`   | One item                                             |
| GET    | `/game/items/resolve`   | Bulk lookup: `?ids=51228,41285` (max 200)            |
| GET    | `/game/items/facets`    | Distinct slots, types and qualities for filter UIs   |
| GET    | `/game/gems`            | Gem catalogue                                        |
| GET    | `/game/enchants`        | Enchant catalogue                                    |
| GET    | `/game/talents?class=`  | Talent trees with per-rank tooltips                  |
| GET    | `/game/glyphs?class=`   | Major and minor glyphs                               |

Query parameters for the catalogue endpoints:

| Parameter                     | Default     | Notes                                  |
| ----------------------------- | ----------- | -------------------------------------- |
| `slot`                        | —           | `Head`, `MainHand`, `Finger`, …        |
| `type`                        | —           | Comma separated: `Plate,Mail`          |
| `quality`                     | —           | Comma separated: `Epic,Rare`           |
| `search`                      | —           | Case-insensitive name match            |
| `minItemLevel` / `maxItemLevel` | —         | Inclusive bounds                       |
| `sort` / `order`              | `itemLevel` / `desc` | `itemLevel` or `name`         |
| `page` / `limit`              | `1` / `50`  | `limit` caps at 200                    |

```json
{ "data": [ { "itemId": 51228, "name": "Sanctified Lasherweave Helmet", "…": "…" } ],
  "meta": { "page": 1, "limit": 50, "total": 561, "pages": 12 } }
```

## Health

| Method | Path            | Description                                    |
| ------ | --------------- | ---------------------------------------------- |
| GET    | `/health/live`  | Process is up (no dependencies checked)        |
| GET    | `/health/ready` | 200 when MongoDB is connected, 503 otherwise   |

These sit outside `/api/v1` and are excluded from request logging.
