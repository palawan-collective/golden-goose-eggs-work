# HANDOFF

Rewritten 2026-11-09, re-verified 2026-12-06. A new session — or a business
partner — can pick up from here without re-deriving anything. For the code map, read
`docs/tech-stack-and-code-tree.md`; this file is the state of the project.

---

## 1. Where things stand

The working tree is on branch `arena/fba097a1-golden-goose-eggs-work`
(HEAD `376c557`, "Feed Today snapshot with live weather, sea, sunset and moon
data"):

| Check                 | Result                                                       |
| --------------------- | ------------------------------------------------------------ |
| `npm ci`              | 348 packages                                                  |
| `npm run lint`        | ✗ 6,929 Prettier errors (CRLF in two app scripts + one test), 2 `react-refresh` warnings |
| `npx tsc --noEmit`    | clean                                                         |
| `npm test`            | 119 assertions: 115 pass, 4 skipped (no DOMParser), 0 fail    |
| `npm run build`       | succeeds (Nitro → `.output/`)                                 |
| `npx prettier --check .` | ✗ 13 files (same line-ending drift)                        |

The lint/format drift is cosmetic — no behaviour changed — and is documented in
`docs/tech-stack-and-code-tree.md` §9.

There is no blocking "fill in the secret key" step any more. The product writes
with the publishable key, and the Backoffice works without a login.

---

## 2. Two surfaces. This is the single most important thing to know.

| | Surface | Status | What it is |
|---|---|---|---|
| **`public/site/`** | **The product.** Static HTML/CSS/JS, no build step, 29,973 lines. | **Live — this is what ships.** | Map, Explore, Today, Tribes/Pulse, Events, The Hunt, place sheets, the in-app Backoffice, KMZ import. |
| **`src/`** | React 19 + TanStack Start shell. | **Development only** under the current `vercel.json`. | `/` redirect into the static client, the shadcn scaffolding, the Tala dev endpoint. |

If a task is about what a visitor sees, the answer is in `public/site/`.
Admin is the in-app Backoffice — triple-tap the SANVIC.PH logo. There is no
passcode page any more.

---

## 3. What is done

- Data migrated to Supabase project `khbtdhvoghdlicgidgkc`, verified row by row
- Security pass: DB password rotated, tokens revoked, originals private, RLS intact
- Lovable scaffolding and branding removed; no third-party attribution left behind
- Static client repointed at the new project
- README, `docs/tech-stack-and-code-tree.md`, `AGENTS.md` and this handoff brought
  in line with the measured repo (2026-11-09)
- The old 12,617-line `app.js` split into seven ordered files without behaviour
  change; two pure models (`explore-model.js`, `admin-model.js`) extracted and
  unit-tested
- Dead scripts removed, search matching fixed, everything Prettier can reach is
  formatted
- Old passcode `/admin` deleted (2026-11-09): the in-app Backoffice is the only
  admin surface now
- In-app Backoffice built: no login, publishing states, photos, categories, site
  text, Tala, Today, Tribes, Events, My Sanvic, Hunt, Pulse moderation
- Tala: keyword client replies plus an optional OpenRouter proxy with rate
  limiting and a model saved in `tala_settings`
- Deploy pinned down to a static Vercel upload of `public/site` plus one function
- **2026-12-06:** **Getting around** — a sheet opened from Today lists terminals
  (opened from a Today card and from an Explore “Transportation” chip) and the jeepney (Poblacion ↔ Binga), bus (El Nido ↔ San Vicente) and shuttle
  (Port Barton → San Vicente) timetables. All times are **sample data**,
  labelled as such, and edited in the new Backoffice → Getting around tab
  (terminals with a map picker, services, days, departures, fares).
- **2026-12-06:** **route lines + “Departing soon”** — each service draws a
  dashed line on the main map between the stops ticked in the Backoffice
  (straight guide, not the road; popups say so), and the Today card lists the
  next two departures with a countdown (“Leaving now”, “Leaves in 7 min”).
  Sample stops sit on barangay centres from `barangays.geojson.js` until an
  editor pins the real terminals; a service with an unpinned stop draws
  nothing and names the stop to pin. Data is one `site_settings` row,
  `getting_around`; rules and tests live in `transport-model.js`,
  `transport-map.js` and `tests/getting-around.test.cjs`.
- **2026-12-06 (a way off the route map):** tapping "Show on map" in Getting
  around closed the sheet and left the route lines on screen with no control
  anywhere to take them off — "once you enter in this page you can't close it or
  go back". The lines now bring their own bar above the dock: **Clear** takes
  them away and leaves you on the map, **Back** does the same and returns to
  Explore, and Escape clears them. The bar names the service when one line is
  drawn and says "Transport routes" when all of them are. `leaveSheet()` also
  re-shows the bottom dock, so the map screen always has a visible way back.
  `tests/getting-around.test.cjs` pins the bar.
- **2026-12-06 (one screen):** the partners had the pick-four step and the
  where-to-begin step taken off the site — "just remove it from the site and if
  we need to bring it back later we will". The first visit is now a single
  screen, "Welcome to San Vicente" with **Traveler** / **Local**, then straight
  into the app with Explore unscoped. The retired steps are listed by id
  (`feels`, `begin`) and stripped from any saved `entry_flow_v2` row and from
  the Backoffice draft, so a save or an old row cannot bring them back; a
  profile now counts as answered once it has an identity, which also stops the
  three-step generation being asked again. The Today card that used to promise
  a vibes quiz now says **Browse everything** and opens Explore, and the
  Backoffice → Onboarding tab can still add a questionnaire later.
- **2026-12-06 (step two scrolls):** the pick-four step could not be scrolled
  on a phone, so the last answers sat off the bottom of the screen. The card
  was capped with `max-height: 100dvh` only — on browsers without `dvh` that
  rule is dropped, the card grows taller than the screen, and centring then
  pushes its top out of reach. It now ships a `100vh` fallback, `dvh` over it,
  `overflow-y: auto` on the card, `align-items: flex-start` on the dialog so
  nothing is clipped off the top, touch scrolling kept inside the card, and a
  safe-area pad under the last row. Same treatment through the Backoffice,
  which now runs `sanvicCleanEntrySteps` when it loads the saved flow so
  saving the editor cannot revive the retired first-screen copy.
- **2026-12-06 (welcome screen):** the business partners cut the first-run
  screen down to **"Welcome to San Vicente"** and two buttons, **Traveler** /
  **Local**. Gone: the question headline, the subtitle, the "what should we
  call you" field with its fine print, the CHOOSE ONE label and both option
  descriptions. Steps 2 (pick four moments) and 3 (where to begin) are
  unchanged. The name is no longer collected, so greetings stay generic and
  joining a plan asks for a name on its own. `terse: true` on the identity
  step drives this, and `cleanFirstStep` drops the old copy from an already
  saved `entry_flow_v2` row once, keeping the destinations behind each
  choice. `tests/entry-flow.test.cjs` pins it.
- **2026-12-06 (Puerto Princesa):** San Jose Terminal in Puerto Princesa is
  pinned (9.783741, 118.745099, from OSM's San Jose Bus Terminal) and two
  runs are added, both ways: **Port Barton ↔ Puerto Princesa van** (141.7 km,
  54 points, 07:00 out / 13:00 back) and **San Vicente ↔ Puerto Princesa van**
  (173.3 km, 61 points, 06:00 out / 12:00 back). Six services in all; five
  are `planned`, so five lines draw dotted until the operators confirm.
  El Nido → Port Barton was already covered by the return leg of the El Nido
  van, and Port Barton → El Nido by its outbound leg.
- **2026-12-06 (El Nido):** El Nido Bus Terminal is pinned (59CW+M3J,
  11.171719, 119.395153) and the bus gets its road line — San Vicente → El
  Nido, 123.5 km, 45 points from OSRM. Port Barton also runs to El Nido, so
  there is a fourth service, "El Nido ↔ Port Barton van" (162.7 km, 34
  points, sample departures 07:00 out / 14:00 back). Both El Nido runs stay
  `planned` — the road is real, the times are not — so their lines draw
  dotted and their chip reads "Times being confirmed".
- **2026-12-06 (data):** the sample pins are now the **real** places the
  operator sent — San Vicente Van Terminal (G7H3+JHW, Poblacion, 10.528946,
  119.253865), Port Barton Bus Terminal (C55H+J5V, 10.409113, 119.177922) and
  the Binga drop-off at Lumambong Beach (10.767598, 119.319771). The jeepney
  and shuttle carry a **road line** computed from OpenStreetMap with OSRM
  (37.4 km Poblacion→Binga, 28.0 km Port Barton→Poblacion), stored as
  `service.path`. Route lines are solid on a road, dotted while unconfirmed,
  and dashed only when the app must fall back to a straight guide because a
  pin moved more than 500 m off the saved shape. El Nido still has no pin, so
  the bus route draws nothing and says which stop to pin.
  `gtClearPath` drops a road line from the Backoffice; JSON import replaces it.
  Attribution: © OpenStreetMap contributors (see THIRD-PARTY-NOTICES.md).
- **2026-12-06 (fix):** "Show on map" and "Route on map" did nothing because
  they read `window.map`, and `map` in `app-map-explore-today.js` is a
  top-level `let` — a global binding, never a window property. The map module
  now publishes `window.sanvicMap`, the sheet and the route layer ask for it,
  both wait for the panels to close and call `invalidateSize()` before
  framing the route, and a button that finds no map says so in the sheet
  instead of closing silently. The lines were also being drawn underneath the
  Explore/Today sheets (`dockNav("discover")`); they now clear the panels and
  stand on the bare map.
- **2026-11-24:** live Today snapshot (Open-Meteo weather, sea state, sunset,
  moon phase, 10-minute cache), the Pulse Now map layer (next 4 h of tribes and
  events, driven by the new `lat`/`lng`/`starts_at` columns) and an
  admin-editable editorial welcome page (`welcome-page.js`,
  `site_settings.welcome_page`)

## 4. What is not done (launch checklist)

- ✅ **First-visit onboarding is on and admin-editable** — questions, answers and
  next actions live in `site_settings` key `entry_flow_v2`; edit them in the
  Backoffice → Site & community → Onboarding. No login, email or account: the
  entered name is saved on the device as the visitor identity.
- ⬜ **Re-upload media** — image and video binaries were never migrated; a
  database dump restores the rows that reference them, never the files.
- ⬜ **Screenshots** — `docs/screenshots/` only has its README; the four views
  listed there still need capturing.
- ⬜ **Auth providers** (magic link, Google) are not configured. Nothing in the
  product needs them: content edits and photo uploads both work with the
  publishable key.
- ⬜ **Site-wide theming** — palette and font controls. Per-place marker colours
  already exist (`destinations.color`); global theming does not.
- ⬜ Optional tidy-up: `@hookform/resolvers`, `date-fns` and `zod` are unimported
  direct dependencies; the 9 shadcn primitives are unimported too.

---

## 5. Running it

```bash
npm ci
cp .env.example .env     # public values already point at the live project
npm run dev              # Vite on 8080, or the next free port
```

| | |
|---|---|
| Product | `http://localhost:8080/site/index.html` |
| Shell redirect | `http://localhost:8080/` |
| Backoffice | Three taps on the SANVIC.PH logo, or `?admin=1` (no dock button) |

`npm run build` produces `.output/` for a full Nitro deploy, but `vercel.json`
does not use it. Bump `SANVIC_DEPLOY_VERSION` in `public/site/index.html` for any
deploy that changes JS.

---

## 6. Deployment and secrets

- **Vercel**, static: `outputDirectory: "public/site"`, `buildCommand: null`,
  one function at `api/tala.js`, `/api/tala-chat` rewritten to it.
- Set **`OPENROUTER_API_KEY`** in Vercel → Project → Settings → Environment
  Variables for live Tala. Without it the endpoint reports `configured: false`
  and the client falls back to keyword replies.
- `.env` and database backups are git-ignored. Keep it that way. Any key that was
  ever written into a document should be treated as compromised and rotated
  rather than copied forward.

---

## 7. Background: the other app

A separate Next.js rewrite called **`sanvicph`** exists outside this repository,
last seen on the previous development machine at
`…/Default Project/sanvicph/`. It is **not** in use and targets a different
schema (`site_content`, `content_items`, `places`, `media`). Its richer backoffice
(owners & Pro, traveller media, onboarding, location map editor) lives there.

Nothing was deleted. If that backoffice is wanted, start from `sanvicph` and port
it onto `destinations` and friends — do not rebuild it from scratch.
`src/lib/kmz-parser.ts` in this repo is already a port of its KMZ parser.

---

## 8. Ground rules

- Never commit `.env`, a secret key or the database password.
- Do not "fix" the static client by adding a framework. It has no bundler by
  design.
- Keep `index.html`'s loader order and bump the deploy stamp when JS changes.
- When deployment, the stack or the file layout changes, update
  `docs/tech-stack-and-code-tree.md`, `README.md` and `AGENTS.md` in the same
  commit. They are checked against the tree, not against memory.
- The live database is the source of truth. `supabase/migrations/` is history and
  will not replay cleanly.
