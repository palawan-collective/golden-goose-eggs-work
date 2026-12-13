# SANVIC Studio — admin settings map (pulled live 2026-12-13)

Source: production Supabase project `khbtdhvoghdlicgidgkc` (the one both
`golden-goose-eggs-work.vercel.app` and `sanvicph.merqato.digital` use).
Admin UI: `public/site/admin-studio.js` (14 sections) + `app-backoffice.js`,
`admin-model.js` (rules), `app-place-details.js` (editors).

Open: `/site/index.html?admin=1` or triple-tap the SANVIC.PH logo. No login.

## Admin sections → what they edit → live rows

| # | Section | Edits | Table | Live rows |
|---|---|---|---|---|
| 1 | Places | listings, status, photos, video, credits | `destinations` | 121 |
| 2 | Map & pins | coordinates / missing pins | `destinations.lat/lng` | 121 |
| 3 | Photos | upload + attach media | Storage `destination-images` | — |
| 4 | Categories | labels, colours, icons | `destination_categories` | 11 |
| 5 | Onboarding | first-visit questions (JSON) | `site_settings.entry_flow_v2` | 1 |
| 6 | Site content | hero title/subtitle, splash text, welcome page | `site_settings` | 2 |
| 7 | Tribes | groups and live plans | `tribes` | 16 |
| 8 | Events | local happenings | `events` | 8 |
| 9 | Today | briefing cards, weather, notices | `today_content` | 6 |
| 10 | My Sanvic | saved places, upcoming cards | `saved_places`, `my_sanvic_upcoming` | 5 / 0 |
| 11 | The Hunt | riddles, hints, photos, rewards | `hunt_riddles`, `hunt_rewards`, `hunt_settings` | 9 / 0 / 3 |
| 12 | Pulse posts | moderate visitor posts, categories | `pulse_posts`, `pulse_categories` | 9 / 6 |
| 13 | Tala answers | curated answers, suggestions | `tala_responses`, `tala_suggestions` | 33 / 10 |
| 14 | TALA AI | live AI switch + model | `tala_settings` | 3 |

## Key/value settings tables (the actual current values)

### `site_settings` (2 rows)
| key | value |
|---|---|
| `hero_title` | `The sea is calm today. <br><em></em>` |
| `entry_flow_v2` | JSON — `enabled: true`, 3 steps (identity → 4 picks → starting point) |

Keys the code also reads but **no row exists yet**: `hero_subtitle`,
`splash_subtext`, `splash_footer`, `welcome_page`, `explore_filters`.

### `tala_settings` (3 rows)
| key | value |
|---|---|
| `default_response` | fallback text (beaches, stays, food, island hopping…) |
| `ai_enabled` | `false` |
| `ai_model` | `cohere/north-mini-code:free` |

### `hunt_settings` (3 rows)
| key | value |
|---|---|
| `featured_dest_id` | *(empty)* |
| `points_per_unlock` | `100` |
| `welcome_msg` | *(empty)* |

### `today_content` (6 rows)
`tala_pick`, `joinable`, `notices`, `weather`, `happening`, `locals` — JSON per section.

## Content tables the admin writes to

**destinations** (121): id, name, lat, lng, category, image, images, description,
tip, rating, travel, temp, season, color, sort_order, video_url, video_type,
featured, barangay, google_business_url, image_credit, clue, hunt_spot,
status, published_at, archived_at

**place_details** (2): place_id, address, plus_code, landmark, how_to_get, hours,
best_time, price_range, price_from, price_unit, entrance_fee, check_in,
check_out, payment_methods, languages, policies, accessibility, verified_at,
verified_by, source

**place_contacts** (84): place_id, kind, value, label, sort_order
**place_links** (0): empty
**place_tips** (1): place_key, device_id, display_name, body
**nearby_places** (14): barangay, name, category, description, distance_label, icon
**amenities** (66): key, label, icon, grp, sort_order — amenity picker dictionary
**tribes** (16): title, where_text, when_text, description, cap, spots, seats_open,
tags, images, video_url, image_credit, lat, lng, starts_at, device_id
**events** (8): title, org, where_text, when_text, price, tags, description,
images, video_url, lat, lng, starts_at
**hunt_riddles** (9): slug, title, verse, lat, lng, difficulty, image_url, hint, active
**tala_responses** (33): keywords, response, category, sort_order
**tala_suggestions** (10): text, active_from_month/day, active_to_month/day

## How write access works

- No login and no PIN. The admin writes with the public publishable key.
- Allowed by RLS plus `supabase/migrations/20261101090000_open_backoffice_writes.sql`.
- Media uploads go to Storage buckets `destination-images`, `pulse-media`,
  `tribe-images`; HEIC/HEIF is converted to JPEG in the browser first.
- `event_messages` is the one admin-adjacent table that returns 401 without
  a signed-in user.

## Gaps found while pulling

1. `place_details` has 2 rows for 121 places — detail sheets are mostly empty.
2. `place_links`, `hunt_rewards`, `my_sanvic_upcoming` are empty tables.
3. `site_settings` is missing the rows for `hero_subtitle`, `splash_subtext`,
   `splash_footer`, `welcome_page` — those admin fields save but nothing shows
   until the site reads a value.
4. `tala_settings.ai_enabled = false` and `ai_model = cohere/north-mini-code:free`
   — live AI is off, and that model is a coding model, not a chat model.
5. Root `/` serves the React shell that iframes `/site/index.html`, so
   `?admin=1` only works on `/site/index.html?admin=1`.
