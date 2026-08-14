# Migration notes

What changed relative to the original `warmains` project, and why.

## Stack

| Concern         | Before                                   | After                                       |
| --------------- | ---------------------------------------- | ------------------------------------------- |
| Server          | Express 4, Jade templates                | Express 5, TypeScript, JSON API only        |
| Client          | AngularJS 1.x, jQuery, Bootstrap 3       | Angular 22, standalone components, signals  |
| Rendering       | Server-rendered pages + inline controllers | Single-page app, lazy-loaded routes       |
| Data access     | Mongoose 5, callbacks                    | Mongoose 9, async/await, typed schemas      |
| Auth            | Passport local + server sessions         | JWT access tokens + rotating refresh cookie |
| Validation      | `express-validator` (unmaintained API)   | Zod schemas shared by route and type layer  |
| Styling         | Bootstrap 3 + LESS                       | Design tokens + component-scoped SCSS       |
| Logging         | `morgan`                                 | `pino` structured logs with redaction       |
| Node            | 14                                       | 22.22.3+ / 24 LTS                           |
| Tests           | none                                     | 29 unit tests over the domain logic         |

Removed entirely: `jade` (deprecated since 2016), `jquery` (except lazily inside the 3D viewer,
which requires it), `bootstrap`, `body-parser` (built into Express), `express-messages`,
`connect-flash`, `passport`, `passport-http`, `passport-local`, `express-session`,
`express-validator`, `serve-favicon`, `async`, `sly`, and the bundled `mongodb` driver.

## Security issues found in the original code

These were present in the uploaded project and are worth acting on regardless of this rewrite:

1. **Hardcoded Gmail credentials** in `routes/index.js` — a live account name and password in
   plaintext. Rotate that password if it is still in use.
2. **A MongoDB Atlas connection string with username and password** commented out in `app.js`.
   Rotate those credentials too.
3. **Session secret was literally `'secret'`**, with `saveUninitialized: true` and no cookie
   flags — trivially forgeable sessions.
4. **Mutating routes had no auth guard.** `POST /character/createChar`, `POST /character/saveChar`
   and `POST /character/delete` never called `ensureAuthenticated`; they only happen to be
   protected because they dereference `req.user.username` and throw when it is absent. That is a
   500 where a 401 belongs, and one defensive refactor away from becoming a real hole.
5. **User input interpolated straight into a `RegExp`** in the character search, so a crafted
   query could hang the server (ReDoS).

In the rewrite: secrets come from validated environment variables, every mutating route requires
a bearer token *and* verifies ownership, passwords are bcrypt-hashed at cost 12, and all
user-supplied regex input is escaped.

## Data model

**Equipment references instead of snapshots.** Each character used to embed a full copy of every
item, gem and enchant across 17 fixed slot fields (`head`, `neck`, `shoulders`, …). Documents were
large, the same item was duplicated across thousands of characters, and a catalogue correction
never reached saved builds.

```js
// before
head: { item: { …40 fields… }, gems: { …3 items… }, enchant: { …fields… } }

// after
equipment: [{ slot: 'head', itemId: 51228, enchantId: 3819, gems: [41285, 40017] }]
```

**Other schema changes**

- `username` on a character became `owner` (an `ObjectId` reference) plus a denormalised
  `ownerName` for public armory URLs.
- Added `gender`, `appearance`, `visibility` and timestamps.
- `talents` is a map of talent index → rank; `talentPoints` caches the per-tree totals.
- Unique compound index on `(owner, slug)` — the original enforced "one name per user" with a
  read-then-write race.

The legacy `Char` documents are not read by the new API. A migration script would need to map each
embedded item back to its `itemId`; given the original deployment was a demo, the reasonable path
is to seed fresh.

## Data defects fixed during the migration

The conversion script found several problems in the original catalogue. All are corrected in
`data/`, and the script now fails loudly rather than silently producing empty fields:

- **606 exact duplicate rows** across the item files (116 in `MainHand.json` alone). Collapsed
  to one document per item id.
- **Death knight talents had no tooltip text.** Every other class exports `<class>_ranks`, but
  `deathknight.js` exports `dk_ranks`, so the old lookup silently returned nothing for all 88
  death knight talents. All 829 talents now carry their per-rank text.
- **Death knight's talent key was `"death knight"`** (with a space) while icons, routes and the
  class enum use `deathknight`, so its trees never resolved. Class keys are slugged on import.
- **39 enchants had an empty item id**, and item ids repeated across slots. Enchants are now
  keyed by their stable spell `enchantId`.
- **Weapons were only findable under one slot.** An item's `Slot` describes the item
  (`OneHand`, `TwoHand`), not where it can be equipped. Entries now carry a `slots` array, so
  asking for `MainHand` returns one- and two-handers (490 rather than 119), and an armour kit
  valid for head, hands and shoulders is one document listing all three.

The legacy catalogue still contains about 2,100 rows with `displayId: 0`, but they are no longer
blindly excluded from 3D. The server-side viewer resolver attempts to recover a current display ID
from the item ID and validates the complete metadata pair. Items for which the upstream CDN exposes
no model are omitted from the 3D payload only; they still equip and count towards stats.

## Behaviour that was intentionally preserved

- The full stat pipeline: items → gems → enchants → socket bonuses → multipliers → derived values,
  including the level-80 rating conversions (hit 32.78, crit 45.91, expertise 8.1975, armour
  penetration 13.99, defence 5.03, dodge 45.25) and the "socket bonus only counts when every
  socket matches" rule.
- Class-aware filtering of armour and weapon types in the item list.
- All ten talent trees with per-rank tooltip text, tier requirements and prerequisites.
- "Export" — copying a build into your own roster — now `POST /characters/:id/clone`.
- Character search across name, owner, class and spec.

## Behaviour that changed deliberately

- **Talent point removal.** The original allowed removing any point. Now a point can only be
  removed if the resulting build remains reachable — you cannot leave a tier-5 talent standing
  on an empty tier 1.
- **Private builds.** Every character used to be publicly readable by URL. There is now a
  `visibility` flag, defaulting to public to match the old behaviour.
- **Icons come from a CDN** rather than being served locally, which removed ~6,000 files from the
  repository. Slot art, class, race, spec and talent icons are still local.
- **Saving is explicit.** The old client posted on every change; the planner now tracks a dirty
  flag and saves on demand, which makes intent clear and cuts write volume dramatically.

## Not carried over

- The password-reset email flow (it depended on the hardcoded Gmail account). The routes and
  token field are gone; wire in a real transactional mail provider if you want it back.
- The `changelog` and `feedback` pages.
- Buffs/consumables data (`Buffs-FIX-IMPROVEMENTS.json`) — it was not referenced by any working
  screen in the original. The file is still in the legacy checkout if you want to build that feature.
- The background images from `public/images/bg` (7 MB, unused by the new design).
