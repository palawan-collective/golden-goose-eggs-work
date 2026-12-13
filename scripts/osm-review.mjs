// Read-only review of what open data already knows about our places.
// Compares the live directory against OpenStreetMap via Nominatim. Nothing is
// written to Supabase. Results are cached in _data/osm-cache.json so a rerun
// does not hammer the free service.
//
//   node scripts/osm-review.mjs
//
// Output: _data/osm-review.json and _data/osm-review.html
//
// Why Nominatim and not Overpass: the public Overpass instances banned this
// address (overpass-api.de returns "permanently banned"), so the same OSM data
// is read through Nominatim at 1 request/second, which is its published limit.

import fs from "node:fs";
import path from "node:path";

const SUPABASE_URL = "https://khbtdhvoghdlicgidgkc.supabase.co";
const SUPABASE_KEY = "sb_publishable_jpdZ1_YxYDRsaGpvlcSbrg_tcJ8tAVX";
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const UA = "SANVIC-review/1.0 (agent@merqato.digital)";
const OUT_DIR = "_data";
const CACHE = path.join(OUT_DIR, "osm-cache.json");
const DELAY_MS = 1100;

const GENERIC = new Set([
  "beach", "beaches", "resort", "hotel", "hostel", "lodge", "inn", "guesthouse", "guest", "house",
  "island", "islands", "islet", "bay", "cove", "point", "cape", "rock", "rocks", "formation",
  "restaurant", "resto", "cafe", "coffee", "bar", "grill", "kitchen", "eatery", "carinderia",
  "waterfall", "falls", "spring", "river", "lake", "mountain", "hill", "viewpoint", "view",
  "park", "garden", "camp", "camping", "dive", "diving", "shop", "store", "market", "the",
  "and", "san", "santa", "sto", "nino", "vicente", "palawan", "philippines", "suites",
]);

const norm = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const tokens = (s) =>
  norm(s)
    .split(" ")
    .filter((t) => t && !GENERIC.has(t) && t.length > 2);

function dice(a, b) {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let hit = 0;
  A.forEach((t) => { if (B.has(t)) hit += 1; });
  return (2 * hit) / (A.size + B.size);
}

function km(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function places() {
  const url = `${SUPABASE_URL}/rest/v1/destinations?select=id,name,lat,lng,barangay,category&order=id`;
  const res = await fetch(url, { headers: { apikey: SUPABASE_KEY } });
  if (!res.ok) throw new Error("destinations " + res.status);
  return (await res.json()).filter((d) => Number.isFinite(Number(d.lat)) && Number.isFinite(Number(d.lng)));
}

const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, "utf8")) : {};

async function lookup(place) {
  const key = String(place.id);
  if (cache[key]) return cache[key];
  const q = [place.name, place.barangay, "San Vicente, Palawan"].filter(Boolean).join(", ");
  const url = `${NOMINATIM}?format=jsonv2&limit=5&addressdetails=1&extratags=1&namedetails=1&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { "User-Agent": UA } });
  const body = res.ok ? await res.json() : [];
  cache[key] = body;
  await sleep(DELAY_MS);
  return body;
}

const FIELDS = {
  address: (h) => {
    const a = h.address || {};
    const bits = [a.house_number, a.road, a.quarter || a.suburb || a.village || a.town].filter(Boolean);
    return bits.length ? bits.join(", ") : "";
  },
  postcode: (h) => h.address?.postcode || "",
  hours: (h) => h.extratags?.opening_hours || "",
  phone: (h) => h.extratags?.phone || h.extratags?.["contact:phone"] || "",
  website: (h) => h.extratags?.website || h.extratags?.["contact:website"] || "",
  email: (h) => h.extratags?.email || "",
  wikipedia: (h) => h.extratags?.wikipedia || h.extratags?.wikidata || "",
  description: (h) => h.extratags?.description || "",
};

const d = await places();
const rows = [];

for (const p of d) {
  const hits = await lookup(p);
  const here = { lat: Number(p.lat), lng: Number(p.lng) };
  const want = tokens(p.name);
  let best = null;
  for (const h of hits) {
    const score = dice(want, tokens(h.name || h.display_name?.split(",")[0]));
    const dist = km(here, { lat: Number(h.lat), lng: Number(h.lon) });
    if (dist > 3) continue;
    const ok = (score >= 0.55 && dist <= 0.5) || (score >= 0.85 && dist <= 3);
    if (!ok) continue;
    if (!best || score > best.score) best = { ...h, score, dist };
  }
  let match = null;
  if (best) {
    const fields = {};
    for (const [k, fn] of Object.entries(FIELDS)) {
      const v = fn(best);
      if (v) fields[k] = v;
    }
    match = {
      name: best.name || best.display_name?.split(",")[0] || "",
      kind: `${best.category}/${best.type}`,
      osm: `${best.osm_type}/${best.osm_id}`,
      lat: Number(best.lat),
      lng: Number(best.lon),
      dist: Math.round(best.dist * 1000),
      score: Math.round(best.score * 100) / 100,
      fields,
    };
  }
  rows.push({ id: p.id, name: p.name, category: p.category, barangay: p.barangay, match });
  process.stdout.write(match ? "." : "x");
}
fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1));

const matched = rows.filter((r) => r.match);
const fieldCount = {};
matched.forEach((r) => Object.keys(r.match.fields).forEach((k) => (fieldCount[k] = (fieldCount[k] || 0) + 1)));
const byCategory = {};
rows.forEach((r) => {
  byCategory[r.category] = byCategory[r.category] || { total: 0, matched: 0 };
  byCategory[r.category].total += 1;
  if (r.match) byCategory[r.category].matched += 1;
});

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, "osm-review.json"), JSON.stringify({ rows, fieldCount, byCategory }, null, 2));

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const html = `<!doctype html><meta charset="utf-8"><title>OSM coverage review — SANVIC</title>
<style>
body{font:14px/1.5 -apple-system,Segoe UI,Roboto,sans-serif;margin:0;background:#0b1220;color:#e6edf3}
header{padding:22px 26px;border-bottom:1px solid #22304a}
h1{margin:0 0 6px;font-size:20px}
.meta{color:#8aa0bd;font-size:12px}
.summary{display:flex;gap:14px;padding:16px 26px;flex-wrap:wrap}
.summary div{background:#111c2e;border:1px solid #22304a;border-radius:10px;padding:10px 14px;min-width:120px}
.summary b{display:block;font-size:20px}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{text-align:left;padding:8px 10px;border-bottom:1px solid #1b2740;vertical-align:top}
th{background:#0b1220;color:#8aa0bd;font-weight:600}
tr:hover td{background:#111c2e}
.ok{color:#5ee2b5}.no{color:#e2777a}
code{color:#e2c275}
</style>
<header><h1>OpenStreetMap coverage review</h1>
<div class="meta">Read-only. Nominatim, 1 request/second, cached in _data/osm-cache.json. Licence: ODbL, © OpenStreetMap contributors. Nothing saved to the database.</div></header>
<div class="summary">
<div><b>${matched.length}/${rows.length}</b>matched</div>
${Object.entries(fieldCount).map(([k, v]) => `<div><b>${v}</b>${k}</div>`).join("")}
</div>
<table><thead><tr><th>#</th><th>Our place</th><th>OSM match</th><th>Distance</th><th>Fields open data can fill</th></tr></thead><tbody>
${rows.map((r) => `<tr><td>${r.id}</td><td>${esc(r.name)}<br><span class="meta">${esc(r.barangay || "")} · ${esc(r.category)}</span></td>
<td>${r.match ? `<span class="ok">${esc(r.match.name)}</span><br><span class="meta">${esc(r.match.kind)} · ${esc(r.match.osm)}</span>` : '<span class="no">no match</span>'}</td>
<td>${r.match ? r.match.dist + " m" : "—"}</td>
<td>${r.match ? Object.entries(r.match.fields).map(([k, v]) => `<code>${k}</code> ${esc(String(v).slice(0, 80))}<br>`).join("") : ""}</td></tr>`).join("")}
</tbody></table>`;
fs.writeFileSync(path.join(OUT_DIR, "osm-review.html"), html);

console.log(`\n\nmatched ${matched.length} of ${rows.length}`);
console.log("fields:", fieldCount);
console.log("by category:", byCategory);
console.log("wrote _data/osm-review.json and _data/osm-review.html");
