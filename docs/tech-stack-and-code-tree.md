# SANVIC — Tech Stack, Code Tree & Flow

Verified **2026-12-06** on branch `arena/fba097a1-golden-goose-eggs-work`
(HEAD `376c557`, "Feed Today snapshot with live weather, sea, sunset and moon
data"). Every count below was taken from the files on disk and from a clean
`npm ci` + lint/typecheck/test/build run, not from earlier notes. This file
supersedes the 2026-11-09 version.

> The clone carries a single squashed commit, so the older hashes quoted in
> earlier versions of this document (`6f03786`, etc.) are not in its history.
> Treat this file, `README.md`, `AGENTS.md` and `HANDOFF.md` as the record.

SANVIC is an interactive map and community platform for San Vicente, Palawan:
beaches, islands, stays, food and services for travellers, plus Tribes, Events,
The Hunt, stories (Pulse), a live Today page and a Backoffice for the people who
edit the content.

---

## 1. What actually ships

One repository, **two surfaces**, and only one of them is in the deploy.

| Surface                                               | Path           | Status                                                                                                        |
| ----------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------- |
| **The product** — vanilla-JS single page              | `public/site/` | Live. All real work happens here. 29,973 lines, no build step.                                                |
| **React/TanStack shell** (SSR, `/`, `/api/tala-chat`) | `src/`         | Development only under the current `vercel.json`. Not built, not served in production. Used by `npm run dev`. |

The product is **static files with no build step**. The app scripts and
`index.html` are loaded as written. There is no bundler, no TypeScript and no
framework in the shipped product.

Vendor code is CDN-loaded, so it is absent from `package.json`:
Leaflet 1.9.4, `@supabase/supabase-js` 2 (UMD), Google Fonts.

### How it is deployed

`vercel.json` is the single source of truth:

```json
{
  "framework": null,
  "buildCommand": null,
  "installCommand": null,
  "outputDirectory": "public/site",
  "rewrites": [{ "source": "/api/tala-chat", "destination": "/api/tala" }]
}
```

That means production is **`public/site/` served verbatim plus the one Vercel
Function at `api/tala.js`**. No `vite build` runs on Vercel. Consequences:

- `/site/index.html` is the app; `/` on Vercel has no SSR redirect (the static
  host serves `public/site` as the root, so `/` resolves to `index.html`).
- The React shell's routes are not reachable in production. The old passcode
  `/admin` page was deleted on 2026-11-09; the only admin surface now is the
  in-app Backoffice below.
- Cache headers: HTML `max-age=0, must-revalidate`, `/assets/*` immutable for a
  year, `/api/*` `no-store`.

`npm run build` still succeeds (Nitro → `.output/`, Cloudflare-compatible), so a
full TanStack Start deploy remains possible. It is simply not what `vercel.json`
does today.

### One admin surface

1. **In-app Backoffice** (`admin-studio.js` + `app-backoffice.js` + the other
   app scripts). No login, no PIN, and no visible control: it opens from three
   taps on the SANVIC.PH logo in the header, or via `?admin=1`. Writes with the
   public publishable key, permitted by
   `supabase/migrations/20261101090000_open_backoffice_writes.sql`. Photo
   uploads use the publishable key too. The shared gallery
   (`mediaGalleryHtml` → `studioStoreImageFile`) posts to the
   `destination-images` bucket, which
   `20261101090000_open_backoffice_writes.sql` opened to `anon`; a session token
   is sent only when one happens to exist. Before 2026-11-09 this path threw
   "Sign in with an admin account" and every photo picker silently failed.
2. **The old `/admin` React page is gone.** Removed 2026-11-09 together with
   `src/routes/api/admin.ts`, `src/lib/admin-helpers.ts`,
   `src/components/admin/kmz-panel.tsx` and the service-role client it used. It
   was a redundant second admin surface with a passcode; git history keeps it if
   it is ever wanted again. There is no passcode anywhere in the repo now.

---

## 2. Boot sequence

`index.html` loads things in a fixed order. Order matters — the app scripts
expect `sb` to exist, and they share one global scope.

```
index.html
├─ <head>  Leaflet CSS, Google Fonts, inline <style> (the bulk of the design system)
├─ Leaflet JS (unpkg)
├─ supabase-js UMD (unpkg)
├─ inline: window.SANVIC_DEPLOY_VERSION ('2026-12-06-getting-around-v1'),
│           window.SANVIC_SPLASH_HOLD = 4500
├─ barangays.geojson.js          PSA Dec-2023 barangay boundaries (32 KB, minified)
├─ inline loader (?v=DEPLOY_VERSION, async=false → strict order, 8 s stuck-splash notice):
│    1. supabase-config.js       creates `sb`; then appends entry-flow,
│                                personalize, pulse-demo-content (26 ln)
│    2. explore-model.js         pure Explore state (258 ln)
│    3. admin-model.js           pure Backoffice rules (447 ln)
│    4. transport-model.js       pure timetable rules + sample data (450 ln)
│    5. app-core.js              data, samples policy, live-data state (265 ln)
│    6. app-map-explore-today.js identity, taxonomy + icons, map, Today,
│                                Explore, Pulse Now layer (4,080 ln)
│    7. app-pulse.js             feed, tribes, events, Lounge (2,928 ln)
│    8. app-weather.js           hero + Today live snapshot, then boot on `load` (1,858 ln)
│    9. app-backoffice.js        the in-app Backoffice panel (1,411 ln)
│   10. app-place-details.js     the place sheet + Backoffice editors (3,201 ln)
│   11. welcome-page.js          editorial welcome after the logo intro (161 ln)
│   12. getting-around.js        Getting around sheet + Backoffice tab (1,099 ln)
│   13. app-pulse-admin-my-sanvic-hunt.js  moderation, My Sanvic, the Hunt (1,528 ln)
│   14. admin-studio.js          Backoffice UI, overrides window.openAdminPanel (3,333 ln)
│   15. kmz-import.js            KMZ upload UI (526 ln)
├─ explore-ux.css                (2,039 ln)
└─ admin-ux.css                  (1,914 ln)
```

That is 18 app JavaScript files (15 loader entries + the 3 appended by
`supabase-config.js`), plus `barangays.geojson.js` — 19 `.js` files in
`public/site/`.

The app was one 12,617-line `app.js` until the Phase 4 split; the five big
`app-*.js` files are that file cut at section boundaries and loaded in the same
order, so nothing about execution changed. They share one global scope, as
`app.js` always did.

`app-weather.js` listens for `load` and starts: hide the splash after
`SANVIC_SPLASH_HOLD`, then `initAuth()` (device identity), weather, then show the
dock. The map is lazy: it initialises when the map view is first shown.

**Bump `SANVIC_DEPLOY_VERSION` in `index.html` for any deploy that changes JS.**
Every script and module is fetched with `?v=<stamp>`, which is how a phone is
stopped from running yesterday's app. There is a second, independent stamp in
`src/lib/buildVersion.ts` for the React shell; it does not affect the product.

### Deleted in the 2026-11-01 cleanup — do not recreate

Three files that were present but never loaded have been removed:

| File                        | Why it was dead                                                                                                                                                                     |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `entry-polish.js`           | CSS-only refinement of an entry card that no longer exists; nothing referenced it                                                                                                   |
| `map-pin-boost.js`          | Polygon visual-centre maths for pins. The app has its own `barangayAnchor()` (in `app-map-explore-today.js`) which prefers on-land places and never drags a town dot onto an island |
| `barangay-marker-polish.js` | Same ground as `map-pin-boost.js`; map hierarchy belongs to the app                                                                                                                 |

---

## 3. Code tree

```
golden-goose-eggs-work/
├── public/site/                    # ★ THE PRODUCT — static, no build step, 29,973 lines
│   ├── index.html        2,682 ln  # every screen's markup + the design system CSS
│   ├── app-core.js         265 ln  # data, samples policy, live-data state
│   ├── app-map-explore-today.js 4,080 ln # identity, taxonomy + icons, map, Today, Explore, Pulse Now
│   ├── app-pulse.js      2,928 ln  # Pulse: feed, tribes, events, Lounge
│   ├── app-weather.js    1,858 ln  # hero weather + Today live snapshot (sea, sunset, moon), boot on `load`
│   ├── app-backoffice.js 1,411 ln  # the in-app Backoffice panel
│   ├── app-place-details.js 3,201 ln # place sheet + Backoffice editors (incl. Welcome page)
│   ├── app-pulse-admin-my-sanvic-hunt.js 1,528 ln # moderation, My Sanvic, the Hunt
│   ├── admin-studio.js   3,333 ln  # Backoffice UI (overrides openAdminPanel)
│   ├── admin-model.js      447 ln  # Backoffice rules: publishing, validation (unit-tested)
│   ├── transport-model.js 1,004 ln # six services, real pins + OSM road lines (unit-tested, pure)
│   ├── transport-map.js    316 ln  # route lines on the main map: road solid, straight guide dashed, honest popups
│   ├── kmz-import.js       526 ln  # KMZ/KML upload + preview (points only, folder→category/barangay, in-file dups)
│   ├── welcome-page.js     161 ln  # editorial welcome after the splash; config in site_settings.welcome_page
│   ├── getting-around.js 1,327 ln  # Getting around sheet, Today "Departing soon", stop picker, map picker
│   ├── entry-flow.js       454 ln  # first-visit welcome screen (native dialog, admin-editable) — ON
│   ├── personalize.js      129 ln  # locale, units, preferences
│   ├── explore-model.js    258 ln  # Explore filtering/sorting (unit-tested, pure)
│   ├── pulse-demo-content.js 73 ln # Pulse seed content
│   ├── supabase-config.js   26 ln  # project URL + publishable key + module loader
│   ├── barangays.geojson.js        # 32 KB boundary geometry (4 lines, minified)
│   ├── admin-ux.css      1,914 ln  # Backoffice layout (phone drawer → desktop)
│   ├── explore-ux.css    2,039 ln  # Explore sheet + map control styling
│   └── assets/           20 files  # 2 logos, 4 San Vicente photos, 7 sample place photos, 6 Pulse photos, welcome hero
│
├── src/                            # REACT SHELL — dev only under vercel.json
│   ├── routes/
│   │   ├── __root.tsx      135 ln  # document shell, SEO meta
│   │   ├── index.tsx        36 ln  # / → window.location.replace('/site/index.html?v=…')
│   │   ├── api/tala-chat.ts 14 ln  # same Tala handler as the Vercel Function
│   │   └── README.md               # TanStack file-routing conventions
│   ├── components/ui/              # 9 shadcn primitives, imported by nothing (see §9)
│   ├── integrations/supabase/      # browser client, auth middleware/attacher,
│   │                               # types.ts (993 ln)
│   ├── lib/                        # kmz-parser (235 ln), buildVersion, error-capture,
│   │                               # error-page, utils
│   ├── hooks/use-mobile.tsx
│   ├── router.tsx · start.ts · server.ts · styles.css
│   ├── routeTree.gen.ts            # generated — never edit by hand
│   └── (26 .ts/.tsx files, 28 files total, 2,294 lines)
│
├── server/tala.js  (352 ln)        # OpenRouter proxy: prompt, knowledge, rate limit
├── server/tala.d.ts (11 ln)        # types for the proxy
├── api/tala.js      (18 ln)        # Vercel Function → server/tala.js (/api/tala-chat)
│
├── supabase/
│   ├── migrations/  33 files       # historical record, NOT replayable
│   ├── scripts/                    # health check, make_admin, 2 verifications
│   ├── config.toml                 # project_id = khbtdhvoghdlicgidgkc
│   └── seed_images.sql
│
├── tests/                          # 14 test files + support/client.cjs, node --test
│   ├── admin-model.test.cjs      192 ln
│   ├── admin-ui.test.cjs         139 ln
│   ├── barangay-label.test.cjs    16 ln
│   ├── content-policy.test.cjs   120 ln
│   ├── dom-contract.test.cjs      84 ln
│   ├── explore-model.test.cjs    244 ln
│   ├── explore-search.test.cjs   143 ln
│   ├── feed.test.cjs             143 ln
│   ├── kmz-import.test.mjs       185 ln
│   ├── location-banner.test.cjs   70 ln
│   ├── map-now-layer.test.cjs    669 ln  # Pulse Now layer, map hierarchy, sample photos
│   ├── map-tools.test.cjs        104 ln
│   ├── place-photo-strip.test.cjs 24 ln
│   ├── tala-server.test.mjs      216 ln
│   └── support/client.cjs        134 ln  # rebuilds the client from the loader lists
│
├── scripts/                       # one-off TRES importer (finish-tres.mjs, import-tres.mjs)
│
├── docs/
│   ├── tech-stack-and-code-tree.md # this file
│   ├── admin-backoffice-audit.md   # October audit, historical (status note on top)
│   ├── explore-ux-v2-review.md     # Explore v2 review, historical
│   ├── images/explore-map.png      # the README hero
│   └── screenshots/                # README captures (see its README)
│
├── vercel.json                     # static public/site, /api rewrite, cache headers
├── vite.config.ts                  # React shell only; not used by the product
├── package.json · tsconfig.json · eslint.config.js · .prettierrc · components.json
├── .env.example                    # public Supabase values only
└── README.md · AGENTS.md · HANDOFF.md · THIRD-PARTY-NOTICES.md
```

Totals: **29,973 lines** in `public/site` (23,338 JS + 3,953 CSS + 2,682 HTML;
`barangays.geojson.js` is minified and excluded), **26 TypeScript files**
(2,294 lines) in `src`, **381 lines** of Tala server code, **33 migrations**,
**16 test files** (2,930 lines including support).

---

## 4. What changed since the 2026-11-09 audit

Three features landed on 2026-11-24; they are why several files grew sharply.

1. **Today is live, not editorial-only.** `refreshTodaySnapshot()` in
   `app-weather.js` calls Open-Meteo (`/v1/forecast` for temperature, weather
   code, wind and sunset; `marine-api.open-meteo.com` for wave height), derives a
   sea state (`Calm` < 0.5 m → `Rough seas` ≥ 2.5 m) and a moon-phase name from a
   synodic calculation. The payload is cached in `localStorage`
   (`sanvic_today_snapshot_v1`) for 10 minutes, published as
   `window.SANVIC_TODAY_SNAPSHOT` and broadcast on the `sanvic:today-snapshot`
   event. `openTodaySheet()` listens for it. Any failure logs a warning and
   leaves the editorial content in place — no empty cards.
2. **Pulse Now is a real map layer.** `refreshLivePulseNow()` in
   `app-map-explore-today.js` paints tribe and event chips for the **next four
   hours** using the structured `lat`, `lng` and `starts_at` columns added by
   `supabase/migrations/20261112000000_pulse_now_location_time.sql`. It only
   runs on the map tab, refreshes every 2 minutes, validates coordinates against
   a San Vicente bounding box, and disables itself cleanly if the optional
   columns are missing (older databases). Partner-preview mode rolls demo times
   forward instead.
3. **An editorial welcome page.** `welcome-page.js` renders a full-screen
   introduction after the existing logo splash (the splash itself is untouched).
   Copy and hero image come from `site_settings.welcome_page`; the Backoffice
   editor lives in `app-place-details.js` (`Welcome page` card, with image
   upload plus JSON import/export). Missing or malformed config falls back to
   the built-in copy.

Added **2026-12-06**:

4. **Getting around is a sheet, not a page.** `getting-around.js` opens from a
   card at the top of Today and a “Transportation” chip in the Explore ribbon
   (a doorway, not a filter — it steps aside if a real transport category ever
   gains places). It is edited in its own Backoffice tab
   (Backoffice → Getting around). One `site_settings` row, key `getting_around`,
   holds terminals and services; `transport-model.js` owns the rules (Manila
   clock, next departure, day filtering, sample data). The three services —
   Poblacion ↔ Binga jeepney, El Nido ↔ San Vicente bus, Port Barton → San
   Vicente shuttle — ship as **labelled sample times** until an editor saves a
   real timetable. Terminal pins are optional and placed with a map picker.
   No new tables: rerouting is an edit to the from/to names and times.

Test coverage moved with them: `map-now-layer.test.cjs` (669 lines) is new, as
are `location-banner.test.cjs`, `barangay-label.test.cjs`,
`place-photo-strip.test.cjs` and `getting-around.test.cjs`.

---

## 5. How a screen works

Every screen follows the same three steps. Learn this pattern once and the rest
of the app scripts is readable.

```
  1. MARKUP      index.html holds the element, hidden by CSS
  2. OPEN        openXSheet() / openXPane()
                   - adds body state class (place-open, pulse-open, …)
                   - hides the header, closes the other panels
                   - renders content into the element (usually async)
  3. DATA        renderX() reads the in-memory arrays that loadDataFromSupabase()
                 filled at boot, and writes HTML with escapeHtml()
```

Writes go the other way: an `admin…` function builds a row, calls Supabase,
then re-renders the list it belongs to.

### The one data load

`loadDataFromSupabase()` (in `app-map-explore-today.js`) fires once, and again
when the Backoffice opens. It issues **17 parallel selects** (each wrapped so an
optional table cannot take the directory down) and assigns module-level arrays
(`destinations`, `tribes`, `events`, `todayContent`, `huntRiddles`, …). Every
render function reads those arrays — they do not query again. If a screen looks
empty, that load failed or a table is empty; it is not a rendering bug.

### Identity: a device, not an account

There are no visitor accounts and no login. Identity is a random id in
`localStorage` (`personId()` / `personGet()`), used for:

- tribe membership and tribe chat
- event interest and event messages
- Today interest, Pulse likes, saved places

Clearing browser data resets that person. There is nothing to recover, by design.

---

## 6. Map of features to code

| Feature                         | Markup                                                                                     | Logic                                                                                                                                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Map, pins, layers, zoom         | `#map` in `index.html`                                                                     | `app-map-explore-today.js`, `mountMap`, `renderPins`, single-active-layer system                                                                                                                                                       |
| Place detail sheet              | `.dest-sheet`                                                                              | `app-place-details.js`, `openDestSheet`                                                                                                                                                                                                |
| Explore list + filters          | `#exploreSheet` (search + barangay row hidden unless `site_settings.explore_filters=true`) | `explore-model.js` (pure) + `app-map-explore-today.js`                                                                                                                                                                                 |
| Today                           | `#todayPage` (scrolls) `#todayScroll` (cards)                                              | `app-map-explore-today.js`, `openTodaySheet`, `refreshTodayPicks`; live weather/sea/sunset/moon from `app-weather.js`                                                                                                                  |
| Getting around (sheet)          | Overlay `#sanvicGettingAround` (injected)                                                  | `getting-around.js` sheet + `transport-model.js`; Today card and Explore “Transportation” chip; data in `site_settings.getting_around`; edited in Backoffice → Getting around                                                          |
| Pulse Now (map layer)           | Marker chips on `#map`                                                                     | `app-map-explore-today.js`, `refreshLivePulseNow`, `setPulseNowMapOpen` — next 4 h, 2 min refresh, map tab only                                                                                                                        |
| Tribes / Events / Lounge / Feed | `#pv2Scroll` (whole page scrolls, like The Hunt)                                           | `app-pulse.js` (feed, tribes, events, Lounge)                                                                                                                                                                                          |
| The Hunt (riddles)              | Hunt pane                                                                                  | `app-pulse-admin-my-sanvic-hunt.js`: whole photo in the card, tap → `openRiddleView` (full photo, verse, Prev/Next + swipe), 200 m GPS unlock; edited in Backoffice → The Hunt → Riddles (`adminEditRiddle` in `app-place-details.js`) |
| My Journey                      | Journey pane                                                                               | `app-pulse-admin-my-sanvic-hunt.js` (My Sanvic panel)                                                                                                                                                                                  |
| Search                          | `#searchInput`                                                                             | `app-map-explore-today.js`                                                                                                                                                                                                             |
| Tala (assistant)                | Tala sheet                                                                                 | `app-map-explore-today.js` (keyword replies) + `/api/tala-chat` (AI, optional)                                                                                                                                                         |
| Welcome page                    | Full-screen overlay after the splash                                                       | `welcome-page.js`; copy/image in `site_settings.welcome_page`, edited in Backoffice → Site (`app-place-details.js`)                                                                                                                    |
| Backoffice                      | `#adminPanelOverlay`                                                                       | `admin-studio.js` + `app-backoffice.js` + `app-place-details.js` (editors) + `app-pulse-admin-my-sanvic-hunt.js` (moderation)                                                                                                          |
| Entry questions                 | `#sanvicEntry` (native `<dialog>`)                                                         | `entry-flow.js` — ON (`DEFAULT_CONFIG.enabled = true`, one welcome step: Traveler / Local); steps/answers/next actions in `site_settings.entry_flow_v2`, editable in Backoffice → Onboarding                                           |

`admin-studio.js` defines `window.openAdminPanel`, which **overrides** the
function of the same name in `app-backoffice.js`. When changing how admin opens,
change the one in `admin-studio.js` — the app's copy is not what runs.

---

## 7. Data layer

**31 tables are queried by the client**, grouped:

- **Directory** — `destinations`, `destination_categories`, `nearby_places`,
  `amenities`, `place_details`, `place_contacts`, `place_links`,
  `place_amenities`, `place_tips`
- **Community** — `pulse_posts`, `pulse_comments`, `pulse_likes`,
  `pulse_categories`
- **Tribes & events** — `tribes`, `tribe_members`, `tribe_messages`, `events`,
  `event_interest`, `event_messages`
- **The Hunt** — `hunt_settings`, `hunt_riddles`, `hunt_rewards`
- **Today / saved** — `today_content`, `today_interest`, `my_sanvic_upcoming`,
  `saved_places`, `traveler_profiles`
- **Site & assistant** — `site_settings`, `tala_settings`, `tala_responses`,
  `tala_suggestions`

Migration history contains **22 `CREATE TABLE`, 87 `CREATE POLICY` and 11
functions**; tables that predate the history are not in those counts but are
queried by the client. The newest migration
(`20261112000000_pulse_now_location_time.sql`) only adds `lat`, `lng` and
`starts_at` to `tribes` and `events`, plus two partial indexes.

Two visitor-facing surfaces are configured in `site_settings` rows rather than
new tables: `welcome_page` (the editorial intro) and `getting_around` (terminals
and timetables, sample data until an editor saves a real one).

Storage buckets: `destination-images`, `destination-videos`, `media`,
`traveler-experiences`, `pulse-media`. Photo credits live on the rows
(`destinations.image_credit`, plus the tribe/event credit columns).

**Access control.** RLS is the control plane, not a login. The publishable key
is public by design. Content writes were opened to `anon` on 2026-11-01
(`20261101090000_open_backoffice_writes.sql`) so the Backoffice can save with no
sign-in; `20261016063448_lock_down_content_writes.sql` is the earlier, closed
state. Storage image uploads still require an authenticated admin session.

**Migrations are history, not a replayable path.** The live database is the
source of truth.

### External runtime dependencies

Both are public, keyless APIs called straight from the browser:

| Service                                  | Used for                                | Failure behaviour                  |
| ---------------------------------------- | --------------------------------------- | ---------------------------------- |
| `api.open-meteo.com` `/v1/forecast`      | temperature, weather code, wind, sunset | warn, keep editorial Today content |
| `marine-api.open-meteo.com` `/v1/marine` | wave height → sea state                 | sea state falls back to `—`        |

The Today snapshot is cached for 10 minutes, so Open-Meteo sees at most six
requests per visitor per hour.

### Tala's AI

`api/tala.js` (Vercel Function, reached at `/api/tala-chat`) and
`src/routes/api/tala-chat.ts` (dev) both delegate to `server/tala.js`:

- `OPENROUTER_API_KEY` is server-only; the browser never sees it.
- Model comes from `tala_settings.ai_model`, falling back to
  `OPENROUTER_DEFAULT_MODEL` and then `google/gemini-2.5-flash`.
- Requests are rate-limited in-process; a model override is honoured only for
  callers who pass the admin check (Backoffice "Test" button).
- With no key the endpoint reports `configured: false` and the client falls back
  to its built-in keyword replies.

---

## 8. Reading order for someone new

1. `index.html` tail — see the loader list and the deploy stamp.
2. `app-core.js` — fallback data, samples policy and live-data state.
3. `loadDataFromSupabase()` — the only data entry point.
4. `openDestSheet()` — the smallest complete screen: markup → state → render.
5. `admin-studio.js` `openAdminPanel` + one save path — the write side.
6. `explore-model.js` — the one piece of logic extracted and unit-tested.

Skip, for now: `src/`, the shadcn primitives, the AST-ish checks in
`tests/explore-model.test.cjs`.

---

## 9. Current state and known drift (2026-12-06)

- **The first visit is one screen.** `entry-flow.js` defaults to
  `enabled: true` with a single step: "Welcome to San Vicente" and Traveler /
  Local. The old pick-four and where-to-begin steps were retired at the
  partners' request (ids `feels` and `begin` are stripped from any saved flow),
  and a saved profile now only needs `identity` to count as answered. It opens
  as a native `<dialog>` after `SANVIC_SPLASH_HOLD`. Steps, answer options and
  each answer's `nextAction` are stored in `site_settings` under
  `entry_flow_v2`; the Backoffice → Onboarding tab can add, edit and delete them
  without a deploy, so a questionnaire can come back later.
- **No visitor login and no admin PIN anywhere.** The in-app Backoffice opens
  from three taps on the logo (or `?admin=1`) and has no passcode.
- **`src/` is not in the production deploy.** `vercel.json` serves
  `public/site/` with no build. If the React shell is still wanted in
  production, that is a deliberate config change, not a bug fix.
- **Formatting has drifted and `npm run lint` is red.** Two app scripts
  (`app-map-explore-today.js`, `app-weather.js`) and `tests/map-now-layer.test.cjs`
  are committed with CRLF endings — one "Delete `␍`" error per line, which alone
  accounts for 6,607 of the 6,929 `prettier/prettier` errors. `explore-ux.css` and
  `index.html` carry CRLF too (Prettier checks but ESLint ignores them). The
  remaining ~322 errors are ordinary formatting diffs in `scripts/*.mjs`,
  `app-place-details.js` (56), `welcome-page.js` (13) and four test files. Add the
  usual 2 `react-refresh` warnings in `ui/button.tsx` and `ui/toggle.tsx`, and
  `npx prettier --check .` names 13 files. This is cosmetic, not a behaviour bug —
  but a green lint is no longer a safe assumption. Fixing it means normalising line
  endings plus `prettier --write` on those files, then re-running the behaviour
  tests (which should not care).
- **`src/components/ui/` is 9 files** (button, dialog, input, label, separator,
  sheet, skeleton, toggle, tooltip). Nothing outside that folder imports them.
  Kept as scaffolding.
- **Unused direct dependencies:** `@hookform/resolvers`, `date-fns`, `zod`.
  All three predate the cleanup and are unimported; they are harmless but are
  the obvious first candidates if the dependency list is ever trimmed.
- **Tests read behaviour, not source text.** `tests/support/client.cjs` builds
  the client from the loader lists in `index.html` and `supabase-config.js` and
  matches canonicalised snippets (`has`, `count`, `after`, `between`). That is
  what allowed `app.js` to be split and formatted without rewriting assertions.
- **The app is one global scope, split into files.** The split made it
  navigable, not decoupled; real decoupling means ES modules, which needs a
  bundler the product does not have. `explore-model.js` and `admin-model.js`
  show the seam to move along when something needs extracting.
- **`README.md` and `HANDOFF.md` are the entry points**; `AGENTS.md` carries the
  short version for tooling. If you change deployment or the stack, change all
  three (and this file) in the same commit.

---

## 10. Verification baseline

Run from a clean checkout on 2026-12-06 (Node 22.22.3 / npm 10.9.8):

```bash
npm ci                    # 348 packages, ~9 s
npm run lint              # ✗ 6,929 prettier errors (CRLF drift, see §9) + 2 warnings
npx tsc --noEmit          # ✓ clean
npm test                  # ✓ 119 assertions: 115 pass, 4 skipped, 0 fail (~3.5 s)
npm run build             # ✓ Nitro → .output/ (Cloudflare-compatible), ~0.5 s
npx prettier --check .    # ✗ 13 files (same CRLF drift)
npm run dev               # ✓ Vite 8 dev server; 8080 (or the next free port)
```

The 4 skips are `tests/kmz-import.test.mjs`'s DOMParser cases — that file skips
them when the runtime has no DOM parser (plain Node). They are not failures.
Three more assertions in `tests/explore-model.test.cjs` skip when `node_modules`
is absent; after `npm ci` they run, which is why a baseline taken mid-install
reads 92/7.

Last verified: **2026-12-06**, Node 22.22.3 / npm 10.9.8.
