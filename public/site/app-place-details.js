// ═══════════════════════════════════════════════════════
// PLACE DETAILS — the practical half of a listing
// ═══════════════════════════════════════════════════════
// A listing used to be a name, a photo and a description. This is where the
// things a visitor actually needs go: where it is, how to reach it, what it
// costs, how to contact it, where else it lives online, and what it has.
// Stored in five small tables rather than forty columns on destinations.
let AMENITY_VOCAB = [];
let __adminDetails = null;
let __adminContacts = [];
let __adminLinks = [];
let __adminAmenities = new Set();
let __adminPayments = new Set();
const PAYMENT_OPTIONS = ["Cash", "GCash", "Maya", "Card", "Bank transfer"];
const CONTACT_KINDS = [
  ["phone", "Phone"],
  ["mobile", "Mobile"],
  ["whatsapp", "WhatsApp"],
  ["viber", "Viber"],
  ["email", "Email"],
  ["messenger", "Messenger"],
  ["other", "Other"],
];
const LINK_KINDS = [
  ["website", "Website"],
  ["menu", "Menu"],
  ["order", "Order online"],
  ["reserve", "Book a table"],
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["tiktok", "TikTok"],
  ["youtube", "YouTube"],
  ["google", "Google Profile"],
  ["booking", "Booking.com"],
  ["agoda", "Agoda"],
  ["airbnb", "Airbnb"],
  ["messenger", "Messenger"],
  ["other", "Other"],
];
const AMENITY_GROUP_ORDER = [
  "Room",
  "Facilities",
  "Food",
  "Activities",
  "Services",
  "Policies",
  "Access",
];

// ── The card contract ───────────────────────────────────────────────────────
// One shared order for the admin form, the public card and anything that fills
// a listing later. The admin writes it in this order; the card renders it in
// this order. A block switched off keeps its data and disappears from the card.
const CARD_BLOCKS = [
  ["gallery", "Photo gallery", "The swipe strip, counter and thumbnails."],
  ["facts", "Quick facts row", "Hours, check-in and out, languages. Never a price."],
  ["actions", "Action buttons", "Call, Directions, Share, Save."],
  ["about", "About", "The description."],
  ["rooms", "Rooms", "Room types and what each one has."],
  ["facilities", "Facilities", "The icon chips."],
  ["know", "Good to know", "Payment, languages, house rules."],
  ["where", "Where it is", "Address, landmark, how to arrive."],
  ["book", "Where to book", "The channel links."],
];

// ── One card, tuned per category ────────────────────────────────────────────
// Every listing gets the same blocks in the same order; the category only
// decides which of them exist and what they are headed. A guesthouse has room
// types and check-in times, a beach has neither, and a restaurant's links are
// a menu rather than a booking channel. The editor and the public card both
// read this table, so a label can never say one thing in one place and another
// on the card. Unknown categories fall back to the plain version.
const CATEGORY_CARDS = {
  stays: {
    stay: true,
    open: "Check-in and check-out",
    book: "Where to book",
    has: "What it has",
    factsNote: "Hours, check-in and out, languages. Never a price.",
    bookNote: "Booking.com, Agoda, Airbnb, the property's own page.",
  },
  food: {
    open: "When it's open",
    book: "Menu and booking",
    has: "What it has",
    factsNote: "Opening hours, best time to eat, languages.",
    bookNote: "Menu, Facebook page, a table booking link.",
  },
  nightlife: {
    open: "When it's open",
    book: "Menu and booking",
    has: "What it has",
    factsNote: "Opening hours, best night to go, languages.",
    bookNote: "Facebook page, table booking, an event link.",
  },
  beaches: {
    open: "When to go",
    book: "Tours and guides",
    has: "What's here",
    factsNote: "Entrance fee, best time, how to reach it.",
    bookNote: "Boatmen, guides and operators who go here.",
  },
  islands: {
    open: "When to go",
    book: "Tours and guides",
    has: "What's here",
    factsNote: "Boat time, best season, what it costs.",
    bookNote: "Boatmen, guides and operators who go here.",
  },
  nature: {
    open: "When to go",
    book: "Tours and guides",
    has: "What's here",
    factsNote: "Best time, entrance fee, how to reach it.",
    bookNote: "Guides and operators who go here.",
  },
  waterfalls: {
    open: "When to go",
    book: "Tours and guides",
    has: "What's here",
    factsNote: "Best time, entrance fee, how to reach it.",
    bookNote: "Guides and operators who go here.",
  },
  adventure: {
    open: "When to go",
    book: "Tours and guides",
    has: "What's here",
    factsNote: "Best season, difficulty, what it costs.",
    bookNote: "Operators, guides, rental shops.",
  },
  sport: {
    open: "When it's open",
    book: "Book or enquire",
    has: "What it has",
    factsNote: "Hours, best time, what it costs.",
    bookNote: "Venue page, coach or club contact.",
  },
  services: {
    open: "When it's open",
    book: "Find them online",
    has: "What it offers",
    factsNote: "Opening hours, what they handle.",
    bookNote: "Website, Facebook page, a booking form.",
  },
  stops: {
    open: "When it's open",
    book: "Find them online",
    has: "What it offers",
    factsNote: "Opening hours, what they sell.",
    bookNote: "Website, Facebook page, delivery link.",
  },
};

function cardPlanFor(category) {
  const key = String(category || "").trim();
  const c =
    CATEGORY_CARDS[key] || {
      open: "When it's open",
      book: "Find them online",
      has: "What it has",
      factsNote: "Hours, what it costs, languages.",
      bookNote: "Website, Facebook page, a booking link.",
    };
  return {
    cat: key,
    isStay: !!c.stay,
    open: c.open,
    book: c.book,
    has: c.has,
    factsNote: c.factsNote,
    bookNote: c.bookNote,
  };
}

// The switches in Card layout, in the order the editor shows its sections.
function cardBlocksFor(category) {
  const plan = cardPlanFor(category);
  return CARD_BLOCKS.filter((b) => b[0] !== "rooms" || plan.isStay).map((b) => {
    const key = b[0];
    const label =
      key === "book"
        ? plan.book
        : key === "facilities"
          ? plan.has
          : b[1];
    const note =
      key === "facts" ? plan.factsNote : key === "book" ? plan.bookNote : b[2];
    return [key, label, note];
  });
}

function adminCategoryNow() {
  // While a new place's form is being built, the DOM still holds the previous
  // place's form, so the category select is stale. The studio seeds the real
  // category (and the form key it belongs to) before asking for this HTML;
  // prefer that whenever the select in the page is not the current form's.
  const seed = window.__adminSeed || {};
  const el = document.getElementById("adfCat");
  if (el) {
    const form = el.closest ? el.closest(".admin-dest-editor") : null;
    const stale =
      form &&
      form.dataset.editorKey &&
      seed.formKey &&
      form.dataset.editorKey !== seed.formKey;
    if (!stale) return el.value || "";
    if (seed.cat) return seed.cat;
  }
  return seed.cat || "";
}

// The price is a decision, not a field: the same night costs different amounts
// on Booking.com, Agoda, Airbnb and at the front desk.
const PRICE_MODES = [
  ["hidden", "Don't show a number", "No price anywhere on the card. The channel links carry it instead."],
  ["from", "From price", "\u201cFrom \u20b1850 a night\u201d \u2014 the lowest rate you would actually accept."],
  ["range", "Range", "\u201c\u20b1850 \u2013 \u20b12,200 a night\u201d \u2014 cheapest room to best room."],
  ["fixed", "One fixed rate", "Only when there really is a single price for everyone."],
];

const COOLING_OPTIONS = [
  ["", "\u2014"],
  ["aircon", "Air-con"],
  ["fan", "Fan"],
  ["both", "Air-con + fan"],
  ["none", "Neither"],
];
const BATH_OPTIONS = [
  ["", "\u2014"],
  ["private", "Private bath"],
  ["shared", "Shared bath"],
  ["none", "No bath"],
];

let __adminRooms = [];
let __adminBlocks = {}; // block key -> true when switched OFF
let __adminPriceMode = "hidden"; // hidden | from | range | fixed
let __adminCardReady = false; // the two new columns + place_rooms exist
let __adminProbeDone = false;
let __adminBlockOpen = {}; // survives a re-render of the extras box
let __adminExtrasCache = {}; // typed values survive too

async function loadAmenityVocab() {
  if (AMENITY_VOCAB.length) return AMENITY_VOCAB;
  try {
    const { data, error } = await sb
      .from("amenities")
      .select("key,label,icon,grp,sort_order")
      .order("sort_order", { ascending: true });
    if (error) throw error;
    AMENITY_VOCAB = data || [];
  } catch (err) {
    console.warn("[SANVIC] Amenity list failed to load:", err);
  }
  return AMENITY_VOCAB;
}

// Everything that hangs off one place, in a single request: all four child
// tables reference the place itself, so they come back together.
async function adminFetchPlaceExtras(id) {
  __adminDetails = null;
  __adminContacts = [];
  __adminLinks = [];
  __adminAmenities = new Set();
  __adminPayments = new Set();
  __adminRooms = [];
  __adminBlocks = {};
  __adminPriceMode = "hidden";
  __adminExtrasCache = {};
  __adminSkipCapture = 1;
  if (id === "new" || id == null) {
    await adminProbeCardSchema();
    return;
  }
  await adminProbeCardSchema();
  const cols = __adminCardReady
    ? "id,place_details(*),place_contacts(*),place_links(*),place_amenities(*),place_rooms(*)"
    : "id,place_details(*),place_contacts(*),place_links(*),place_amenities(*)";
  try {
    const { data, error } = await sb.from("destinations").select(cols).eq("id", id).maybeSingle();
    if (error) throw error;
    if (!data) return;
    __adminDetails =
      (data.place_details && data.place_details[0]) ||
      (Array.isArray(data.place_details) ? null : data.place_details) ||
      null;
    __adminContacts = (data.place_contacts || []).sort(
      (a, b) => (a.sort_order || 0) - (b.sort_order || 0),
    );
    __adminLinks = (data.place_links || []).sort(
      (a, b) => (a.sort_order || 0) - (b.sort_order || 0),
    );
    __adminAmenities = new Set((data.place_amenities || []).map((r) => r.amenity_key));
    __adminPayments = new Set((__adminDetails && __adminDetails.payment_methods) || []);
    __adminRooms = (data.place_rooms || [])
      .slice()
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    const det = __adminDetails || {};
    __adminBlocks = {};
    (det.card_blocks || []).forEach((k) => {
      __adminBlocks[k] = true;
    });
    __adminPriceMode = det.price_mode || "hidden";
  } catch (err) {
    console.warn("[SANVIC] Place details failed to load:", err);
  }
}

// Two questions, asked once: does place_details carry the card columns, and
// does place_rooms exist? Until the migration is applied both answers are no,
// the editor keeps working, and the blocks that need them say so plainly
// instead of failing silently on save.
async function adminProbeCardSchema() {
  if (__adminProbeDone) return __adminCardReady;
  __adminProbeDone = true;
  try {
    const { error } = await sb.from("place_details").select("price_mode,card_blocks").limit(1);
    if (error) {
      __adminCardReady = false;
      return false;
    }
    const { error: roomsErr } = await sb.from("place_rooms").select("id").limit(1);
    __adminCardReady = !roomsErr;
  } catch (e) {
    __adminCardReady = false;
  }
  return __adminCardReady;
}

function adminPlaceField(id, label, value, placeholder, hint) {
  return `<div class="admin-field"><label>${label}</label>
    <input id="${id}" value="${escapeHtml(value || "")}" placeholder="${escapeHtml(placeholder || "")}">
    ${hint ? `<div class="admin-hint">${hint}</div>` : ""}</div>`;
}

function adminContactsHtml() {
  return `<div class="admin-field"><label>Phones &amp; messages</label>
    <div class="admin-rows">
      ${__adminContacts
        .map(
          (c, i) => `
        <div class="admin-row">
          <select onchange="__adminContacts[${i}].kind=this.value" style="max-width:130px">
            ${CONTACT_KINDS.map(([k, l]) => `<option value="${k}"${c.kind === k ? " selected" : ""}>${l}</option>`).join("")}
          </select>
          <input value="${escapeHtml(c.value || "")}" placeholder="e.g. 0917 000 0000" oninput="__adminContacts[${i}].value=this.value">
          <input value="${escapeHtml(c.label || "")}" placeholder="Label (Front desk)" oninput="__adminContacts[${i}].label=this.value" style="max-width:150px">
          <button type="button" class="admin-row-x" onclick="adminRemoveContact(${i})" aria-label="Remove">${lucideSvg("trash-2", 14)}</button>
        </div>`,
        )
        .join("")}
    </div>
    <button type="button" class="admin-add-btn" onclick="adminAddContact()">+ Add contact</button>
  </div>`;
}
function adminAddContact() {
  __adminContacts.push({ kind: "phone", value: "", label: "" });
  renderAdminPlaceExtras();
}
function adminRemoveContact(i) {
  __adminContacts.splice(i, 1);
  renderAdminPlaceExtras();
}

function adminLinksHtml() {
  return `<div class="admin-field"><label>Online</label>
    <div class="admin-rows">
      ${__adminLinks
        .map(
          (l, i) => `
        <div class="admin-row">
          <select onchange="__adminLinks[${i}].kind=this.value" style="max-width:140px">
            ${LINK_KINDS.map(([k, lab]) => `<option value="${k}"${l.kind === k ? " selected" : ""}>${lab}</option>`).join("")}
          </select>
          <input value="${escapeHtml(l.url || "")}" placeholder="https://…" oninput="__adminLinks[${i}].url=this.value">
          <button type="button" class="admin-row-x" onclick="adminRemoveLink(${i})" aria-label="Remove">${lucideSvg("trash-2", 14)}</button>
        </div>`,
        )
        .join("")}
    </div>
    <button type="button" class="admin-add-btn" onclick="adminAddLink()">+ Add link</button>
  </div>`;
}
function adminAddLink() {
  __adminLinks.push({ kind: "facebook", url: "", label: "" });
  renderAdminPlaceExtras();
}
function adminRemoveLink(i) {
  __adminLinks.splice(i, 1);
  renderAdminPlaceExtras();
}

function adminAmenitiesHtml() {
  if (!AMENITY_VOCAB.length) {
    return `<div class="admin-field"><div class="admin-hint">Loading the amenity list…</div></div>`;
  }
  const groups = AMENITY_GROUP_ORDER.filter((g) => AMENITY_VOCAB.some((a) => a.grp === g));
  const others = AMENITY_VOCAB.filter((a) => AMENITY_GROUP_ORDER.indexOf(a.grp) < 0)
    .map((a) => a.grp)
    .filter((v, i, arr) => v && arr.indexOf(v) === i);
  return `<div class="admin-field">
    <div class="admin-hint" style="margin:0 0 10px">Tick what the place actually has.</div>
    ${groups
      .concat(others)
      .map(
        (g) => `
      <div class="admin-amenity-group">
        <div class="admin-amenity-title">${escapeHtml(g || "Other")}</div>
        <div class="admin-amenity-list">
          ${AMENITY_VOCAB.filter((a) => (a.grp || "Other") === (g || "Other"))
            .map(
              (a) => `
            <label class="admin-amenity">
              <input type="checkbox" ${__adminAmenities.has(a.key) ? "checked" : ""} onchange="adminToggleAmenity('${a.key}',this.checked)">
              <span>${a.icon ? lucideSvg(a.icon, 13) : ""} ${escapeHtml(a.label)}</span>
            </label>`,
            )
            .join("")}
        </div>
      </div>`,
      )
      .join("")}
  </div>`;
}
function adminToggleAmenity(key, on) {
  if (on) __adminAmenities.add(key);
  else __adminAmenities.delete(key);
}

// Block 2, the half that lives in place_details rather than destinations.
function adminPlaceWhereFieldsHtml() {
  const d = __adminDetails || {};
  return `
    ${adminPlaceField("adpAddress", "Street address or landmark", d.address, "Sitio Marikit, Barangay Poblacion")}
    ${adminPlaceField("adpLandmark", "Nearest landmark", d.landmark, "Beside the church, 200 m past the port")}
    <div class="admin-field"><label>How to get there</label>
      <textarea id="adpHowTo" rows="2" placeholder="Tricycle from Poblacion, 15 minutes, ₱150. Boat from Port Barton in high season.">${escapeHtml(d.how_to_get || "")}</textarea>
      <div class="admin-hint">The route, not the address. Written the way you would tell a friend.</div></div>`;
}

function adpSchemaNotice() {
  if (__adminCardReady) return "";
  return `<div class="admin-notice warning" style="margin-bottom:14px">
    <strong>Rooms and the card switches are not switched on yet.</strong>
    Every other field saves normally. To enable them, run
    <code>supabase/migrations/20261213090000_place_rooms_and_card_layout.sql</code>
    in the Supabase SQL editor, then reload this page.</div>`;
}

// ── Card layout: which blocks of the public card are switched on ───────────
// What "complete" means, said honestly: the card's own blocks. The old check
// looked at six destination columns and called an empty place complete.
function adminCardStatus() {
  const det = __adminDetails || {};
  const cat = adminCategoryNow();
  const plan = cardPlanFor(cat);
  const seed = window.__adminSeed || {};
  const domVal = (id) => {
    const el = document.getElementById(id);
    return el ? String(el.value || "") : "";
  };
  const photos = typeof window.__adminPhotoCount === "function" ? window.__adminPhotoCount() : 0;
  const rows = [];
  const add = (key, label, ok) => rows.push({ key: key, label: label, ok: !!ok });
  add("gallery", "photos", photos > 0);
  add(
    "facts",
    "quick facts",
    __adminRooms.length || det.check_in || det.check_out || domVal("adpHours"),
  );
  add(
    "actions",
    "a phone or message contact",
    __adminContacts.some((c) => String(c.value || "").trim()),
  );
  add("about", "description", domVal("adfDesc") || String(seed.desc || "").trim());
  if (plan.isStay) add("rooms", "room types", __adminRooms.length);
  add("facilities", "facilities", __adminAmenities.size);
  add(
    "know",
    "payment or languages",
    __adminPayments.size || (det.languages || []).length || det.policies,
  );
  add("where", "address or landmark", det.address || det.landmark || det.how_to_get);
  add("book", "a booking or contact link", __adminLinks.length);
  return {
    rows: rows,
    ready: rows.filter((r) => r.ok).length,
    missing: rows.filter((r) => !r.ok).map((r) => r.label),
  };
}

function adminMeterHtml() {
  const st = adminCardStatus();
  return `<div class="admin-meterhead"><b>${st.ready} of ${st.rows.length} blocks ready to show</b><span>${
    st.missing.length
      ? "Missing: " + escapeHtml(st.missing.join(", "))
      : "Every block the card needs has something in it."
  }</span></div>
  <div class="admin-meter" role="img" aria-label="${st.ready} of ${st.rows.length} card blocks ready">${st.rows
    .map((r) => `<i class="${r.ok ? "on" : ""}" data-block="${escapeHtml(r.label)}"></i>`)
    .join("")}</div>`;
}

function renderAdminMeter() {
  const box = document.getElementById("adpMeter");
  if (box) box.innerHTML = adminMeterHtml();
}

document.addEventListener(
  "input",
  function (event) {
    const t = event.target;
    if (t && t.closest && t.closest("#adminBody .admin-dest-editor")) renderAdminMeter();
  },
  true,
);

function adminCardLayoutHtml() {
  const blocks = cardBlocksFor(adminCategoryNow());
  return `<div id="adpMeter" class="admin-meterwrap">${adminMeterHtml()}</div>
  <details class="admin-form-section-card" data-blk="layout"${__adminBlockOpen["layout"] ? " open" : ""}>
    <summary>Card layout <span class="admin-cardcount">${blocks.filter((b) => !__adminBlocks[b[0]]).length} of ${blocks.length} shown</span></summary>
    <div class="admin-section-body">
      <p class="admin-hint" style="margin-top:0">Nothing here deletes anything. Switch a block off and the data stays saved — it just stops appearing on the card. Switch it back on and it returns. You can change this any day.</p>
      ${blocks
        .map(
          ([key, label, note]) => `
        <div class="admin-switchrow">
          <span class="admin-switchrow-text"><b>${escapeHtml(label)}</b><span>${escapeHtml(note)}</span></span>
          <button type="button" class="admin-switch" role="switch" aria-checked="${__adminBlocks[key] ? "false" : "true"}"
            aria-label="${escapeHtml(label)} on the card" onclick="adminToggleCardBlock('${key}')"></button>
        </div>`,
        )
        .join("")}
      ${adpSchemaNotice()}
    </div>
  </details>`;
}
function adminToggleCardBlock(key) {
  if (__adminBlocks[key]) delete __adminBlocks[key];
  else __adminBlocks[key] = true;
  renderAdminCardLayout();
}

function adminRoomsHtml(num) {
  const plan = cardPlanFor(adminCategoryNow());
  if (!plan.isStay) return "";
  const total = __adminRooms.reduce((n, r) => n + (Number(r.room_count) || 0), 0);
  return `<details class="admin-form-section-card" data-blk="rooms"${__adminBlockOpen["rooms"] ? " open" : ""}>
    <summary>${num}. Rooms &amp; rates <span class="admin-cardcount">${__adminRooms.length} type${__adminRooms.length === 1 ? "" : "s"}${total ? " \u00b7 " + total + " rooms" : ""}</span></summary>
    <div class="admin-section-body">
      <p class="admin-hint" style="margin-top:0">One row per room type, not per room. A guesthouse with four fan huts and two air-con huts is two rows. Add as many as the property actually has.</p>
      ${
        __adminRooms.length
          ? __adminRooms
              .map(
                (r, i) => `
        <div class="admin-room">
          <div class="admin-room-head"><span>Room type ${i + 1}</span><button type="button" class="admin-row-x" onclick="adminRemoveRoom(${i})" aria-label="Remove this room type">${lucideSvg("trash-2", 14)}</button></div>
          <div class="admin-field"><label>Name the guest sees</label><input value="${escapeHtml(r.name || "")}" placeholder="Fan hut, twin" oninput="__adminRooms[${i}].name=this.value"></div>
          <div class="admin-pair">
            <div class="admin-field"><label>Sleeps</label><input type="number" min="1" step="1" value="${r.sleeps != null ? escapeHtml(String(r.sleeps)) : ""}" placeholder="2" oninput="__adminRooms[${i}].sleeps=this.value"></div>
            <div class="admin-field"><label>How many</label><input type="number" min="0" step="1" value="${r.room_count != null ? escapeHtml(String(r.room_count)) : ""}" placeholder="8" oninput="__adminRooms[${i}].room_count=this.value"></div>
          </div>
          <div class="admin-pair">
            <div class="admin-field"><label>Bathroom</label><select onchange="__adminRooms[${i}].bath=this.value">
              ${BATH_OPTIONS.map(([v, l]) => `<option value="${v}"${(r.bath || "") === v ? " selected" : ""}>${l}</option>`).join("")}
            </select></div>
            <div class="admin-field"><label>Cooling</label><select onchange="__adminRooms[${i}].cooling=this.value">
              ${COOLING_OPTIONS.map(([v, l]) => `<option value="${v}"${(r.cooling || "") === v ? " selected" : ""}>${l}</option>`).join("")}
            </select></div>
          </div>
          <div class="admin-field${__adminPriceMode === "hidden" ? " admin-field-muted" : ""}"><label>Rate ₱ / night</label>
            <input type="number" min="0" step="50" inputmode="numeric" value="${r.rate != null ? escapeHtml(String(r.rate)) : ""}" placeholder="850" oninput="__adminRooms[${i}].rate=this.value">
            <div class="admin-hint">${__adminPriceMode === "hidden" ? "Saved, but hidden while the card is set not to show a price." : "This is what the card quotes for this room type."}</div></div>
          <div class="admin-field"><label>Anything else <span class="admin-opt">optional</span></label><input value="${escapeHtml(r.note || "")}" placeholder="Shared veranda, no hot water" oninput="__adminRooms[${i}].note=this.value"></div>
        </div>`,
              )
              .join("")
          : '<p class="admin-hint">No room types yet. If you would rather not break it down, leave this empty — the card simply leaves the Rooms block out.</p>'
      }
      <button type="button" class="admin-add-btn" onclick="adminAddRoom()">+ Add room type</button>
      ${adpSchemaNotice()}
    </div>
  </details>`;
}
function adminAddRoom() {
  __adminRooms.push({
    name: "",
    sleeps: "",
    bath: "",
    cooling: "",
    room_count: "",
    rate: "",
    note: "",
  });
  renderAdminRooms();
}
function adminRemoveRoom(i) {
  __adminRooms.splice(i, 1);
  renderAdminRooms();
}
function adminSetPriceMode(mode) {
  __adminPriceMode = mode;
  renderAdminPlaceExtras();
}

// Blocks 2 to 8, in the order an admin thinks about a place: what it is,
// when it is open, what it costs, what it has, how to reach it, where it
// lives online. Block 1 (Identity and photos) and the last block (Where it
// is) live in admin-studio.js. The numbering is counted, not typed: a beach
// has no rooms section, so it must not have a gap.
function adminPlaceExtrasHtml() {
  const d = __adminDetails || {};
  const plan = cardPlanFor(adminCategoryNow());
  const hidePrice = __adminPriceMode === "hidden";
  let n = 2;
  const nAbout = n++;
  const nOpen = n++;
  const nRooms = plan.isStay ? n++ : 0;
  const nPrice = n++;
  const nHas = n++;
  const nContact = n++;
  const nLinks = n++;
  return `
    <details class="admin-form-section-card" data-blk="about"${__adminBlockOpen["about"] !== false ? " open" : ""}>
      <summary>${nAbout}. About</summary>
      <div class="admin-section-body">
        <div class="admin-field"><label for="adfDesc">Description <span class="admin-required">*</span></label>
          <textarea id="adfDesc" rows="4" placeholder="What is this place, and why should someone stay, eat or visit here?">${adpSeed("desc")}</textarea>
          <p class="admin-field-error" id="adfDescError"></p>
          <div class="admin-hint">Shown on the card under About.</div></div>
        <div class="admin-field"><label for="adfTip">Visitor tip</label>
          <textarea id="adfTip" rows="3" placeholder="Access, hours, fees, cash, road or weather advice">${adpSeed("tip")}</textarea>
          <div class="admin-hint">The one thing you would tell a friend before they go.</div></div>
      </div>
    </details>

    <details class="admin-form-section-card" data-blk="open"${__adminBlockOpen["open"] ? " open" : ""}>
      <summary>${nOpen}. ${escapeHtml(plan.open)}</summary>
      <div class="admin-section-body">
        <p class="admin-hint" style="margin-top:0">${
          plan.isStay
            ? "The hours someone can turn up, and the times a guest can check in and out."
            : "When it is open, and the best time of day or year to turn up."
        }</p>
        ${adminPlaceField(
          "adpHours",
          plan.isStay ? "Front desk or gate hours" : "Opening hours",
          d.hours,
          plan.isStay ? "Front desk 7am to 9pm" : "Daily 7am to 9pm, closed Mondays",
        )}
        ${
          plan.isStay
            ? `<div class="admin-pair">
          <div class="admin-field"><label>Check-in</label><input id="adpCheckIn" value="${escapeHtml(d.check_in || "")}" placeholder="2:00 pm"></div>
          <div class="admin-field"><label>Check-out</label><input id="adpCheckOut" value="${escapeHtml(d.check_out || "")}" placeholder="12 noon"></div>
        </div>`
            : ""
        }
        ${adminPlaceField("adpBestTime", "Best time to go", d.best_time, "Low tide in the morning, sunset on the west side")}
        <div class="admin-pair">
          <div class="admin-field"><label>Best season <span class="admin-opt">optional</span></label><input id="adfSeason" value="${adpSeed("season")}" placeholder="November to May"></div>
          <div class="admin-field"><label>Typical temperature <span class="admin-opt">optional</span></label><input id="adfTemp" value="${adpSeed("temp")}" placeholder="29°C"></div>
        </div>
      </div>
    </details>

    ${plan.isStay ? adminRoomsHtml(nRooms) : ""}

    <details class="admin-form-section-card" data-blk="price"${__adminBlockOpen["price"] ? " open" : ""}>
      <summary>${nPrice}. Price &amp; payment <span class="admin-cardcount">${hidePrice ? "price hidden" : "price shown"}</span></summary>
      <div class="admin-section-body">
        <p class="admin-hint" style="margin-top:0">${
          plan.isStay
            ? "Booking.com, Agoda, Airbnb and the front desk all charge different amounts for the same night. So the card need not quote one. Pick what it should say \u2014 you can change it any time."
            : "A price here is only a starting point \u2014 it changes with the season, the operator and the package. Pick what the card should say, or hide it and let the links carry it."
        }</p>
        <div class="admin-pricemodes">
          ${PRICE_MODES.map(
            ([mode, title, note]) => `
            <button type="button" class="admin-pricemode${__adminPriceMode === mode ? " on" : ""}" role="radio" aria-checked="${__adminPriceMode === mode}" onclick="adminSetPriceMode('${mode}')">
              <span class="admin-pricemode-dot"></span>
              <span class="admin-pricemode-text"><b>${escapeHtml(title)}${mode === "hidden" ? ' <span class="admin-rec">recommended</span>' : ""}</b><span>${escapeHtml(note)}</span></span>
            </button>`,
          ).join("")}
        </div>
        <div class="admin-field"><label>Note under the price <span class="admin-opt">optional</span></label>
          <input id="adpPriceNote" value="${escapeHtml(d.price_note || "")}" placeholder="Rates differ by channel and season.">
          <div class="admin-hint">Shown under the details when a price is on, and instead of a price when it is off.</div></div>
        <div class="admin-pair">
          <div class="admin-field"><label>From price</label><input id="adpPriceFrom" inputmode="decimal" value="${d.price_from != null ? escapeHtml(String(d.price_from)) : ""}" placeholder="850"${hidePrice ? " disabled" : ""}></div>
          <div class="admin-field"><label>Per</label>
            <select id="adpPriceUnit"${hidePrice ? " disabled" : ""}>
              ${["", "night", "person", "plate", "trip", "hour"].map((v) => `<option value="${v}"${(d.price_unit || "") === v ? " selected" : ""}>${v || "—"}</option>`).join("")}
            </select></div>
        </div>
        ${hidePrice ? '<div class="admin-hint">Price is hidden right now \u2014 the links carry the live price. Choose an option above to show a number.</div>' : ""}
        ${adminPlaceField("adpEntrance", "Entrance or day fee", d.entrance_fee, "₱50 per person, guides ₱500")}
        <div class="admin-field"><label>Payment accepted</label>
          <div class="admin-amenity-list">
            ${PAYMENT_OPTIONS.map(
              (p) => `
              <label class="admin-amenity">
                <input type="checkbox" ${__adminPayments.has(p) ? "checked" : ""} onchange="adminTogglePayment('${p}',this.checked)">
                <span>${escapeHtml(p)}</span>
              </label>`,
            ).join("")}
          </div>
        </div>
        <div class="admin-field"><label>${plan.isStay ? "House rules, deposit or cancellation policy" : "Anything visitors should know first"}</label>
          <textarea id="adpPolicies" rows="2" placeholder="${plan.isStay ? "50% deposit to hold a room. Free cancellation 7 days before. No loud music after 10pm." : "Cash only. Bring your own towel. No shade past the tree line."}">${escapeHtml(d.policies || "")}</textarea></div>
        ${adpSchemaNotice()}
      </div>
    </details>

    <details class="admin-form-section-card" data-blk="has"${__adminBlockOpen["has"] ? " open" : ""}>
      <summary>${nHas}. ${escapeHtml(plan.has)}</summary>
      <div class="admin-section-body">
        ${adminAmenitiesHtml()}
        ${adminPlaceField("adpAccess", "Accessibility", d.accessibility, "Two ground floor rooms, step-free path to the restaurant")}
      </div>
    </details>

    <details class="admin-form-section-card" data-blk="contact"${__adminBlockOpen["contact"] ? " open" : ""}>
      <summary>${nContact}. Contact</summary>
      <div class="admin-section-body">
        ${adminContactsHtml()}
        ${adminPlaceField("adpLanguages", "Languages spoken", (d.languages || []).join(", "), "English, Filipino, Cuyonon")}
        <div class="admin-hint">Separate them with commas. Shown as a list on the card.</div>
      </div>
    </details>

    <details class="admin-form-section-card" data-blk="links"${__adminBlockOpen["links"] ? " open" : ""}>
      <summary>${nLinks}. Links <span class="admin-cardcount">${__adminLinks.length} added</span></summary>
      <div class="admin-section-body">
        <p class="admin-hint" style="margin-top:0">${
          plan.isStay
            ? "Pick what the link is for, then paste it. The card draws the right icon from the type \u2014 you never choose an icon. Leave the sub-line blank and the card says \u201cCheck live price\u201d instead of quoting one."
            : `These become the card\u2019s \u201c${escapeHtml(plan.book)}\u201d block. The card draws the right icon from the type \u2014 you never choose an icon.`
        }</p>
        <div class="admin-field"><label>Google Business Profile URL <span class="admin-opt">optional</span></label>
          <input id="adfGbp" placeholder="https://www.google.com/maps/place/..." oninput="adminParseGbpLink()">
          <div id="adfGbpStatus" class="admin-hint">The public “See on Google” button uses this. Ordinary links go in the list below.</div></div>
        ${adminLinksHtml()}
      </div>
    </details>`;
}

// Values that belong to destinations and are owned by the studio form. The
// studio seeds them before it asks for this HTML, because at string-build time
// the inputs it already rendered are not in the DOM yet.
function adpSeed(key) {
  const seed = window.__adminSeed || {};
  return escapeHtml(seed[key] == null ? "" : String(seed[key]));
}
function adminTogglePayment(p, on) {
  if (on) __adminPayments.add(p);
  else __adminPayments.delete(p);
}
let __adminSkipCapture = 0;

function adpCaptureValues() {
  if (__adminSkipCapture > 0) return;
  ["adpWhere", "adpExtras", "adpInternal"].forEach(function (cid) {
    const box = document.getElementById(cid);
    if (!box) return;
    box.querySelectorAll("input[id], textarea[id], select[id]").forEach(function (el) {
      if (el.type === "checkbox" || el.type === "radio" || el.type === "file") return;
      __adminExtrasCache[el.id] = el.value;
    });
  });
}
function adpRestoreValues() {
  Object.keys(__adminExtrasCache).forEach(function (id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = __adminExtrasCache[id];
  });
}

// One capture, one render, one restore — the containers below share the state
// that the repeaters edit, so re-rendering them separately loses typing.
function renderAdminPlaceExtras() {
  adpCaptureValues();
  const box = document.getElementById("adpExtras");
  if (box) box.innerHTML = adminPlaceExtrasHtml();
  renderAdminCardLayout();
  const where = document.getElementById("adpWhere");
  if (where) where.innerHTML = adminPlaceWhereFieldsHtml();
  const internal = document.getElementById("adpInternal");
  if (internal) internal.innerHTML = adminPlaceInternalHtml();
  adpRestoreValues();
  if (__adminSkipCapture > 0) __adminSkipCapture = 0;
  renderAdminMeter();
}

function renderAdminRooms() {
  const box = document.getElementById("adpExtras");
  if (!box) return;
  adpCaptureValues();
  box.innerHTML = adminPlaceExtrasHtml();
  adpRestoreValues();
  // The Where block lives in admin-studio.js; its number depends on whether
  // this category has a rooms block, so renumber it on a category change.
  const whereTitle = document.getElementById("adpWhereTitle");
  if (whereTitle)
    whereTitle.textContent =
      (cardPlanFor(adminCategoryNow()).isStay ? 9 : 8) + ". Where it is";
  renderAdminMeter();
}

function renderAdminCardLayout() {
  const box = document.getElementById("adpLayout");
  if (box) box.innerHTML = adminCardLayoutHtml();
}

// A <details> keeps its own open/closed state; a re-render would throw it away,
// so it is remembered here and written back into the markup.
document.addEventListener(
  "toggle",
  function (event) {
    const el = event.target;
    if (el && el.tagName === "DETAILS" && el.dataset && el.dataset.blk) {
      __adminBlockOpen[el.dataset.blk] = !!el.open;
    }
  },
  true,
);

// The rooms block only exists for Accommodation, so a category change has to
// re-render it rather than leave a stale "accommodation only" note behind.
document.addEventListener("change", function (event) {
  if (event.target && event.target.id === "adfCat") renderAdminRooms();
});

function adminPlaceInternalHtml() {
  const d = __adminDetails || {};
  return `
      <div class="admin-grid-2">
        ${adminPlaceField("adpSource", "Where this came from", d.source, "Owner, Google profile, OSM, local office")}
        ${adminPlaceField("adpVerifiedBy", "Checked by", d.verified_by, "Your name")}
      </div>
      ${adminPlaceField("adpPlus", "Plus code (optional)", d.plus_code, "7Q34+XX San Vicente")}
      <div class="admin-field">
        <label class="admin-amenity" style="width:auto;display:inline-flex">
          <input type="checkbox" id="adpVerified" ${d.verified_at ? "checked" : ""}>
          <span>Details confirmed with the property</span>
        </label>
        <div class="admin-hint">${d.verified_at ? "Last confirmed " + escapeHtml(String(d.verified_at).slice(0, 10)) + ". Unticking clears the date." : "Tourist information goes stale. Tick this when someone actually checked it."}</div>
      </div>`;
}

function adpText(id) {
  const el = document.getElementById(id);
  return el ? String(el.value || "").trim() : "";
}
function adpChecked(id) {
  const el = document.getElementById(id);
  return !!(el && el.checked);
}

// Writes the practical block, then replaces the contact, link and amenity sets.
// Everything is keyed on place_id, so a replace is the simplest correct thing.
async function adminSavePlaceExtras(placeId) {
  if (!placeId) return;
  const priceFrom = parseFloat(adpText("adpPriceFrom"));
  const details = {
    place_id: placeId,
    address: adpText("adpAddress") || null,
    plus_code: adpText("adpPlus") || null,
    landmark: adpText("adpLandmark") || null,
    how_to_get: adpText("adpHowTo") || null,
    hours: adpText("adpHours") || null,
    best_time: adpText("adpBestTime") || null,
    price_from: isNaN(priceFrom) ? null : priceFrom,
    price_unit: adpText("adpPriceUnit") || null,
    entrance_fee: adpText("adpEntrance") || null,
    check_in: adpText("adpCheckIn") || null,
    check_out: adpText("adpCheckOut") || null,
    payment_methods: [...__adminPayments],
    languages: adpText("adpLanguages")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    policies: adpText("adpPolicies") || null,
    accessibility: adpText("adpAccess") || null,
    source: adpText("adpSource") || null,
    verified_by: adpText("adpVerifiedBy") || null,
    verified_at: adpChecked("adpVerified")
      ? (__adminDetails && __adminDetails.verified_at) || new Date().toISOString()
      : null,
    updated_at: new Date().toISOString(),
  };
  // The card controls need the migration. Without it, everything above still
  // saves and the editor says which file to run.
  if (__adminCardReady) {
    details.price_mode = __adminPriceMode || "hidden";
    details.price_note = adpText("adpPriceNote") || null;
    details.card_blocks = Object.keys(__adminBlocks).filter((k) => __adminBlocks[k]);
  }
  const { error: dErr } = await sb
    .from("place_details")
    .upsert(details, { onConflict: "place_id" });
  if (dErr) throw dErr;

  if (__adminCardReady) await adminSaveRooms(placeId);

  const contacts = __adminContacts
    .filter((c) => c.value)
    .map((c, i) => ({
      place_id: placeId,
      kind: c.kind || "phone",
      value: c.value,
      label: c.label || null,
      sort_order: i,
    }));
  await sb.from("place_contacts").delete().eq("place_id", placeId);
  if (contacts.length) {
    const { error } = await sb.from("place_contacts").insert(contacts);
    if (error) throw error;
  }

  const links = __adminLinks
    .filter((l) => l.url)
    .map((l, i) => ({
      place_id: placeId,
      kind: l.kind || "website",
      url: l.url,
      label: l.label || null,
      sort_order: i,
    }));
  await sb.from("place_links").delete().eq("place_id", placeId);
  if (links.length) {
    const { error } = await sb.from("place_links").insert(links);
    if (error) throw error;
  }

  const amen = [...__adminAmenities].map((k) => ({ place_id: placeId, amenity_key: k }));
  await sb.from("place_amenities").delete().eq("place_id", placeId);
  if (amen.length) {
    const { error } = await sb.from("place_amenities").insert(amen);
    if (error) throw error;
  }
}

// Room types are a replace, exactly like contacts and links: the set that is on
// screen at save time is the set that ends up in the database.
async function adminSaveRooms(placeId) {
  const num = (v) => {
    if (v === "" || v == null) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const rows = __adminRooms
    .filter((r) => String(r.name || "").trim())
    .map((r, i) => ({
      place_id: placeId,
      name: String(r.name).trim(),
      sleeps: num(r.sleeps),
      bath: r.bath || null,
      cooling: r.cooling || null,
      room_count: num(r.room_count),
      rate: num(r.rate),
      note: String(r.note || "").trim() || null,
      sort_order: i,
      updated_at: new Date().toISOString(),
    }));
  const { error: delErr } = await sb.from("place_rooms").delete().eq("place_id", placeId);
  if (delErr) throw delErr;
  if (rows.length) {
    const { error } = await sb.from("place_rooms").insert(rows);
    if (error) throw error;
  }
}

async function adminSaveDest() {
  if (!adminRequireWrite()) return;
  const saveBtn = document.getElementById("adfSaveBtn");
  saveBtn.disabled = true;
  saveBtn.textContent = "Saving...";

  try {
    const video = await mediaUploadVideoIfNeeded("adf");
    const images = __mediaGallery.slice();
    const coverImage = images.shift() || "";

    const payload = {
      name: document.getElementById("adfName").value.trim(),
      lat: parseFloat(document.getElementById("adfLat").value),
      lng: parseFloat(document.getElementById("adfLng").value),
      category: document.getElementById("adfCat").value,
      color: document.getElementById("adfColor").value.trim() || "#0ea5e9",
      image: coverImage,
      images: images,
      description: document.getElementById("adfDesc").value.trim(),
      tip: document.getElementById("adfTip").value.trim(),
      rating: document.getElementById("adfRating").value.trim(),
      travel: document.getElementById("adfTravel").value.trim(),
      temp: document.getElementById("adfTemp").value.trim(),
      season: document.getElementById("adfSeason").value.trim(),
      video_url: video.url || null,
      video_type: video.type || null,
      featured: document.getElementById("adfFeatured").checked,
      barangay: document.getElementById("adfBarangay").value.trim(),
      google_business_url: document.getElementById("adfGbp").value.trim() || null,
      image_credit: document.getElementById("adfCredit").value.trim() || null,
      clue: document.getElementById("adfClue").value.trim() || null,
      hunt_spot: document.getElementById("adfHuntSpot").checked,
    };
    if (
      !payload.name ||
      isNaN(payload.lat) ||
      isNaN(payload.lng) ||
      !payload.category ||
      !payload.barangay ||
      !payload.description
    ) {
      alert(
        "Complete the required fields: name, map coordinates, category, barangay, and description.",
      );
      saveBtn.disabled = false;
      saveBtn.textContent = adminEditingDestId === "new" ? "Create listing" : "Save changes";
      return;
    }
    const insideSanVicente =
      payload.lat >= 10.25 &&
      payload.lat <= 10.78 &&
      payload.lng >= 118.95 &&
      payload.lng <= 119.45;
    if (
      !insideSanVicente &&
      !confirm("These coordinates appear to be outside San Vicente. Save this listing anyway?")
    ) {
      saveBtn.disabled = false;
      saveBtn.textContent = adminEditingDestId === "new" ? "Create listing" : "Save changes";
      return;
    }

    let placeId = adminEditingDestId;
    if (adminEditingDestId === "new") {
      payload.sort_order = destinations.length;
      const { data, error } = await sb.from("destinations").insert(payload).select("id").single();
      if (error) throw error;
      placeId = data && data.id;
    } else {
      const { error } = await sb.from("destinations").update(payload).eq("id", adminEditingDestId);
      if (error) throw error;
    }
    // Then everything that hangs off the place: its practical block, its phones,
    // its links and the amenities it has.
    await adminSavePlaceExtras(placeId);
    await loadDataFromSupabase();
    adminEditingDestId = null;
    renderAdminDest();
    rebuildMarkers();
  } catch (err) {
    alert("Save failed: " + (err.message || err));
    saveBtn.disabled = false;
    saveBtn.textContent = adminEditingDestId === "new" ? "Create listing" : "Save changes";
  }
}

async function adminDeleteDest(id) {
  if (!adminRequireWrite()) return;
  if (!confirm("Delete this destination?")) return;
  try {
    const { error } = await sb.from("destinations").delete().eq("id", id);
    if (error) throw error;
    await loadDataFromSupabase();
    renderAdminDest();
    rebuildMarkers();
  } catch (err) {
    alert("Delete failed: " + (err.message || err));
  }
}

// ───────────── TALA ADMIN ─────────────

let talaFilterCat = "all";
let talaSearchQuery = "";
let talaSuggestionsOpen = false;
let editingSuggestionId = null;
const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function talaContentLength(text) {
  const len = (text || "").length;
  if (len < 150) return { label: "Short", cls: "short" };
  if (len < 500) return { label: "Medium", cls: "medium" };
  return { label: "Long", cls: "long" };
}

function adminToggleSuggestionsPanel() {
  talaSuggestionsOpen = !talaSuggestionsOpen;
  renderAdminTala();
}

function adminSuggestionsPanelHtml() {
  let html = `
    <div class="admin-field" style="font-size:.7rem;color:var(--white-dim);margin-bottom:10px;">
      These are the tappable suggestion chips shown when Tala opens. Set a date range to make one seasonal (e.g. surf season Nov 1\u2013Mar 31) \u2014 leave it blank to always show.
    </div>
    <button class="admin-add-btn" onclick="adminNewSuggestion()">+ Add suggestion</button>`;

  if (editingSuggestionId !== null) {
    html += adminSuggestionFormHtml();
  }

  if (!talaSuggestions.length) {
    html += `<div class="admin-empty">No suggestions yet.</div>`;
  } else {
    html += talaSuggestions
      .map((s) => {
        const active = isSuggestionActiveToday(s);
        const rangeLabel =
          s.active_from_month && s.active_to_month
            ? `${MONTH_NAMES[s.active_from_month - 1]} ${s.active_from_day || 1} \u2013 ${MONTH_NAMES[s.active_to_month - 1]} ${s.active_to_day || 28}`
            : "Always shown";
        return `
      <div class="admin-list-item">
        <div class="admin-list-item-head">
          <div onclick="adminEditSuggestion(${s.id})" style="flex:1;cursor:pointer;">
            <div class="admin-tala-badges">
              <span class="admin-len-pill" style="${active ? "color:#5eead4;background:rgba(20,184,166,.14)" : ""}">${active ? "Active now" : "Not active now"}</span>
              <span class="admin-len-pill">${rangeLabel}</span>
            </div>
            <strong>${escapeHtml(s.text)}</strong>
          </div>
          <div class="admin-row-actions">
            <button class="admin-mini-btn" onclick="adminEditSuggestion(${s.id})">Edit</button>
            <button class="admin-mini-btn danger" onclick="adminDeleteSuggestion(${s.id})">Delete</button>
          </div>
        </div>
      </div>`;
      })
      .join("");
  }
  return html;
}

function adminSuggestionFormHtml() {
  const isNew = editingSuggestionId === "new";
  const s = isNew
    ? {
        text: "",
        active_from_month: "",
        active_from_day: "",
        active_to_month: "",
        active_to_day: "",
      }
    : talaSuggestions.find((x) => x.id === editingSuggestionId);
  if (!s) return "";
  const monthOptions = (selected) =>
    `<option value="">\u2014</option>` +
    MONTH_NAMES.map(
      (m, i) => `<option value="${i + 1}" ${selected == i + 1 ? "selected" : ""}>${m}</option>`,
    ).join("");
  return `
    <div class="admin-edit-box">
      <div class="admin-field"><label>Suggestion text</label><input id="asfText" value="${escapeHtml(s.text)}" placeholder="e.g. Best beaches in San Vicente"></div>
      <div class="admin-field" style="font-size:.68rem;color:var(--white-dim);">Optional seasonal range (leave all on \u2014 for always-on)</div>
      <div class="admin-grid-2">
        <div class="admin-field"><label>From month</label><select id="asfFromM">${monthOptions(s.active_from_month)}</select></div>
        <div class="admin-field"><label>From day</label><input id="asfFromD" type="number" min="1" max="31" value="${s.active_from_day || ""}"></div>
      </div>
      <div class="admin-grid-2">
        <div class="admin-field"><label>To month</label><select id="asfToM">${monthOptions(s.active_to_month)}</select></div>
        <div class="admin-field"><label>To day</label><input id="asfToD" type="number" min="1" max="31" value="${s.active_to_day || ""}"></div>
      </div>
      <div class="admin-edit-actions">
        <button class="admin-save-btn" onclick="adminSaveSuggestion()">${isNew ? "Create" : "Save changes"}</button>
        <button class="admin-cancel-btn" onclick="editingSuggestionId=null;renderAdminTala();">Cancel</button>
      </div>
    </div>`;
}

function adminNewSuggestion() {
  editingSuggestionId = "new";
  renderAdminTala();
}
function adminEditSuggestion(id) {
  editingSuggestionId = id;
  renderAdminTala();
}

async function adminSaveSuggestion() {
  if (!adminRequireWrite()) return;
  const text = document.getElementById("asfText").value.trim();
  if (!text) {
    alert("Suggestion text is required.");
    return;
  }

  const fromM = document.getElementById("asfFromM").value;
  const fromD = document.getElementById("asfFromD").value;
  const toM = document.getElementById("asfToM").value;
  const toD = document.getElementById("asfToD").value;

  const payload = {
    text,
    active_from_month: fromM ? parseInt(fromM) : null,
    active_from_day: fromD ? parseInt(fromD) : null,
    active_to_month: toM ? parseInt(toM) : null,
    active_to_day: toD ? parseInt(toD) : null,
  };

  try {
    if (editingSuggestionId === "new") {
      payload.sort_order = talaSuggestions.length;
      const { error } = await sb.from("tala_suggestions").insert(payload);
      if (error) throw error;
    } else {
      const { error } = await sb
        .from("tala_suggestions")
        .update(payload)
        .eq("id", editingSuggestionId);
      if (error) throw error;
    }
    await loadDataFromSupabase();
    editingSuggestionId = null;
    renderAdminTala();
  } catch (err) {
    alert("Save failed: " + (err.message || err));
  }
}

async function adminDeleteSuggestion(id) {
  if (!adminRequireWrite()) return;
  if (!confirm("Delete this suggestion?")) return;
  try {
    const { error } = await sb.from("tala_suggestions").delete().eq("id", id);
    if (error) throw error;
    await loadDataFromSupabase();
    renderAdminTala();
  } catch (err) {
    alert("Delete failed: " + (err.message || err));
  }
}

// ───────────── TALA AI ADMIN (OpenRouter) ─────────────

const TALA_AI_DEFAULT_MODEL = "google/gemini-2.5-flash";
const TALA_AI_FALLBACK_MODELS = {
  free: [
    "google/gemini-2.5-flash",
    "qwen/qwen3-30b-a3b-instruct:free",
    "meta-llama/llama-3.3-70b-instruct:free",
    "deepseek/deepseek-chat-v3-0324:free",
    "mistralai/mistral-small-3.1-24b-instruct:free",
  ],
  paid: [
    "openai/gpt-4o-mini",
    "openai/gpt-4.1-mini",
    "anthropic/claude-3-5-haiku",
    "google/gemini-2.5-pro",
    "deepseek/deepseek-chat",
  ],
};
let talaAiModelsCache = null;

async function fetchOpenRouterModels() {
  if (talaAiModelsCache) return talaAiModelsCache;
  const free = [],
    paid = [];
  try {
    const r = await fetch("https://openrouter.ai/api/v1/models");
    if (r.ok) {
      const j = await r.json();
      (j.data || []).forEach((m) => {
        const cost = parseFloat(m.pricing && m.pricing.prompt);
        (cost === 0 ? free : paid).push(m.id);
      });
      free.sort();
      paid.sort();
    }
  } catch (e) {
    /* offline — use curated fallback below */
  }
  talaAiModelsCache = {
    free: free.length ? free : TALA_AI_FALLBACK_MODELS.free.slice(),
    paid: paid.length ? paid : TALA_AI_FALLBACK_MODELS.paid.slice(),
  };
  return talaAiModelsCache;
}

async function renderAdminTalaAi() {
  const body = document.getElementById("adminBody");
  body.innerHTML = `
    <div class="admin-field" style="font-size:.72rem;color:var(--white-dim);margin-bottom:12px;line-height:1.6;">
      Route Tala's answers to a live AI model through OpenRouter. The OpenRouter API key is kept <strong style="color:var(--white-soft)">on the server only</strong> (Vercel → Settings → Environment Variables → <code>OPENROUTER_API_KEY</code>), so it never reaches visitors' browsers. Pick a model, turn live answers on and hit <strong style="color:var(--white-soft)">Save</strong>. If the AI fails, Tala falls back to the keyword answers in the <strong style="color:var(--white-soft)">Tala Answers</strong> tab.
    </div>
    <div class="admin-edit-box">
      <div class="admin-field">
        <label>Server key</label>
        <div id="aiServerStatus" style="font-size:.72rem;color:var(--white-dim);min-height:14px;">Checking…</div>
      </div>
      <div class="admin-toggle-row">
        <label>Live AI answers enabled</label>
        <input type="checkbox" id="aiEnabledCb">
      </div>
      <div class="admin-field" style="margin-top:12px">
        <label>Model</label>
        <select id="aiModelSel"><option>Loading models…</option></select>
      </div>
      <div class="admin-field">
        <label>Custom model ID <span style="text-transform:none;letter-spacing:0;color:var(--white-dim)">(overrides dropdown, e.g. google/gemini-2.5-flash)</span></label>
        <input type="text" id="aiModelCustom" placeholder="OpenRouter model id">
      </div>
      <div class="admin-edit-actions">
        <button class="admin-save-btn" onclick="adminSaveAiConfig()">${lucideSvg("save", 14)} Save AI config</button>
        <button class="admin-cancel-btn" onclick="adminTestAi()">${lucideSvg("zap", 12)} Test</button>
      </div>
      <div id="aiTestOut" style="font-size:.72rem;margin-top:8px;color:var(--white-dim);min-height:14px;"></div>
    </div>
    <div class="admin-empty" style="padding:14px 0">Free &amp; paid models load here from openrouter.ai…</div>`;

  document.getElementById("aiEnabledCb").checked = !!talaAiEnabled;
  document.getElementById("aiModelCustom").value = talaAiModel || "";
  refreshAiServerStatus();

  const models = await fetchOpenRouterModels();
  const sel = document.getElementById("aiModelSel");
  if (!sel) return;
  const cur = talaAiModel;
  let html = "";
  if (models.free.length) {
    html += `<optgroup label="Free models">`;
    models.free.forEach((id) => {
      html += `<option value="${escapeHtml(id)}" ${cur === id ? "selected" : ""}>${escapeHtml(id)}</option>`;
    });
    html += `</optgroup>`;
  }
  if (models.paid.length) {
    html += `<optgroup label="Paid models">`;
    models.paid.forEach((id) => {
      html += `<option value="${escapeHtml(id)}" ${cur === id ? "selected" : ""}>${escapeHtml(id)}</option>`;
    });
    html += `</optgroup>`;
  }
  sel.innerHTML =
    html ||
    '<option value="' +
      escapeHtml(TALA_AI_DEFAULT_MODEL) +
      '">' +
      escapeHtml(TALA_AI_DEFAULT_MODEL) +
      "</option>";
}

// Asks our server whether OPENROUTER_API_KEY is set. Never exposes the key.
async function refreshAiServerStatus() {
  const out = document.getElementById("aiServerStatus");
  if (!out) return;
  try {
    const r = await fetch(TALA_API_URL, { headers: { Accept: "application/json" } });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j) {
      out.innerHTML = `<span style="color:#f87171">${lucideSvg("x", 12)} The Tala server endpoint isn't reachable here (HTTP ${r.status}). Live AI only works once <code>/api/tala-chat</code> is deployed.</span>`;
    } else if (j.configured) {
      out.innerHTML = `<span style="color:#5eead4">${lucideSvg("check", 12)} OpenRouter key is set on the server.</span>`;
    } else {
      out.innerHTML = `<span style="color:#fbbf24">${lucideSvg("x", 12)} No key on the server yet. Add <code>OPENROUTER_API_KEY</code> in Vercel → Settings → Environment Variables, then redeploy.</span>`;
    }
  } catch (e) {
    out.innerHTML = `<span style="color:#f87171">${lucideSvg("x", 12)} Can't reach the Tala server: ${escapeHtml(String((e && e.message) || e).slice(0, 200))}</span>`;
  }
}

async function adminSaveAiConfig() {
  if (!adminRequireWrite()) return;
  const sel = document.getElementById("aiModelSel");
  const custom = document.getElementById("aiModelCustom").value.trim();
  const model = custom || (sel && sel.value) || TALA_AI_DEFAULT_MODEL;
  const enabled = document.getElementById("aiEnabledCb").checked;
  const out = document.getElementById("aiTestOut");
  out.textContent = "Saving…";
  out.style.color = "var(--white-dim)";
  try {
    const { error } = await sb.from("tala_settings").upsert([
      { key: "ai_enabled", value: enabled ? "true" : "false" },
      { key: "ai_model", value: model },
    ]);
    if (error) throw error;
    talaAiEnabled = enabled;
    talaAiModel = model;
    refreshAdminAiBadge();
    out.innerHTML = `<span style="color:#5eead4">${lucideSvg("check", 12)} Saved.</span> Live AI ${enabled ? "on" : "off"} · ${escapeHtml(model)}`;
  } catch (err) {
    out.textContent = "Save failed: " + (err.message || err);
    out.style.color = "#f87171";
  }
}

// Sends one real question through the server with the chosen (possibly
// unsaved) model. The server only honours a model override for admins, so
// we pass the signed-in session token.
async function adminTestAi() {
  const sel = document.getElementById("aiModelSel");
  const custom = document.getElementById("aiModelCustom").value.trim();
  const model = custom || (sel && sel.value) || TALA_AI_DEFAULT_MODEL;
  const out = document.getElementById("aiTestOut");
  out.textContent = "Asking " + model + "…";
  out.style.color = "var(--white-dim)";
  try {
    const headers = { "Content-Type": "application/json" };
    try {
      const { data } = await sb.auth.getSession();
      if (data && data.session && data.session.access_token)
        headers.Authorization = "Bearer " + data.session.access_token;
    } catch (_) {}
    const r = await fetch(TALA_API_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "user",
            content: "Say hello as tala, the warm San Vicente travel concierge. Under 10 words.",
          },
        ],
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) {
      const used =
        j.model && j.model !== model
          ? ` <span style="color:#fbbf24">(answered by saved model ${escapeHtml(j.model)}; sign in as admin to test other models)</span>`
          : "";
      out.innerHTML = `<span style="color:#5eead4">${lucideSvg("check", 12)} Reply:</span> ${escapeHtml(String(j.reply).slice(0, 300))}${used}`;
    } else {
      out.innerHTML = `<span style="color:#f87171">${lucideSvg("x", 12)} ${escapeHtml(String((j && j.error) || "HTTP " + r.status).slice(0, 240))}</span>`;
    }
  } catch (err) {
    out.textContent = "Request failed: " + (err.message || err);
    out.style.color = "#f87171";
  }
}

// ───────────── SITE SETTINGS ADMIN (hero title/subtitle) ─────────────

function renderAdminSite() {
  const body = document.getElementById("adminBody");
  body.innerHTML = `
    <div class="admin-field" style="margin-top:4px;">
      <label>Hero title (shown over the map — basic HTML like &lt;br&gt; and &lt;em&gt; allowed)</label>
      <textarea id="adsHeroTitle" rows="2" onblur="adminSaveHeroTitle()">${escapeHtml(heroTitle)}</textarea>
    </div>
    <div class="admin-field">
      <label>Hero subtitle (optional, smaller line under the title)</label>
      <textarea id="adsHeroSubtitle" rows="2" onblur="adminSaveHeroSubtitle()">${escapeHtml(heroSubtitle)}</textarea>
    </div>
    <div class="admin-field" style="margin-top:18px;">
      <label>Loading screen subtext (the 2-line tagline under the SANVIC logo — use &lt;br&gt; for the line break)</label>
      <textarea id="adsSplashSubtext" rows="2" onblur="adminSaveSplashSubtext()">${escapeHtml(splashSubtext)}</textarea>
    </div>
    <div class="admin-field">
      <label>Loading screen footer (small caps text at the bottom of the loader)</label>
      <textarea id="adsSplashFooter" rows="1" onblur="adminSaveSplashFooter()">${escapeHtml(splashFooter)}</textarea>
    </div>
    <div class="admin-field" style="margin-top:18px;">
      <label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer;">
        <input type="checkbox" id="adsExploreFilters" onchange="adminSaveExploreFilters(this.checked)" ${exploreFiltersVisible ? "checked" : ""} style="margin-top:3px;width:18px;height:18px;accent-color:#14b8a6;flex-shrink:0;">
        <span>Explore map: show the search box and the “All barangays / Near me” row<br><span style="opacity:.62;font-size:.86em;">Off keeps Explore compact. Nothing is deleted — tick this and both come back for every visitor.</span></span>
      </label>
    </div>
    <div class="admin-empty" style="margin-top:6px;">Saves automatically when you click away from a field. Changes appear for every visitor.</div>

    <section class="admin-card" style="margin-top:24px;">
      <div class="admin-card-head"><div><h3>Welcome page</h3><p style="margin:5px 0 0;opacity:.65;font-size:.84em;">Appears after the existing SANVIC logo introduction each time the site opens. The introduction itself is unchanged.</p></div></div>
      <div class="admin-field"><label for="adsWelcomeImageUrl">Hero image URL</label><input id="adsWelcomeImageUrl" type="url" autocomplete="url" placeholder="https://…"></div>
      <div class="admin-field"><label for="adsWelcomeImageFile">Or upload a new hero photo</label><input id="adsWelcomeImageFile" type="file" accept="image/jpeg,image/png,image/webp" onchange="adminPreviewWelcomeImage(this)"><img id="adsWelcomeImagePreview" class="admin-img-preview" alt="Welcome page image preview" style="height:150px;object-fit:cover"></div>
      <div class="admin-field"><label for="adsWelcomeImageAlt">Image description (accessibility)</label><input id="adsWelcomeImageAlt" type="text" maxlength="240"></div>
      <div class="admin-field"><label for="adsWelcomeTitle">Large heading</label><textarea id="adsWelcomeTitle" rows="2" maxlength="180"></textarea></div>
      <div class="admin-field"><label for="adsWelcomeEyebrow">Small section label</label><input id="adsWelcomeEyebrow" type="text" maxlength="100"></div>
      <div class="admin-field"><label for="adsWelcomeP1">Paragraph 1</label><textarea id="adsWelcomeP1" rows="3" maxlength="700"></textarea></div>
      <div class="admin-field"><label for="adsWelcomeP2">Paragraph 2</label><textarea id="adsWelcomeP2" rows="4" maxlength="900"></textarea></div>
      <div class="admin-field"><label for="adsWelcomeHighlight">Emphasized sentence</label><textarea id="adsWelcomeHighlight" rows="2" maxlength="300"></textarea></div>
      <div class="admin-field"><label for="adsWelcomeP3">Paragraph 3</label><textarea id="adsWelcomeP3" rows="3" maxlength="700"></textarea></div>
      <div class="admin-field"><label for="adsWelcomeP4">Paragraph 4</label><textarea id="adsWelcomeP4" rows="4" maxlength="900"></textarea></div>
      <div class="admin-field"><label for="adsWelcomeButton">Enter button label</label><input id="adsWelcomeButton" type="text" maxlength="70"></div>
      <div class="admin-field"><label for="adsWelcomeFooter">Bottom label</label><input id="adsWelcomeFooter" type="text" maxlength="70"></div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;">
        <button type="button" class="admin-save-btn" onclick="adminSaveWelcomePage()">Save welcome page</button>
        <button type="button" class="admin-cancel-btn" onclick="adminPreviewWelcomePage()">Preview page</button>
        <button type="button" class="admin-cancel-btn" onclick="adminDownloadWelcomePage()">Download settings</button>
        <label class="admin-cancel-btn" style="display:inline-flex;align-items:center;cursor:pointer;">Import settings<input type="file" accept="application/json,.json" onchange="adminImportWelcomePage(this)" hidden></label>
      </div>
      <div class="admin-empty" id="adsWelcomeStatus" role="status" style="margin-top:10px;">Editing the welcome page shown after the untouched SANVIC intro. Save publishes to all visitors.</div>
    </section>`;
    adminLoadWelcomePageForm();
}

function adminWelcomeConfigFromForm() {
  const current = window.SanvicWelcomePage ? window.SanvicWelcomePage.getConfig() : {};
  const value = (id, fallback) => {
    const el = document.getElementById(id);
    return el ? el.value.trim() : fallback;
  };
  return {
    image: value("adsWelcomeImageUrl", current.image),
    imageAlt: value("adsWelcomeImageAlt", current.imageAlt),
    eyebrow: value("adsWelcomeEyebrow", current.eyebrow),
    title: value("adsWelcomeTitle", current.title),
    paragraph1: value("adsWelcomeP1", current.paragraph1),
    paragraph2: value("adsWelcomeP2", current.paragraph2),
    highlight: value("adsWelcomeHighlight", current.highlight),
    paragraph3: value("adsWelcomeP3", current.paragraph3),
    paragraph4: value("adsWelcomeP4", current.paragraph4),
    button: value("adsWelcomeButton", current.button),
    footer: value("adsWelcomeFooter", current.footer),
  };
}

function adminSetWelcomePageForm(config) {
  const page = window.SanvicWelcomePage;
  const values = Object.assign({}, page ? page.defaults : {}, config || {});
  const fields = {
    adsWelcomeImageUrl: "image", adsWelcomeImageAlt: "imageAlt", adsWelcomeEyebrow: "eyebrow",
    adsWelcomeTitle: "title", adsWelcomeP1: "paragraph1", adsWelcomeP2: "paragraph2",
    adsWelcomeHighlight: "highlight", adsWelcomeP3: "paragraph3", adsWelcomeP4: "paragraph4",
    adsWelcomeButton: "button", adsWelcomeFooter: "footer",
  };
  Object.keys(fields).forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = values[fields[id]] || "";
  });
  const preview = document.getElementById("adsWelcomeImagePreview");
  if (preview) preview.src = values.image || "";
}

async function adminLoadWelcomePageForm() {
  const page = window.SanvicWelcomePage;
  if (!page) return;
  const status = document.getElementById("adsWelcomeStatus");
  if (status) status.textContent = "Loading the saved visitor page…";
  const config = await page.load();
  if (!document.getElementById("adsWelcomeTitle")) return;
  adminSetWelcomePageForm(config);
  if (status) status.textContent = "Edit the page shown after the untouched SANVIC intro. Save publishes changes for visitors.";
}

function adminPreviewWelcomeImage(input) {
  const file = input && input.files && input.files[0];
  const preview = document.getElementById("adsWelcomeImagePreview");
  if (!file || !preview) return;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type || "")) {
    alert("Choose a JPEG, PNG or WebP image.");
    input.value = "";
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    alert("The welcome page photo must be 10 MB or smaller.");
    input.value = "";
    return;
  }
  if (preview.dataset.objectUrl) URL.revokeObjectURL(preview.dataset.objectUrl);
  const objectUrl = URL.createObjectURL(file);
  preview.dataset.objectUrl = objectUrl;
  preview.src = objectUrl;
}

function adminPreviewWelcomePage() {
  const page = window.SanvicWelcomePage;
  if (!page) return;
  const config = adminWelcomeConfigFromForm();
  const preview = document.getElementById("adsWelcomeImagePreview");
  if (preview && preview.dataset.objectUrl) config.image = preview.dataset.objectUrl;
  page.preview(config);
}

async function adminDownloadWelcomePage() {
  const status = document.getElementById("adsWelcomeStatus");
  const config = adminWelcomeConfigFromForm();
  try {
    const imageUrl = document.getElementById("adsWelcomeImagePreview")?.dataset.objectUrl || config.image;
    if (!imageUrl) throw new Error("Add a welcome page image before downloading the backup.");
    const response = await fetch(imageUrl);
    if (!response.ok) throw new Error("The welcome image could not be read for export.");
    const imageBlob = await response.blob();
    if (!/^image\/(jpeg|png|webp)$/.test(imageBlob.type || "") || imageBlob.size > 10 * 1024 * 1024) {
      throw new Error("The welcome image must be a JPEG, PNG or WebP up to 10 MB.");
    }
    const bytes = new Uint8Array(await imageBlob.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const imageData = "data:" + imageBlob.type + ";base64," + btoa(binary);
    const file = new Blob([JSON.stringify({ schemaVersion: 1, welcome_page: { ...config, imageData } }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sanvic-welcome-page-settings.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (status) status.textContent = "Downloaded a self-contained backup with the welcome image and all page settings.";
  } catch (error) {
    if (status) status.textContent = "Download failed: " + (error.message || error);
  }
}

function adminImportWelcomePage(input) {
  const file = input && input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || "{}"));
      const config = parsed.welcome_page || parsed;
      if (!config || typeof config !== "object" || Array.isArray(config)) throw new Error("The file must contain welcome page settings.");
      if (config.imageData) {
        if (typeof config.imageData !== "string" || !/^data:image\/(jpeg|png|webp);base64,/i.test(config.imageData)) throw new Error("The embedded image is not a supported JPEG, PNG or WebP.");
        const encoded = config.imageData.split(",", 2)[1] || "";
        if (encoded.length > 14 * 1024 * 1024) throw new Error("The embedded image exceeds the 10 MB limit.");
        config.image = config.imageData;
      }
      adminSetWelcomePageForm(config);
      const status = document.getElementById("adsWelcomeStatus");
      if (status) status.textContent = "Settings imported into this form. Review them and choose Save welcome page to publish.";
    } catch (error) {
      alert("Could not read welcome page settings: " + (error.message || error));
    }
    input.value = "";
  };
  reader.onerror = () => alert("Could not read that settings file.");
  reader.readAsText(file);
}

async function adminSaveWelcomePage() {
  if (!adminRequireWrite()) return;
  const status = document.getElementById("adsWelcomeStatus");
  const page = window.SanvicWelcomePage;
  if (!page) return;
  const config = adminWelcomeConfigFromForm();
  if (!config.title || !config.paragraph1 || !config.button) {
    if (status) status.textContent = "Please add a heading, the first paragraph and an enter button label.";
    return;
  }
  if (status) status.textContent = "Saving the welcome page…";
  try {
    const fileInput = document.getElementById("adsWelcomeImageFile");
    let file = fileInput && fileInput.files && fileInput.files[0];
    if (!file && /^data:image\/(jpeg|png|webp);base64,/i.test(config.image || "")) {
      const match = config.image.match(/^data:(image\/(?:jpeg|png|webp));base64,([\s\S]+)$/i);
      const binary = atob(match[2]);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      file = new File([bytes], "welcome-page-import." + (match[1].includes("png") ? "png" : match[1].includes("webp") ? "webp" : "jpg"), { type: match[1] });
    }
    if (file) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type || "") || file.size > 10 * 1024 * 1024) {
        throw new Error("Choose a JPEG, PNG or WebP image up to 10 MB.");
      }
      const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = "welcome-page-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7) + "." + extension;
      const { error } = await sb.storage.from("destination-images").upload(path, file, {
        cacheControl: "3600", upsert: false, contentType: file.type,
      });
      if (error) throw error;
      const { data } = sb.storage.from("destination-images").getPublicUrl(path);
      if (!data || !data.publicUrl) throw new Error("Image uploaded, but no public image URL was returned.");
      config.image = data.publicUrl;
    }
    if (!config.image || !/^https?:\/\//i.test(config.image) && !/^assets\//.test(config.image)) {
      throw new Error("Use a public image URL or upload a photo first.");
    }
    const { error } = await sb.from("site_settings").upsert({ key: "welcome_page", value: JSON.stringify(config) });
    if (error) throw error;
    page.setConfig(config);
    adminSetWelcomePageForm(config);
    if (fileInput) fileInput.value = "";
    if (status) status.textContent = "Saved. Visitors will see this page after the SANVIC intro when the site opens.";
    if (typeof adminRecordActivity === "function") adminRecordActivity("site", "Updated first-visit welcome page", "welcome_page");
  } catch (error) {
    if (status) status.textContent = "Save failed: " + (error.message || error);
  }
}

async function adminSaveExploreFilters(on) {
  if (!adminRequireWrite()) return;
  const value = on ? "true" : "false";
  try {
    const { error } = await sb.from("site_settings").upsert({ key: "explore_filters", value });
    if (error) throw error;
    exploreFiltersVisible = !!on;
    applyExploreFiltersVisibility();
  } catch (err) {
    alert("Save failed: " + (err.message || err));
    renderAdminSite();
  }
}

async function adminSaveHeroTitle() {
  if (!adminRequireWrite()) return;
  const val = document.getElementById("adsHeroTitle").value.trim();
  if (val === heroTitle) return;
  const finalVal = val || DEFAULT_HERO_TITLE;
  try {
    const { error } = await sb.from("site_settings").upsert({ key: "hero_title", value: finalVal });
    if (error) throw error;
    heroTitle = finalVal;
    applyHeroText();
  } catch (err) {
    alert("Save failed: " + (err.message || err));
  }
}

async function adminSaveHeroSubtitle() {
  if (!adminRequireWrite()) return;
  const val = document.getElementById("adsHeroSubtitle").value.trim();
  if (val === heroSubtitle) return;
  try {
    const { error } = await sb.from("site_settings").upsert({ key: "hero_subtitle", value: val });
    if (error) throw error;
    heroSubtitle = val;
    applyHeroText();
  } catch (err) {
    alert("Save failed: " + (err.message || err));
  }
}

async function adminSaveSplashSubtext() {
  if (!adminRequireWrite()) return;
  const val = document.getElementById("adsSplashSubtext").value.trim();
  if (val === splashSubtext) return;
  const finalVal = val || DEFAULT_SPLASH_SUBTEXT;
  try {
    const { error } = await sb
      .from("site_settings")
      .upsert({ key: "splash_subtext", value: finalVal });
    if (error) throw error;
    splashSubtext = finalVal;
    applySplashText();
  } catch (err) {
    alert("Save failed: " + (err.message || err));
  }
}

async function adminSaveSplashFooter() {
  if (!adminRequireWrite()) return;
  const val = document.getElementById("adsSplashFooter").value.trim();
  if (val === splashFooter) return;
  const finalVal = val || DEFAULT_SPLASH_FOOTER;
  try {
    const { error } = await sb
      .from("site_settings")
      .upsert({ key: "splash_footer", value: finalVal });
    if (error) throw error;
    splashFooter = finalVal;
    applySplashText();
  } catch (err) {
    alert("Save failed: " + (err.message || err));
  }
}

// ───────────── REUSABLE MEDIA UPLOAD ─────────────
// Shared by Destinations, Tribes, Events admin forms.
// Manages an array of image URLs + optional YouTube/uploaded video.
// ──────────────────────────────────────────────────

let __mediaGallery = []; // current image URLs being edited
let __mediaPrefix = "item"; // storage path prefix (dest_, tribe_, event_)
const PULSE_ADMIN_SAMPLE_MEDIA = [
  ["assets/pulse/island-boats-beach.jpg", "Long Beach boats"],
  ["assets/pulse/island-boats-aerial.jpg", "Island boats"],
  ["assets/pulse/kayak-lagoon.jpg", "Kayak lagoon"],
  ["assets/pulse/street-food-skewers.jpg", "Street food"],
  ["assets/pulse/bulalo-boodle.jpg", "Local meal"],
  ["assets/san-vicente-long-beach.jpg", "San Vicente beach"],
  ["assets/san-vicente-waterfalls.jpg", "Waterfalls"],
  ["assets/sample-stay-room.jpg", "Guesthouse room"],
  ["assets/sample-stay-amenities.jpg", "Lodging amenities"],
  ["assets/sample-palawan-food.jpg", "Local dishes"],
  ["assets/sample-palawan-cafe.jpg", "Cafe setting"],
  ["assets/sample-palawan-adventure.jpg", "Island activity"],
  ["assets/sample-palawan-local-stop.jpg", "Local shop"],
  ["assets/sample-palawan-viewpoint.jpg", "Coastal viewpoint"],
];

// One thumbnail, shared by every gallery in the Backoffice so the add / edit /
// delete affordances cannot drift apart. Index 0 is the cover — the hero photo
// of a destination, the thumbnail of a tribe — so every other thumb carries a
// star that moves it to the front.
function mediaThumbHtml(url, i, delCall, coverCall) {
  return `
    <div class="admin-media-thumb">
      <img src="${escT(url)}" alt="" onerror="this.parentElement.style.display='none'">
      ${
        i === 0
          ? '<span class="admin-media-cover-tag" >Cover</span>'
          : coverCall
            ? `<button class="admin-media-cover-btn" aria-label="Make this the cover" onclick="${coverCall}">${lucideSvg("star", 12)}</button>`
            : ""
      }
      <button class="admin-media-del" aria-label="Remove this image" onclick="${delCall}">${lucideSvg("x", 14)}</button>
    </div>`;
}

function mediaGalleryHtml(containerId, prefix) {
  __mediaPrefix = prefix || "item";
  __mediaActiveContainer = containerId;
  const imgs = (__mediaGallery || [])
    .map((url, i) =>
      mediaThumbHtml(
        url,
        i,
        `mediaRemoveImage(${i},'${containerId}')`,
        `mediaMakeCover(${i},'${containerId}')`,
      ),
    )
    .join("");
  return `
    <label>Photos — choose as many as you like, drag a batch in, or paste a screenshot</label>
    <p class="admin-hint">For accommodations, include rooms, bathrooms, views and amenities. For restaurants and cafés, include menu pages, dishes, drinks and dining areas. The first image is the cover; the rest appear in the photo gallery.</p>
    <div class="admin-media-grid" id="${containerId}Gallery"
         ondragover="event.preventDefault();this.classList.add('is-drag')"
         ondragleave="this.classList.remove('is-drag')"
         ondrop="mediaDrop(event,'${containerId}')">${imgs}
      <label class="admin-media-add">
        <input type="file" accept="image/*" multiple onchange="mediaUploadFile(this,'${containerId}')" hidden>
        <span>+</span><small>Add photos</small>
      </label>
    </div>
    <div class="admin-sample-picker" aria-label="Illustrative sample photos">
      <div class="admin-sample-picker-heading"><strong>Or use a sample photo</strong><span>Clearly illustrative · replace before launch</span></div>
      <div class="admin-sample-picker-list">${PULSE_ADMIN_SAMPLE_MEDIA.map(
        ([url, label]) =>
          `<button type="button" class="admin-sample-photo" onclick="legacyMediaAddSample('${containerId}','${url}')" aria-label="Add illustrative sample photo: ${label}"><img src="${url}" alt=""><span>${label}</span></button>`,
      ).join("")}</div>
    </div>
    <div class="admin-media-status" id="${containerId}MediaStatus"></div>
    <div style="display:flex;gap:6px;margin-top:6px;">
      <input id="${containerId}UrlInput" placeholder="Or paste image URL…" style="flex:1;padding:7px 10px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
      <button class="admin-mini-btn" onclick="mediaAddUrl('${containerId}')">Add URL</button>
    </div>`;
}

function mediaAddUrl(containerId) {
  const inp = document.getElementById(containerId + "UrlInput");
  const url = (inp.value || "").trim();
  if (!url) return;
  __mediaGallery.push(url);
  inp.value = "";
  mediaRefreshGrid(containerId);
}

function legacyMediaAddSample(containerId, url) {
  if (!PULSE_ADMIN_SAMPLE_MEDIA.some(([sample]) => sample === url)) {
    mediaSetStatus(containerId, "Choose a sample from the provided list.", true);
    return;
  }
  if (__mediaGallery.includes(url)) {
    mediaSetStatus(containerId, "That sample photo is already in this listing.", true);
    return;
  }
  __mediaGallery.push(url);
  const creditId =
    containerId === "atbf"
      ? "atbfCredit"
      : containerId === "aevf"
        ? "aevfCredit"
        : containerId === "adf"
          ? "adfCredit"
          : "";
  const credit = creditId && document.getElementById(creditId);
  if (credit && !credit.value.trim())
    credit.value = "Illustrative sample photo · replace before launch";
  mediaSetStatus(
    containerId,
    "Illustrative sample photo added. Replace it with a real photo before launch.",
  );
  mediaRefreshGrid(containerId);
}

// ── FAST PHOTO ADDING ─────────────────────────────────────────────────────
// Adding photos one at a time from a phone was the slowest part of listing a
// place. Now: pick as many as you like, drag a batch onto the grid, or paste a
// screenshot. They go up three at a time, and each phone photo is shrunk first,
// which is usually the difference between thirty seconds and three.
let __mediaActiveContainer = "";

function mediaSetStatus(containerId, text, isError) {
  const el = document.getElementById(containerId + "MediaStatus");
  if (!el) return;
  el.textContent = text || "";
  el.classList.toggle("is-error", !!isError);
}

// Phone photos run 4-12 MB. Downscale to 2400px wide before sending. Anything
// already small, or anything the browser cannot decode, goes up untouched.
async function mediaShrinkImage(file) {
  try {
    if (!/^image\//.test(file.type || "") || file.type === "image/gif") return file;
    if (file.size < 400 * 1024) return file;
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 2400 / bmp.width);
    if (scale === 1 && file.size < 1500 * 1024) return file;
    const w = Math.round(bmp.width * scale),
      h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], (file.name || "photo").replace(/\.[^.]+$/, "") + ".jpg", {
      type: "image/jpeg",
    });
  } catch (e) {
    return file;
  }
}

function mediaDrop(ev, containerId) {
  ev.preventDefault();
  if (ev.currentTarget) ev.currentTarget.classList.remove("is-drag");
  const files = ev.dataTransfer ? ev.dataTransfer.files : null;
  if (files && files.length) mediaUploadFiles(files, containerId);
}

function mediaUploadFile(input, containerId) {
  const files = input && input.files ? [...input.files] : [];
  if (files.length) mediaUploadFiles(files, containerId);
  if (input) input.value = "";
}

async function mediaUploadFiles(files, containerId) {
  if (!adminRequireWrite()) return;
  const list = [...(files || [])].filter((f) => /^image\//.test(f.type || ""));
  if (!list.length) return;
  __mediaActiveContainer = containerId;
  const before = __mediaGallery.length;
  const queue = list.slice();
  let finished = 0,
    failed = 0;
  mediaSetStatus(containerId, `Uploading ${list.length} photo${list.length === 1 ? "" : "s"}…`);
  const uploadOne = async () => {
    while (queue.length) {
      const file = queue.shift();
      try {
        const small = await mediaShrinkImage(file);
        const ext =
          ((small.name || "").split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") ||
          "jpg";
        const path =
          __mediaPrefix +
          "_" +
          Date.now() +
          "_" +
          Math.random().toString(36).slice(2, 8) +
          "." +
          ext;
        const { error } = await sb.storage.from("destination-images").upload(path, small, {
          cacheControl: "3600",
          upsert: false,
          contentType: small.type || "image/jpeg",
        });
        if (error) throw error;
        const { data } = sb.storage.from("destination-images").getPublicUrl(path);
        if (!data || !data.publicUrl) throw new Error("no public URL returned");
        __mediaGallery.push(data.publicUrl);
        mediaRefreshGrid(containerId);
      } catch (e) {
        failed++;
        console.warn("[SANVIC] Photo upload failed:", e);
      }
      finished++;
      mediaSetStatus(
        containerId,
        finished < list.length ? `Uploaded ${finished} of ${list.length}…` : "",
        false,
      );
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, list.length) }, uploadOne));
  const added = __mediaGallery.length - before;
  mediaSetStatus(
    containerId,
    failed
      ? `${added} added, ${failed} failed. Try those again.`
      : `${added} photo${added === 1 ? "" : "s"} added.`,
    failed > 0,
  );
}

// Paste straight into whichever listing is open.
document.addEventListener("paste", (e) => {
  const overlay = document.getElementById("adminPanelOverlay");
  if (!overlay || !overlay.classList.contains("active")) return;
  if (!__mediaActiveContainer) return;
  const files = e.clipboardData ? [...(e.clipboardData.files || [])] : [];
  const imgs = files.filter((f) => /^image\//.test(f.type || ""));
  if (!imgs.length) return;
  e.preventDefault();
  mediaUploadFiles(imgs, __mediaActiveContainer);
});

function mediaRemoveImage(idx, containerId) {
  __mediaGallery.splice(idx, 1);
  mediaRefreshGrid(containerId);
}

// Choosing the cover is a move, not a separate field: the first gallery image
// becomes destinations.image / tribes.thumb_url on save.
function mediaMakeCover(idx, containerId) {
  if (idx <= 0 || idx >= (__mediaGallery || []).length) return;
  const [url] = __mediaGallery.splice(idx, 1);
  __mediaGallery.unshift(url);
  mediaRefreshGrid(containerId);
}

function mediaRefreshGrid(containerId) {
  const grid = document.getElementById(containerId + "Gallery");
  if (!grid) return;
  const addBtn = grid.querySelector(".admin-media-add");
  const thumbs = (__mediaGallery || [])
    .map((url, i) =>
      mediaThumbHtml(
        url,
        i,
        `mediaRemoveImage(${i},'${containerId}')`,
        `mediaMakeCover(${i},'${containerId}')`,
      ),
    )
    .join("");
  grid.innerHTML =
    thumbs +
    (addBtn
      ? addBtn.outerHTML
      : `<label class="admin-media-add"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onchange="mediaUploadFile(this,'${containerId}')" hidden><span>+</span></label>`);
}

function mediaVideoHtml(containerId, currentUrl, currentType) {
  const vType = currentType || "none";
  return `
    <div class="admin-field">
      <label>Video (shown instead of gallery when set)</label>
      <select id="${containerId}VideoType" onchange="document.getElementById('${containerId}YoutubeWrap').style.display=this.value==='youtube'?'':'none';document.getElementById('${containerId}UploadWrap').style.display=this.value==='upload'?'':'none';">
        <option value="none" ${vType === "none" ? "selected" : ""}>No video</option>
        <option value="youtube" ${vType === "youtube" ? "selected" : ""}>YouTube URL</option>
        <option value="upload" ${vType === "upload" ? "selected" : ""}>Upload from device</option>
      </select>
    </div>
    <div class="admin-field" id="${containerId}YoutubeWrap" style="display:${vType === "youtube" ? "" : "none"}">
      <label>YouTube URL</label>
      <input id="${containerId}YoutubeUrl" value="${vType === "youtube" ? escapeHtml(currentUrl || "") : ""}" placeholder="https://youtube.com/watch?v=…">
    </div>
    <div class="admin-field" id="${containerId}UploadWrap" style="display:${vType === "upload" ? "" : "none"}">
      <label>Video file (mp4/webm, up to 100MB)</label>
      <input type="file" id="${containerId}VideoFile" accept="video/mp4,video/webm,video/quicktime">
      ${vType === "upload" && currentUrl ? '<div style="font-size:.68rem;color:var(--white-dim);margin-top:4px;">Current: <a href="' + currentUrl + '" target="_blank" style="color:var(--ocean-teal-light)">view video</a></div>' : ""}
      <input type="hidden" id="${containerId}VideoUploadedUrl" value="${vType === "upload" ? escapeHtml(currentUrl || "") : ""}">
    </div>`;
}

async function mediaUploadVideoIfNeeded(containerId) {
  const type = document.getElementById(containerId + "VideoType");
  if (!type) return { url: null, type: null };
  const vType = type.value;
  if (vType === "youtube") {
    return {
      url: (document.getElementById(containerId + "YoutubeUrl") || {}).value || "",
      type: "youtube",
    };
  }
  if (vType === "upload") {
    const fileInput = document.getElementById(containerId + "VideoFile");
    const hiddenUrl = (document.getElementById(containerId + "VideoUploadedUrl") || {}).value || "";
    if (fileInput && fileInput.files[0]) {
      const file = fileInput.files[0];
      const ext = (file.name.split(".").pop() || "mp4").toLowerCase();
      const path =
        __mediaPrefix +
        "_vid_" +
        Date.now() +
        "_" +
        Math.random().toString(36).slice(2, 8) +
        "." +
        ext;
      const { error } = await sb.storage.from("destination-images").upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type || "video/mp4",
      });
      if (error) throw error;
      const { data } = sb.storage.from("destination-images").getPublicUrl(path);
      return { url: data.publicUrl, type: "upload" };
    }
    return { url: hiddenUrl || null, type: hiddenUrl ? "upload" : null };
  }
  return { url: null, type: null };
}

// ───────────── TODAY ADMIN ─────────────
let adminTodayData = null;

async function loadTodayContent() {
  try {
    const { data, error } = await sb.from("today_content").select("key,data");
    if (error) throw error;
    if (data && data.length) {
      adminTodayData = {};
      data.forEach((r) => {
        adminTodayData[r.key] = r.data;
      });
    }
  } catch (e) {
    console.warn("[ADMIN] today_content load failed:", e);
  }
  if (!adminTodayData) adminTodayData = JSON.parse(JSON.stringify(TODAY_DATA));
}

// ───────────── TODAY ADMIN ─────────────
let __todayHappeningGalleries = {};
let __todayJoinableGalleries = {};
let __todayLocalGalleries = {};
let __todayNextHid = 0;
let __todayNextJid = 0;
let __todayNextLid = 0;

function todayItemGalleryHtml(itemId, prefix, galleryMap, itemLabel, credit) {
  const imgs = (galleryMap[itemId] || [])
    .map((url, i) =>
      mediaThumbHtml(
        url,
        i,
        `todayRemoveItemImage('${itemId}',${i},'${prefix}')`,
        `todayMakeItemCover('${itemId}',${i},'${prefix}')`,
      ),
    )
    .join("");
  return `
    <label>Gallery images (tap + to upload from device, or paste a URL)</label>
    <div class="admin-media-grid" id="${prefix}${itemId}Gallery">${imgs}
      <label class="admin-media-add">
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onchange="todayUploadItemImage(this,'${itemId}','${prefix}')" hidden>
        <span>+</span>
      </label>
    </div>
    <div style="display:flex;gap:6px;margin-top:6px;">
      <input id="${prefix}${itemId}UrlInput" placeholder="Or paste image URL…" style="flex:1;padding:7px 10px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
      <button class="admin-mini-btn" onclick="todayAddItemImageUrl('${itemId}','${prefix}')">Add URL</button>
    </div>
    <label style="margin-top:8px;">Photo credit (only required for CC BY / CC BY-SA photos)</label>
    <input id="${prefix}${itemId}Credit" value="${escT(credit || "")}" placeholder="e.g. Photo: Jane Doe, Wikimedia Commons, CC BY 4.0 — leave empty for public domain or CC0" style="width:100%;padding:7px 10px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">`;
}

function todayAddItemImageUrl(itemId, prefix) {
  const inp = document.getElementById(prefix + itemId + "UrlInput");
  const url = (inp.value || "").trim();
  if (!url) return;
  const galleryMap = prefix === "happening" ? __todayHappeningGalleries : prefix === "joinable" ? __todayJoinableGalleries : __todayLocalGalleries;
  if (!galleryMap[itemId]) galleryMap[itemId] = [];
  galleryMap[itemId].push(url);
  inp.value = "";
  todayRefreshItemGallery(itemId, prefix);
}

async function todayUploadItemImage(input, itemId, prefix) {
  if (!adminRequireWrite()) {
    if (input) input.value = "";
    return;
  }
  const file = input.files[0];
  if (!file) return;
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
  const path =
    "today_" + prefix + "_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8) + "." + ext;
  try {
    const { error } = await sb.storage.from("destination-images").upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type || "image/jpeg",
    });
    if (error) throw error;
    const { data } = sb.storage.from("destination-images").getPublicUrl(path);
    if (data && data.publicUrl) {
      const galleryMap = prefix === "happening" ? __todayHappeningGalleries : prefix === "joinable" ? __todayJoinableGalleries : __todayLocalGalleries;
      if (!galleryMap[itemId]) galleryMap[itemId] = [];
      galleryMap[itemId].push(data.publicUrl);
      todayRefreshItemGallery(itemId, prefix);
    }
  } catch (e) {
    alert("Upload failed: " + e.message);
  }
  input.value = "";
}

function todayRemoveItemImage(itemId, idx, prefix) {
  const galleryMap = prefix === "happening" ? __todayHappeningGalleries : prefix === "joinable" ? __todayJoinableGalleries : __todayLocalGalleries;
  if (galleryMap[itemId]) galleryMap[itemId].splice(idx, 1);
  todayRefreshItemGallery(itemId, prefix);
}

// The first image in a Today item's gallery is the one the panel shows.
function todayMakeItemCover(itemId, idx, prefix) {
  const galleryMap = prefix === "happening" ? __todayHappeningGalleries : prefix === "joinable" ? __todayJoinableGalleries : __todayLocalGalleries;
  const list = galleryMap[itemId];
  if (!list || idx <= 0 || idx >= list.length) return;
  const [url] = list.splice(idx, 1);
  list.unshift(url);
  todayRefreshItemGallery(itemId, prefix);
}

function todayRefreshItemGallery(itemId, prefix) {
  const grid = document.getElementById(prefix + itemId + "Gallery");
  if (!grid) return;
  const galleryMap = prefix === "happening" ? __todayHappeningGalleries : prefix === "joinable" ? __todayJoinableGalleries : __todayLocalGalleries;
  const imgs = (galleryMap[itemId] || [])
    .map((url, i) =>
      mediaThumbHtml(
        url,
        i,
        `todayRemoveItemImage('${itemId}',${i},'${prefix}')`,
        `todayMakeItemCover('${itemId}',${i},'${prefix}')`,
      ),
    )
    .join("");
  grid.innerHTML =
    imgs +
    `
    <label class="admin-media-add">
      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onchange="todayUploadItemImage(this,'${itemId}','${prefix}')" hidden>
      <span>+</span>
    </label>`;
}

function todayRemoveHappening(id) {
  delete __todayHappeningGalleries[id];
  const el = document.getElementById("happeningCard_" + id);
  if (el) el.remove();
}

function todayRemoveLocal(id) {
  delete __todayLocalGalleries[id];
  const el = document.getElementById("localCard_" + id);
  if (el) el.remove();
}

function todayBuildHappeningCard(id, e) {
  __todayHappeningGalleries[id] = e && e.images && Array.isArray(e.images) ? e.images.slice() : [];
  const title = e ? escapeHtml(e.title || "") : "";
  const place = e ? escapeHtml(e.place || "") : "";
  const time = e ? escapeHtml(e.time || "") : "";
  const dist = e ? escapeHtml(e.dist || "") : "";
  const vibe = e ? escapeHtml(e.vibe || "") : "";
  const organizer = e ? escapeHtml(e.organizer || e.org || "") : "";
  const endTime = e ? escapeHtml(e.endTime || "") : "";
  const price = e ? escapeHtml(e.price || "") : "";
  const description = e ? escapeHtml(e.description || e.details || "") : "";
  const whatToKnow = e ? escapeHtml(e.whatToKnow || "") : "";
  const contact = e ? escapeHtml(e.contact || e.booking || "") : "";
  const address = e ? escapeHtml(e.address || "") : "";
  // The stable id is what a "Join" is stored against. Items saved before ids
  // existed get one derived from their own text, and it is written back on the
  // next save so it stops moving.
  const itemKey = todayItemKey(e, id);
  return `
    <div class="admin-list-item" id="happeningCard_${id}" data-itemid="${escT(itemKey)}">
      <div class="admin-list-item-head">
        <div style="flex:1;">
          <input id="hapTitle_${id}" value="${title}" placeholder="Title" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;margin-bottom:4px;">
          <div class="admin-grid-2" style="margin-top:4px;">
            <input id="hapPlace_${id}" value="${place}" placeholder="Place" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
            <input id="hapTime_${id}" value="${time}" placeholder="Start time" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
          </div>
          <div class="admin-grid-2" style="margin-top:4px;">
            <input id="hapDist_${id}" value="${dist}" placeholder="Distance (optional)" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
            <input id="hapVibe_${id}" value="${vibe}" placeholder="Category / vibe" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
          </div>
          <div class="admin-grid-2" style="margin-top:4px;">
            <input id="hapOrganizer_${id}" value="${organizer}" placeholder="Organizer / host" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
            <input id="hapEndTime_${id}" value="${endTime}" placeholder="End time (optional)" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
          </div>
          <div class="admin-grid-2" style="margin-top:4px;">
            <input id="hapPrice_${id}" value="${price}" placeholder="Price / entry info" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
            <input id="hapAddress_${id}" value="${address}" placeholder="Full address / meeting point" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
          </div>
          <textarea id="hapDescription_${id}" rows="3" placeholder="Event description" style="width:100%;padding:7px 9px;margin-top:5px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font:inherit;font-size:.78rem;">${description}</textarea>
          <textarea id="hapWhatToKnow_${id}" rows="2" placeholder="Good to know / what to bring" style="width:100%;padding:7px 9px;margin-top:5px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font:inherit;font-size:.78rem;">${whatToKnow}</textarea>
          <input id="hapContact_${id}" value="${contact}" placeholder="Contact / booking link" style="width:100%;padding:6px 8px;margin-top:5px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
        </div>
        <button class="admin-mini-btn danger" onclick="todayRemoveHappening('${id}')" aria-label="Delete event">${lucideSvg("trash-2", 14)}</button>
      </div>
      <div style="padding:0 8px 8px;">${todayItemGalleryHtml(id, "happening", __todayHappeningGalleries, "event", e && e.imageCredit)}</div>
    </div>`;
}

function todayAddHappeningCard() {
  const id = "h_" + ++__todayNextHid;
  const div = document.createElement("div");
  div.innerHTML = todayBuildHappeningCard(id, null);
  document.getElementById("todayHappeningCards").appendChild(div.firstElementChild);
}

function todayRemoveJoinable(id) {
  delete __todayJoinableGalleries[id];
  document.getElementById("joinableCard_" + id)?.remove();
}
function todayBuildJoinableCard(id, item) {
  __todayJoinableGalleries[id] = item && Array.isArray(item.images) ? item.images.slice() : [];
  const value = (key) => escapeHtml(item && item[key] != null ? String(item[key]) : "");
  const itemKey = item && item.id ? String(item.id) : item ? todayJoinableKey(item) : "j_new-" + String(id).replace(/[^a-z0-9-]/gi, "-");
  return `
    <div class="admin-list-item" id="joinableCard_${id}" data-itemid="${escT(itemKey)}">
      <div class="admin-list-item-head">
        <div style="flex:1;">
          <input id="joinTitle_${id}" value="${value("title")}" placeholder="Activity title" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;margin-bottom:4px;">
          <input id="joinSummary_${id}" value="${value("detail")}" placeholder="Short summary shown on the Today card" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;margin-bottom:4px;">
          <textarea id="joinDescription_${id}" rows="3" placeholder="Full plan details. What is happening and who is it for?" style="width:100%;padding:7px 9px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font:inherit;font-size:.78rem;">${value("description")}</textarea>
          <div class="admin-grid-2" style="margin-top:4px;">
            <input id="joinTime_${id}" value="${value("time")}" placeholder="Date and time" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
            <input id="joinPlace_${id}" value="${value("place")}" placeholder="Meetup location" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
          </div>
          <div class="admin-grid-2" style="margin-top:4px;">
            <input id="joinOrganizer_${id}" value="${value("organizer")}" placeholder="Organizer / tribe host" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
            <input id="joinCrowd_${id}" type="number" min="0" value="${value("crowd")}" placeholder="People interested" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
          </div>
          <div class="admin-grid-2" style="margin-top:4px;">
            <input id="joinPrice_${id}" value="${value("price")}" placeholder="Price / costs" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
            <input id="joinContact_${id}" value="${value("contact")}" placeholder="Contact / booking" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
          </div>
          <input id="joinAddress_${id}" value="${value("address")}" placeholder="Full address / pickup point" style="width:100%;padding:6px 8px;margin-top:4px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
          <textarea id="joinWhatToKnow_${id}" rows="2" placeholder="What to bring / important notes" style="width:100%;padding:7px 9px;margin-top:5px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font:inherit;font-size:.78rem;">${value("whatToKnow")}</textarea>
        </div>
        <button class="admin-mini-btn danger" onclick="todayRemoveJoinable('${id}')" aria-label="Delete joinable activity">${lucideSvg("trash-2", 14)}</button>
      </div>
      <div style="padding:0 8px 8px;">${todayItemGalleryHtml(id, "joinable", __todayJoinableGalleries, "activity", item && item.imageCredit)}</div>
    </div>`;
}
function todayAddJoinableCard() {
  const id = "j_" + ++__todayNextJid;
  const div = document.createElement("div");
  div.innerHTML = todayBuildJoinableCard(id, null);
  document.getElementById("todayJoinableCards").appendChild(div.firstElementChild);
}

function todayBuildLocalCard(id, l) {
  __todayLocalGalleries[id] = l && l.images && Array.isArray(l.images) ? l.images.slice() : [];
  const badge = l ? escapeHtml(l.badge || "") : "";
  const biz = l ? escapeHtml(l.biz || "") : "";
  const text = l ? escapeHtml(l.text || "") : "";
  const meta = l ? escapeHtml(l.meta || "") : "";
  const address = l ? escapeHtml(l.address || l.place || "") : "";
  const hours = l ? escapeHtml(l.hours || "") : "";
  const category = l ? escapeHtml(l.category || "") : "";
  const contact = l ? escapeHtml(l.contact || "") : "";
  const description = l ? escapeHtml(l.description || "") : "";
  return `
    <div class="admin-list-item" id="localCard_${id}">
      <div class="admin-list-item-head">
        <div style="flex:1;">
          <div class="admin-grid-2">
            <input id="locBadge_${id}" value="${badge}" placeholder="Icon name (e.g. fish, martini, croissant)" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
            <input id="locBiz_${id}" value="${biz}" placeholder="Business name" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
          </div>
          <input id="locText_${id}" value="${text}" placeholder="Tip text" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;margin-top:4px;">
          <input id="locMeta_${id}" value="${meta}" placeholder="Barangay / short location note" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;margin-top:4px;">
          <div class="admin-grid-2" style="margin-top:4px;">
            <input id="locCategory_${id}" value="${category}" placeholder="Category" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
            <input id="locHours_${id}" value="${hours}" placeholder="Opening hours" style="padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;">
          </div>
          <input id="locAddress_${id}" value="${address}" placeholder="Full address / directions" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;margin-top:4px;">
          <input id="locContact_${id}" value="${contact}" placeholder="Contact / website" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font-size:.78rem;margin-top:4px;">
          <textarea id="locDescription_${id}" rows="3" placeholder="Full place details, what it offers, useful visitor info" style="width:100%;padding:7px 9px;margin-top:5px;border-radius:6px;border:1px solid var(--glass-border);background:var(--charcoal-input);color:var(--white-soft);font:inherit;font-size:.78rem;">${description}</textarea>
        </div>
        <button class="admin-mini-btn danger" onclick="todayRemoveLocal('${id}')" aria-label="Delete local tip / place">${lucideSvg("trash-2", 14)}</button>
      </div>
      <div style="padding:0 8px 8px;">${todayItemGalleryHtml(id, "local", __todayLocalGalleries, "tip", l && l.imageCredit)}</div>
    </div>`;
}

function todayAddLocalCard() {
  const id = "l_" + ++__todayNextLid;
  const div = document.createElement("div");
  div.innerHTML = todayBuildLocalCard(id, null);
  document.getElementById("todayLocalCards").appendChild(div.firstElementChild);
}

async function renderAdminToday() {
  const body = document.getElementById("adminBody");
  body.innerHTML = '<div class="admin-empty">Loading…</div>';
  await loadTodayContent();
  const d = adminTodayData;
  const happening = d.happening || [];
  const joinable = d.joinable || [];
  const weather = d.weather || [];
  const locals = d.locals || [];
  const notices = d.notices || [];
  const path = (d.talaPick && d.talaPick.path) || [];

  __todayHappeningGalleries = {};
  __todayJoinableGalleries = {};
  __todayLocalGalleries = {};
  __todayNextHid = 0;
  __todayNextJid = 0;
  __todayNextLid = 0;

  let happeningCardsHtml = "";
  happening.forEach((e, i) => {
    const id = "e" + i;
    happeningCardsHtml += todayBuildHappeningCard(id, e);
  });
  let joinableCardsHtml = "";
  joinable.forEach((j, i) => {
    const id = "j" + i;
    joinableCardsHtml += todayBuildJoinableCard(id, j);
  });
  let localCardsHtml = "";
  locals.forEach((l, i) => {
    const id = "ll" + i;
    localCardsHtml += todayBuildLocalCard(id, l);
  });

  body.innerHTML = `
    <div class="admin-field">
      <label>Suggested day</label>
      <div style="font-size:.72rem;color:var(--white-dim);line-height:1.5;">
        The old TALA pick is gone. This block is now built for each visitor from the vibes they chose in the entry questionnaire, matched against the directory, so there is nothing to write here.
      </div>
    </div>
    <div class="admin-field">
      <label>Happening today</label>
      <div id="todayHappeningCards">${happeningCardsHtml}</div>
      <button class="admin-add-btn" onclick="todayAddHappeningCard()" style="margin-top:8px;">+ Add event</button>
    </div>
    <div class="admin-field">
      <label>Joinable today · meetups and shared plans</label>
      <div class="admin-hint">Add full details so visitors know the time, place, host, costs, and what to expect. Each item can be edited or removed.</div>
      <div id="todayJoinableCards">${joinableCardsHtml}</div>
      <button class="admin-add-btn" onclick="todayAddJoinableCard()" style="margin-top:8px;">+ Add meetup / plan</button>
    </div>
    <div class="admin-field">
      <label>Weather verdicts (one per line: Icon | Label | Verdict — icon is a Lucide name, e.g. palmtree, waves, cloud-rain, droplets)</label>
      <textarea id="atWeather" rows="3">${weather.map((w) => [w.icon, w.label, w.verdict].join(" | ")).join("\n")}</textarea>
    </div>
    <div class="admin-field">
      <label>Local tips</label>
      <div id="todayLocalCards">${localCardsHtml}</div>
      <button class="admin-add-btn" onclick="todayAddLocalCard()" style="margin-top:8px;">+ Add tip</button>
    </div>
    <div class="admin-field">
      <label>Notices (one per line: Text)</label>
      <textarea id="atNotices" rows="2">${notices.map((n) => n.text).join("\n")}</textarea>
    </div>
    <div class="admin-edit-actions">
      <button class="admin-save-btn" onclick="adminSaveToday()">${lucideSvg("save", 14)} Save Today content</button>
      <span id="atStatus" style="font-size:.72rem;color:var(--white-dim);margin-left:8px;"></span>
    </div>`;
}

function parseLines(text, fieldCount) {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|").map((s) => s.trim());
      while (parts.length < fieldCount) parts.push("");
      return parts;
    });
}

function collectTodayHappeningItems() {
  const cards = document.querySelectorAll('[id^="happeningCard_"]');
  const items = [];
  cards.forEach((card) => {
    const id = card.id.replace("happeningCard_", "");
    const title = (document.getElementById("hapTitle_" + id) || {}).value || "";
    if (!title.trim()) return;
    const place = ((document.getElementById("hapPlace_" + id) || {}).value || "").trim();
    const time = ((document.getElementById("hapTime_" + id) || {}).value || "").trim();
    items.push({
      id: card.dataset.itemid || todayItemKey({ title: title.trim(), place, time }, items.length),
      title: title.trim(),
      place: place,
      time: time,
      dist: ((document.getElementById("hapDist_" + id) || {}).value || "").trim(),
      vibe: ((document.getElementById("hapVibe_" + id) || {}).value || "").trim(),
      organizer: ((document.getElementById("hapOrganizer_" + id) || {}).value || "").trim(),
      endTime: ((document.getElementById("hapEndTime_" + id) || {}).value || "").trim(),
      price: ((document.getElementById("hapPrice_" + id) || {}).value || "").trim(),
      address: ((document.getElementById("hapAddress_" + id) || {}).value || "").trim(),
      description: ((document.getElementById("hapDescription_" + id) || {}).value || "").trim(),
      whatToKnow: ((document.getElementById("hapWhatToKnow_" + id) || {}).value || "").trim(),
      contact: ((document.getElementById("hapContact_" + id) || {}).value || "").trim(),
      imageCredit: (
        (document.getElementById("happening" + id + "Credit") || {}).value || ""
      ).trim(),
      images: (__todayHappeningGalleries[id] || []).slice(),
    });
  });
  return items;
}

function collectTodayJoinableItems() {
  return [...document.querySelectorAll('[id^="joinableCard_"]')].map((card) => {
    const id = card.id.replace("joinableCard_", "");
    const item = {
      id: card.dataset.itemid || "",
      title: ((document.getElementById("joinTitle_" + id) || {}).value || "").trim(),
      detail: ((document.getElementById("joinSummary_" + id) || {}).value || "").trim(),
      description: ((document.getElementById("joinDescription_" + id) || {}).value || "").trim(),
      time: ((document.getElementById("joinTime_" + id) || {}).value || "").trim(),
      place: ((document.getElementById("joinPlace_" + id) || {}).value || "").trim(),
      organizer: ((document.getElementById("joinOrganizer_" + id) || {}).value || "").trim(),
      crowd: parseInt((document.getElementById("joinCrowd_" + id) || {}).value, 10) || 0,
      price: ((document.getElementById("joinPrice_" + id) || {}).value || "").trim(),
      contact: ((document.getElementById("joinContact_" + id) || {}).value || "").trim(),
      address: ((document.getElementById("joinAddress_" + id) || {}).value || "").trim(),
      whatToKnow: ((document.getElementById("joinWhatToKnow_" + id) || {}).value || "").trim(),
      imageCredit: ((document.getElementById("joinable" + id + "Credit") || {}).value || "").trim(),
      images: (__todayJoinableGalleries[id] || []).slice(),
    };
    if (!item.title) return null;
    if (!item.id) item.id = todayJoinableKey(item);
    return item;
  }).filter(Boolean);
}

function collectTodayLocalItems() {
  const cards = document.querySelectorAll('[id^="localCard_"]');
  const items = [];
  cards.forEach((card) => {
    const id = card.id.replace("localCard_", "");
    const text = (document.getElementById("locText_" + id) || {}).value || "";
    if (!text.trim()) return;
    items.push({
      badge: ((document.getElementById("locBadge_" + id) || {}).value || "").trim(),
      biz: ((document.getElementById("locBiz_" + id) || {}).value || "").trim(),
      text: text.trim(),
      meta: ((document.getElementById("locMeta_" + id) || {}).value || "").trim(),
      category: ((document.getElementById("locCategory_" + id) || {}).value || "").trim(),
      hours: ((document.getElementById("locHours_" + id) || {}).value || "").trim(),
      address: ((document.getElementById("locAddress_" + id) || {}).value || "").trim(),
      contact: ((document.getElementById("locContact_" + id) || {}).value || "").trim(),
      description: ((document.getElementById("locDescription_" + id) || {}).value || "").trim(),
      imageCredit: ((document.getElementById("local" + id + "Credit") || {}).value || "").trim(),
      images: (__todayLocalGalleries[id] || []).slice(),
    });
  });
  return items;
}

async function adminSaveToday() {
  if (!adminRequireWrite()) return;
  const status = document.getElementById("atStatus");
  status.textContent = "Saving…";
  try {
    const happening = collectTodayHappeningItems();
    const joinable = collectTodayJoinableItems();
    const weather = parseLines(document.getElementById("atWeather").value, 3).map((p) => ({
      icon: p[0],
      label: p[1],
      verdict: p[2],
    }));
    const locals = collectTodayLocalItems();
    const notices = parseLines(document.getElementById("atNotices").value, 1).map((p) => ({
      text: p[0],
    }));

    const rows = [
      { key: "happening", data: happening },
      { key: "joinable", data: joinable },
      { key: "weather", data: weather },
      { key: "locals", data: locals },
      { key: "notices", data: notices },
    ];
    const { error } = await sb.from("today_content").upsert(rows, { onConflict: "key" });
    if (error) throw error;
    status.innerHTML =
      '<span style="color:#5eead4;display:inline-flex;align-items:center;gap:4px">' +
      lucideSvg("check", 12) +
      " Saved</span>";
    TODAY_DATA.happening = happening;
    TODAY_DATA.joinable = joinable;
    TODAY_DATA.weather = weather;
    TODAY_DATA.locals = locals;
    TODAY_DATA.notices = notices;
    adminTodayData = Object.assign({}, adminTodayData || {}, { happening, joinable, weather, locals, notices });
    if (document.getElementById("todayPanel")?.classList.contains("open")) renderTodayContent();
  } catch (err) {
    status.innerHTML = '<span style="color:#f87171">Failed: ' + escapeHtml(err.message) + "</span>";
  }
}

function adminLocalDateTimeValue(value) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function adminPulseNowFields(latId, lngId, startsAtId) {
  const latText = document.getElementById(latId).value.trim();
  const lngText = document.getElementById(lngId).value.trim();
  const startsText = document.getElementById(startsAtId).value;
  if (!!latText !== !!lngText)
    throw new Error("Enter both latitude and longitude, or leave both blank.");
  let lat = null;
  let lng = null;
  if (latText) {
    lat = Number(latText);
    lng = Number(lngText);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < 6.5 ||
      lat > 12.9 ||
      lng < 116.6 ||
      lng > 121
    )
      throw new Error("Location must be a valid point in the San Vicente area.");
  }
  let starts_at = null;
  if (startsText) {
    const date = new Date(startsText);
    if (!Number.isFinite(date.getTime())) throw new Error("Enter a valid start date and time.");
    starts_at = date.toISOString();
  }
  return { lat, lng, starts_at };
}
async function saveAdminPulseRow(table, id, payload) {
  const isNew = !id || id === "new";
  const save = (row) =>
    isNew ? sb.from(table).insert(row) : sb.from(table).update(row).eq("id", id);
  let result = await save(payload);
  if (
    result.error &&
    typeof isMissingPulseNowColumnError === "function" &&
    isMissingPulseNowColumnError(result.error)
  ) {
    const { lat, lng, starts_at, ...legacyPayload } = payload;
    result = await save(legacyPayload);
  }
  if (result.error) throw result.error;
}

async function renderAdminTribes() {
  const body = document.getElementById("adminBody");
  body.innerHTML = '<div class="admin-empty">Loading…</div>';
  let tribes = [];
  try {
    const { data, error } = await sb.from("tribes").select("*").order("sort_order");
    if (error) throw error;
    tribes = data || [];
  } catch (e) {
    body.innerHTML = `<div class="admin-empty">Load failed: ${escapeHtml(e.message)}</div>`;
    return;
  }

  let html = `<button class="admin-add-btn" onclick="adminEditTribe('new')">+ Add tribe</button>`;

  if (!tribes.length) {
    html += '<div class="admin-empty">No tribes yet. Add one above.</div>';
  } else {
    tribes.forEach((t) => {
      html += `
      <div class="admin-list-item">
        <div class="admin-list-item-head">
          <div style="flex:1;">
            <strong>${escapeHtml(t.title)}</strong><br>
            <span style="color:var(--white-dim);font-size:.7rem;">${escapeHtml(t.where_text || "")} · ${escapeHtml(t.when_text || "")}</span>
          </div>
          <div class="admin-row-actions">
            <button class="admin-mini-btn" onclick="adminEditTribe('${t.id}')">Edit</button>
            <button class="admin-mini-btn danger" onclick="adminDeleteTribe('${t.id}')">Delete</button>
          </div>
        </div>
      </div>`;
    });
  }
  body.innerHTML = html;
}

async function adminEditTribe(id) {
  const body = document.getElementById("adminBody");
  const isNew = id === "new";
  let t = {
    title: "",
    where_text: "",
    when_text: "",
    sub: "",
    thumb_url: "",
    joined: 0,
    extra: 0,
    cap: 0,
    spots: null,
    seats_open: null,
    sort_order: 0,
    images: [],
    video_url: null,
    video_type: null,
  };
  if (!isNew) {
    try {
      const { data } = await sb.from("tribes").select("*").eq("id", id).single();
      if (data) t = data;
    } catch (e) {
      alert("Load failed: " + e.message);
      return;
    }
  }
  // Initialize media gallery
  __mediaGallery = [];
  if (t.thumb_url) __mediaGallery.push(t.thumb_url);
  if (t.images && Array.isArray(t.images)) __mediaGallery.push(...t.images);
  body.innerHTML = `
    <div class="admin-edit-box">
      <div class="admin-field"><label>Title</label><input id="atbfTitle" value="${escapeHtml(t.title)}"></div>
      <div class="admin-grid-2">
        <div class="admin-field"><label>Where</label><input id="atbfWhere" value="${escapeHtml(t.where_text || "")}"></div>
        <div class="admin-field"><label>When</label><input id="atbfWhen" value="${escapeHtml(t.when_text || "")}"></div>
      </div>
      <div class="admin-grid-2">
        <div class="admin-field"><label>Map latitude</label><input id="atbfLat" type="number" step="any" value="${t.lat ?? ""}" placeholder="Optional"></div>
        <div class="admin-field"><label>Map longitude</label><input id="atbfLng" type="number" step="any" value="${t.lng ?? ""}" placeholder="Optional"></div>
      </div>
      <div class="admin-field"><label>Structured start time (for the map's live Now layer)</label><input id="atbfStartsAt" type="datetime-local" value="${adminLocalDateTimeValue(t.starts_at)}"></div>
      <div class="admin-field"><label>Subtitle</label><input id="atbfSub" value="${escapeHtml(t.sub || "")}"></div>
      <div class="admin-field">
        <label>Full text — this is what opens the tribe window</label>
        <textarea id="atbfDesc" rows="4" placeholder="What this tribe is doing, who should join, what to bring. Shown on the tribe window above its chat.">${escapeHtml(t.description || "")}</textarea>
      </div>
      <div class="admin-grid-2">
        <div class="admin-field"><label>Joined</label><input type="number" id="atbfJoined" value="${t.joined || 0}"></div>
        <div class="admin-field"><label>Extra (+N)</label><input type="number" id="atbfExtra" value="${t.extra || 0}"></div>
      </div>
      <div class="admin-grid-2">
        <div class="admin-field"><label>Capacity</label><input type="number" id="atbfCap" value="${t.cap || 0}"></div>
        <div class="admin-field"><label>Spots left</label><input type="number" id="atbfSpots" value="${t.spots || ""}"></div>
      </div>
      <div class="admin-field"><label>Tags (comma-separated)</label><input id="atbfTags" value="${(t.tags || []).join(", ")}"></div>
      ${mediaGalleryHtml("atbf", "tribe")}
      <div class="admin-field"><label>Photo credit</label><input id="atbfCredit" value="${escapeHtml(t.image_credit || "")}" placeholder="Photo: Name, Wikimedia Commons, CC BY 4.0"></div>
      ${mediaVideoHtml("atbf", t.video_url, t.video_type)}
      <div class="admin-field"><label>Sort order</label><input type="number" id="atbfSort" value="${t.sort_order || 0}"></div>
      <div class="admin-edit-actions">
        <button class="admin-save-btn" onclick="adminSaveTribe('${isNew ? "" : id}')">${isNew ? "Create" : "Save"}</button>
        <button class="admin-cancel-btn" onclick="renderAdminTribes()">Cancel</button>
      </div>
    </div>`;
}

async function adminSaveTribe(id) {
  if (!adminRequireWrite()) return;
  try {
    const video = await mediaUploadVideoIfNeeded("atbf");
    const images = __mediaGallery.slice();
    const thumbUrl = images.shift() || "";
    const pulseNowFields = adminPulseNowFields("atbfLat", "atbfLng", "atbfStartsAt");
    const payload = {
      ...pulseNowFields,
      title: document.getElementById("atbfTitle").value.trim(),
      where_text: document.getElementById("atbfWhere").value.trim(),
      when_text: document.getElementById("atbfWhen").value.trim(),
      sub: document.getElementById("atbfSub").value.trim(),
      description: document.getElementById("atbfDesc").value.trim() || null,
      thumb_url: thumbUrl,
      images: images,
      image_credit: document.getElementById("atbfCredit").value.trim() || null,
      video_url: video.url || null,
      video_type: video.type || null,
      joined: parseInt(document.getElementById("atbfJoined").value) || 0,
      extra: parseInt(document.getElementById("atbfExtra").value) || 0,
      cap: parseInt(document.getElementById("atbfCap").value) || 0,
      spots: document.getElementById("atbfSpots").value
        ? parseInt(document.getElementById("atbfSpots").value)
        : null,
      seats_open: document.getElementById("atbfSpots").value
        ? parseInt(document.getElementById("atbfSpots").value)
        : null,
      tags: document
        .getElementById("atbfTags")
        .value.split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      sort_order: parseInt(document.getElementById("atbfSort").value) || 0,
    };
    if (!payload.title) {
      alert("Title is required.");
      return;
    }
    await saveAdminPulseRow("tribes", id, payload);
    renderAdminTribes();
  } catch (err) {
    alert("Save failed: " + err.message);
  }
}

async function adminDeleteTribe(id) {
  if (!adminRequireWrite()) return;
  if (!confirm("Delete this tribe?")) return;
  try {
    await sb.from("tribes").delete().eq("id", id);
    renderAdminTribes();
  } catch (e) {
    alert("Delete failed: " + e.message);
  }
}

// ───────────── EVENTS ADMIN ─────────────

async function renderAdminEvents() {
  const body = document.getElementById("adminBody");
  body.innerHTML = '<div class="admin-empty">Loading…</div>';
  let events = [];
  try {
    const { data, error } = await sb.from("events").select("*").order("sort_order");
    if (error) throw error;
    events = data || [];
  } catch (e) {
    body.innerHTML = `<div class="admin-empty">Load failed: ${escapeHtml(e.message)}</div>`;
    return;
  }

  let html = `<button class="admin-add-btn" onclick="adminEditEvent('new')">+ Add event</button>`;

  if (!events.length) {
    html += '<div class="admin-empty">No events yet. Add one above.</div>';
  } else {
    events.forEach((ev) => {
      html += `
      <div class="admin-list-item">
        <div class="admin-list-item-head">
          <div style="flex:1;">
            <strong>${escapeHtml(ev.title)}</strong><br>
            <span style="color:var(--white-dim);font-size:.7rem;">${escapeHtml(ev.org || "")} · ${escapeHtml(ev.where_text || "")} · ${escapeHtml(ev.when_text || "")}</span>
          </div>
          <div class="admin-row-actions">
            <button class="admin-mini-btn" onclick="adminEditEvent('${ev.id}')">Edit</button>
            <button class="admin-mini-btn danger" onclick="adminDeleteEvent('${ev.id}')">Delete</button>
          </div>
        </div>
      </div>`;
    });
  }
  body.innerHTML = html;
}

async function adminEditEvent(id) {
  const body = document.getElementById("adminBody");
  const isNew = id === "new";
  let ev = {
    title: "",
    org: "",
    where_text: "",
    when_text: "",
    price: "",
    tags: [],
    sort_order: 0,
    images: [],
    video_url: null,
    video_type: null,
  };
  if (!isNew) {
    try {
      const { data } = await sb.from("events").select("*").eq("id", id).single();
      if (data) ev = data;
    } catch (e) {
      alert("Load failed: " + e.message);
      return;
    }
  }
  __mediaGallery = ev.images && Array.isArray(ev.images) ? ev.images.slice() : [];
  body.innerHTML = `
    <div class="admin-edit-box">
      <div class="admin-field"><label>Title</label><input id="aevfTitle" value="${escapeHtml(ev.title)}"></div>
      <div class="admin-field"><label>Organizer</label><input id="aevfOrg" value="${escapeHtml(ev.org || "")}"></div>
      <div class="admin-grid-2">
        <div class="admin-field"><label>Where</label><input id="aevfWhere" value="${escapeHtml(ev.where_text || "")}"></div>
        <div class="admin-field"><label>When</label><input id="aevfWhen" value="${escapeHtml(ev.when_text || "")}"></div>
      </div>
      <div class="admin-grid-2">
        <div class="admin-field"><label>Map latitude</label><input id="aevfLat" type="number" step="any" value="${ev.lat ?? ""}" placeholder="Optional"></div>
        <div class="admin-field"><label>Map longitude</label><input id="aevfLng" type="number" step="any" value="${ev.lng ?? ""}" placeholder="Optional"></div>
      </div>
      <div class="admin-field"><label>Structured start time (for the map's live Now layer)</label><input id="aevfStartsAt" type="datetime-local" value="${adminLocalDateTimeValue(ev.starts_at)}"></div>
      <div class="admin-field"><label>Price</label><input id="aevfPrice" value="${escapeHtml(ev.price || "")}"></div>
      <div class="admin-field">
        <label>Full description — this is what opens the event window</label>
        <textarea id="aevfDesc" rows="5" placeholder="What happens, who it is for, what to bring, why someone should come. The card only shows one line; this is the part that builds interest.">${escapeHtml(ev.description || "")}</textarea>
      </div>
      <div class="admin-field"><label>Tags (comma-separated)</label><input id="aevfTags" value="${(ev.tags || []).join(", ")}"></div>
      ${mediaGalleryHtml("aevf", "event")}
      <div class="admin-field"><label>Photo credit</label><input id="aevfCredit" value="${escapeHtml(ev.image_credit || "")}" placeholder="Photo: Name, Wikimedia Commons, CC BY 4.0"></div>
      ${mediaVideoHtml("aevf", ev.video_url, ev.video_type)}
      <div class="admin-field"><label>Sort order</label><input type="number" id="aevfSort" value="${ev.sort_order || 0}"></div>
      <div class="admin-edit-actions">
        <button class="admin-save-btn" onclick="adminSaveEvent('${isNew ? "" : id}')">${isNew ? "Create" : "Save"}</button>
        <button class="admin-cancel-btn" onclick="renderAdminEvents()">Cancel</button>
      </div>
    </div>`;
}

async function adminSaveEvent(id) {
  if (!adminRequireWrite()) return;
  try {
    const video = await mediaUploadVideoIfNeeded("aevf");
    const pulseNowFields = adminPulseNowFields("aevfLat", "aevfLng", "aevfStartsAt");
    const payload = {
      ...pulseNowFields,
      title: document.getElementById("aevfTitle").value.trim(),
      org: document.getElementById("aevfOrg").value.trim(),
      where_text: document.getElementById("aevfWhere").value.trim(),
      when_text: document.getElementById("aevfWhen").value.trim(),
      price: document.getElementById("aevfPrice").value.trim(),
      description: document.getElementById("aevfDesc").value.trim() || null,
      tags: document
        .getElementById("aevfTags")
        .value.split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      images: __mediaGallery.slice(),
      image_credit: document.getElementById("aevfCredit").value.trim() || null,
      video_url: video.url || null,
      video_type: video.type || null,
      sort_order: parseInt(document.getElementById("aevfSort").value) || 0,
    };
    if (!payload.title) {
      alert("Title is required.");
      return;
    }
    await saveAdminPulseRow("events", id, payload);
    renderAdminEvents();
  } catch (err) {
    alert("Save failed: " + err.message);
  }
}

async function adminDeleteEvent(id) {
  if (!adminRequireWrite()) return;
  if (!confirm("Delete this event?")) return;
  try {
    await sb.from("events").delete().eq("id", id);
    renderAdminEvents();
  } catch (e) {
    alert("Delete failed: " + e.message);
  }
}

// ───────────── MYSANVIC ADMIN ─────────────

async function renderAdminMySanvic() {
  const body = document.getElementById("adminBody");
  body.innerHTML = '<div class="admin-empty">Loading…</div>';
  let upcoming = [];
  try {
    const { data, error } = await sb.from("my_sanvic_upcoming").select("*").order("sort_order");
    if (error) throw error;
    upcoming = data || [];
  } catch (e) {
    body.innerHTML = `<div class="admin-empty">Load failed: ${escapeHtml(e.message)}</div>`;
    return;
  }

  let html = `
    <div class="admin-field" style="font-size:.72rem;color:var(--white-dim);margin-bottom:12px;">
      Curate the "Upcoming" cards shown in My Sanvic. These are featured activities, events, or promotions you want visitors to see first.
    </div>
    <button class="admin-add-btn" onclick="adminEditUpcoming('new')">+ Add upcoming item</button>`;

  if (!upcoming.length) {
    html += '<div class="admin-empty">No upcoming items yet. Add one above.</div>';
  } else {
    upcoming.forEach((u) => {
      html += `
      <div class="admin-list-item">
        <div class="admin-list-item-head">
          <div style="flex:1;">
            <strong>${escapeHtml(u.title)}</strong><br>
            <span style="color:var(--white-dim);font-size:.7rem;">${escapeHtml(u.badge || "")} · ${escapeHtml(u.meta || "")}</span>
          </div>
          <div class="admin-row-actions">
            <button class="admin-mini-btn" onclick="adminEditUpcoming('${u.id}')">Edit</button>
            <button class="admin-mini-btn danger" onclick="adminDeleteUpcoming('${u.id}')">Delete</button>
          </div>
        </div>
      </div>`;
    });
  }
  body.innerHTML = html;
}

async function adminEditUpcoming(id) {
  const body = document.getElementById("adminBody");
  const isNew = id === "new";
  let u = {
    badge: "",
    badge_style: "solid",
    title: "",
    meta: "",
    cta: "View",
    action: "",
    action_id: "",
    sort_order: 0,
    images: [],
    video_url: null,
    video_type: null,
  };
  if (!isNew) {
    try {
      const { data } = await sb.from("my_sanvic_upcoming").select("*").eq("id", id).single();
      if (data) u = data;
    } catch (e) {
      alert("Load failed: " + e.message);
      return;
    }
  }
  __mediaGallery = u.images && Array.isArray(u.images) ? u.images.slice() : [];
  body.innerHTML = `
    <div class="admin-edit-box">
      <div class="admin-field"><label>Title</label><input id="amuTitle" value="${escapeHtml(u.title)}"></div>
      <div class="admin-grid-2">
        <div class="admin-field"><label>Badge text</label><input id="amuBadge" value="${escapeHtml(u.badge || "")}" placeholder="e.g. NEW, HOT, FREE"></div>
        <div class="admin-field"><label>Badge style</label>
          <select id="amuBadgeStyle">
            <option value="solid" ${u.badge_style === "solid" ? "selected" : ""}>Solid</option>
            <option value="soft" ${u.badge_style === "soft" ? "selected" : ""}>Soft</option>
          </select>
        </div>
      </div>
      <div class="admin-field"><label>Meta text</label><input id="amuMeta" value="${escapeHtml(u.meta || "")}" placeholder="e.g. Island Hopping · Tomorrow"></div>
      <div class="admin-grid-2">
        <div class="admin-field"><label>Button text</label><input id="amuCta" value="${escapeHtml(u.cta || "View")}"></div>
        <div class="admin-field"><label>Action type</label>
          <select id="amuAction">
            <option value="" ${!u.action ? "selected" : ""}>None</option>
            <option value="dest" ${u.action === "dest" ? "selected" : ""}>Open destination</option>
            <option value="tribe" ${u.action === "tribe" ? "selected" : ""}>Open tribe</option>
            <option value="event" ${u.action === "event" ? "selected" : ""}>Open event</option>
            <option value="url" ${u.action === "url" ? "selected" : ""}>Open URL</option>
          </select>
        </div>
      </div>
      <div class="admin-field"><label>Action ID / URL</label><input id="amuActionId" value="${escapeHtml(u.action_id || "")}" placeholder="Destination ID, tribe ID, or full URL"></div>
      ${mediaGalleryHtml("amu", "upcoming")}
      ${mediaVideoHtml("amu", u.video_url, u.video_type)}
      <div class="admin-field"><label>Sort order</label><input type="number" id="amuSort" value="${u.sort_order || 0}"></div>
      <div class="admin-edit-actions">
        <button class="admin-save-btn" onclick="adminSaveUpcoming('${isNew ? "" : id}')">${isNew ? "Create" : "Save"}</button>
        <button class="admin-cancel-btn" onclick="renderAdminMySanvic()">Cancel</button>
      </div>
    </div>`;
}

async function adminSaveUpcoming(id) {
  if (!adminRequireWrite()) return;
  const isNew = id === "new";
  try {
    const video = await mediaUploadVideoIfNeeded("amu");
    const payload = {
      badge: document.getElementById("amuBadge").value.trim(),
      badge_style: document.getElementById("amuBadgeStyle").value,
      title: document.getElementById("amuTitle").value.trim(),
      meta: document.getElementById("amuMeta").value.trim(),
      cta: document.getElementById("amuCta").value.trim() || "View",
      action: document.getElementById("amuAction").value,
      action_id: document.getElementById("amuActionId").value.trim(),
      images: __mediaGallery.slice(),
      video_url: video.url || null,
      video_type: video.type || null,
      sort_order: parseInt(document.getElementById("amuSort").value) || 0,
    };
    if (!payload.title) {
      alert("Title is required.");
      return;
    }
    if (isNew) {
      const { error } = await sb.from("my_sanvic_upcoming").insert(payload);
      if (error) throw error;
    } else {
      const { error } = await sb.from("my_sanvic_upcoming").update(payload).eq("id", id);
      if (error) throw error;
    }
    renderAdminMySanvic();
  } catch (err) {
    alert("Save failed: " + err.message);
  }
}

async function adminDeleteUpcoming(id) {
  if (!adminRequireWrite()) return;
  if (!confirm("Delete this upcoming item?")) return;
  try {
    await sb.from("my_sanvic_upcoming").delete().eq("id", id);
    renderAdminMySanvic();
  } catch (e) {
    alert("Delete failed: " + e.message);
  }
}

// ───────────── HUNT ADMIN ─────────────

async function renderAdminHunt() {
  const body = document.getElementById("adminBody");
  body.innerHTML = '<div class="admin-empty">Loading…</div>';
  let rewards = [];
  let settings = {};
  let riddles = [];
  try {
    const [rewardsRes, settingsRes, riddlesRes] = await Promise.all([
      sb.from("hunt_rewards").select("*").order("sort_order"),
      sb.from("hunt_settings").select("*"),
      sb.from("hunt_riddles").select("*").order("sort_order"),
    ]);
    if (rewardsRes.error) throw rewardsRes.error;
    rewards = rewardsRes.data || [];
    (settingsRes.data || []).forEach((r) => {
      settings[r.key] = r.value;
    });
    // Riddles are optional here: if the table is missing, the rest of the tab
    // still works.
    if (!riddlesRes.error) riddles = riddlesRes.data || [];
  } catch (e) {
    body.innerHTML = `<div class="admin-empty">Load failed: ${escapeHtml(e.message)}</div>`;
    return;
  }

  const featuredDestId = settings.featured_dest_id || "";
  const pointsPerUnlock = settings.points_per_unlock || 100;
  const welcomeMsg = settings.welcome_msg || "";

  let html = `
    <div class="admin-field" style="font-size:.72rem;color:var(--white-dim);margin-bottom:12px;">
      Configure The Hunt experience. Set which destination is featured daily, reward items visitors can earn, and hunt settings.
    </div>
    <div class="admin-edit-box" style="margin-bottom:16px;">
      <div style="font-weight:600;margin-bottom:8px;font-size:.82rem;color:var(--white-soft);">Hunt Settings</div>
      <div class="admin-field"><label>Featured destination ID (today's hunt target)</label><input id="ahSettingsFeat" value="${escapeHtml(featuredDestId)}" placeholder="Destination ID from Destinations tab"></div>
      <div class="admin-field"><label>Points per unlock</label><input type="number" id="ahSettingsPoints" value="${pointsPerUnlock}"></div>
      <div class="admin-field"><label>Welcome message</label><textarea id="ahSettingsWelcome" rows="2">${escapeHtml(welcomeMsg)}</textarea></div>
      <button class="admin-save-btn" onclick="adminSaveHuntSettings()">Save settings</button>
    </div>

    <button class="admin-add-btn" onclick="adminEditReward('new')">+ Add reward</button>`;

  if (!rewards.length) {
    html += '<div class="admin-empty">No rewards yet. Add one above.</div>';
  } else {
    rewards.forEach((r) => {
      html += `
      <div class="admin-list-item">
        <div class="admin-list-item-head">
          <div style="flex:1;">
            <strong>${escapeHtml(r.title)}</strong><br>
            <span style="color:var(--white-dim);font-size:.7rem;">${escapeHtml(r.badge || "")} · ${r.points_required} pts · ${escapeHtml(r.subtitle || "")}</span>
          </div>
          <div class="admin-row-actions">
            <button class="admin-mini-btn" onclick="adminEditReward('${r.id}')">Edit</button>
            <button class="admin-mini-btn danger" onclick="adminDeleteReward('${r.id}')">Delete</button>
          </div>
        </div>
      </div>`;
    });
  }
  // ── Riddles ──────────────────────────────────────────────────────────────
  // Each riddle owns its verse, its answer coordinate and one photo.
  html += `
    <div class="admin-section-toggle" style="margin-top:20px;">
      <span>${lucideSvg("image", 13)} Riddles</span>
      <span class="admin-section-count">${riddles.length}</span>
    </div>
    <div class="admin-field" style="font-size:.72rem;color:var(--white-dim);margin:6px 0 10px;">
      The Hunt's riddles. The first photo on a riddle is the one shown on its card; with no photo the card shows a placeholder.
    </div>
    <button class="admin-add-btn" onclick="adminEditRiddle('new')">+ Add riddle</button>`;
  if (!riddles.length) {
    html += '<div class="admin-empty">No riddles yet. Add the first one above.</div>';
  } else {
    riddles.forEach((r) => {
      const img = r.image_url || "";
      html += `
      <div class="admin-list-item">
        <div class="admin-list-item-head">
          ${
            img
              ? `<img src="${escT(img)}" alt="" style="width:54px;height:54px;border-radius:9px;object-fit:cover;margin-right:10px;flex-shrink:0;" onerror="this.style.display='none'">`
              : ""
          }
          <div style="flex:1;min-width:0;">
            <strong>${escapeHtml(r.title || "Untitled riddle")}</strong><br>
            <span style="color:var(--white-dim);font-size:.7rem;">${r.active === false ? "Hidden · " : ""}${escapeHtml(r.difficulty || "no difficulty")} · ${img ? "has photo" : "no photo yet"}</span>
          </div>
          <div class="admin-row-actions">
            <button class="admin-mini-btn" onclick="adminEditRiddle('${r.id}')">Edit</button>
            <button class="admin-mini-btn danger" onclick="adminDeleteRiddle('${r.id}')">Delete</button>
          </div>
        </div>
      </div>`;
    });
  }
  body.innerHTML = html;
}

async function adminSaveHuntSettings() {
  if (!adminRequireWrite()) return;
  try {
    const rows = [
      { key: "featured_dest_id", value: document.getElementById("ahSettingsFeat").value.trim() },
      {
        key: "points_per_unlock",
        value: parseInt(document.getElementById("ahSettingsPoints").value) || 100,
      },
      { key: "welcome_msg", value: document.getElementById("ahSettingsWelcome").value.trim() },
    ];
    const { error } = await sb.from("hunt_settings").upsert(rows, { onConflict: "key" });
    if (error) throw error;
    alert("Settings saved!");
  } catch (err) {
    alert("Save failed: " + err.message);
  }
}

async function adminEditReward(id) {
  const body = document.getElementById("adminBody");
  const isNew = id === "new";
  let r = {
    title: "",
    subtitle: "",
    badge: "",
    dest_id: "",
    points_required: 100,
    sort_order: 0,
    images: [],
    video_url: null,
    video_type: null,
  };
  if (!isNew) {
    try {
      const { data } = await sb.from("hunt_rewards").select("*").eq("id", id).single();
      if (data) r = data;
    } catch (e) {
      alert("Load failed: " + e.message);
      return;
    }
  }
  __mediaGallery = r.images && Array.isArray(r.images) ? r.images.slice() : [];
  body.innerHTML = `
    <div class="admin-edit-box">
      <div class="admin-field"><label>Title</label><input id="ahrTitle" value="${escapeHtml(r.title)}"></div>
      <div class="admin-field"><label>Subtitle</label><input id="ahrSub" value="${escapeHtml(r.subtitle || "")}"></div>
      <div class="admin-grid-2">
        <div class="admin-field"><label>Badge text</label><input id="ahrBadge" value="${escapeHtml(r.badge || "")}" placeholder="e.g. NEW, SOON"></div>
        <div class="admin-field"><label>Points required</label><input type="number" id="ahrPoints" value="${r.points_required || 100}"></div>
      </div>
      <div class="admin-field"><label>Destination ID (optional — link to a destination)</label><input id="ahrDest" value="${escapeHtml(r.dest_id || "")}"></div>
      ${mediaGalleryHtml("ahr", "reward")}
      ${mediaVideoHtml("ahr", r.video_url, r.video_type)}
      <div class="admin-field"><label>Sort order</label><input type="number" id="ahrSort" value="${r.sort_order || 0}"></div>
      <div class="admin-edit-actions">
        <button class="admin-save-btn" onclick="adminSaveReward('${isNew ? "" : id}')">${isNew ? "Create" : "Save"}</button>
        <button class="admin-cancel-btn" onclick="renderAdminHunt()">Cancel</button>
      </div>
    </div>`;
}

async function adminSaveReward(id) {
  if (!adminRequireWrite()) return;
  const isNew = id === "new";
  try {
    const video = await mediaUploadVideoIfNeeded("ahr");
    const payload = {
      title: document.getElementById("ahrTitle").value.trim(),
      subtitle: document.getElementById("ahrSub").value.trim(),
      badge: document.getElementById("ahrBadge").value.trim(),
      dest_id: document.getElementById("ahrDest").value.trim(),
      images: __mediaGallery.slice(),
      video_url: video.url || null,
      video_type: video.type || null,
      points_required: parseInt(document.getElementById("ahrPoints").value) || 100,
      sort_order: parseInt(document.getElementById("ahrSort").value) || 0,
    };
    if (!payload.title) {
      alert("Title is required.");
      return;
    }
    if (isNew) {
      const { error } = await sb.from("hunt_rewards").insert(payload);
      if (error) throw error;
    } else {
      const { error } = await sb.from("hunt_rewards").update(payload).eq("id", id);
      if (error) throw error;
    }
    renderAdminHunt();
  } catch (err) {
    alert("Save failed: " + err.message);
  }
}

async function adminDeleteReward(id) {
  if (!adminRequireWrite()) return;
  if (!confirm("Delete this reward?")) return;
  try {
    await sb.from("hunt_rewards").delete().eq("id", id);
    renderAdminHunt();
  } catch (e) {
    alert("Delete failed: " + e.message);
  }
}

// ── RIDDLE EDITOR ────────────────────────────────────────────────────────
// hunt_riddles was read by the Hunt but never editable anywhere, so a photo
// could only be added by writing to the database by hand. This is the missing
// screen: verse, answer coordinate, hint, one photo, on/off.
function adminSlug(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

async function adminEditRiddle(id) {
  const body = document.getElementById("adminBody");
  const isNew = id === "new";
  let r = {
    title: "",
    verse: "",
    hint: "",
    difficulty: "",
    lat: "",
    lng: "",
    image_url: "",
    active: true,
    sort_order: 0,
  };
  if (!isNew) {
    const { data, error } = await sb.from("hunt_riddles").select("*").eq("id", id).single();
    if (error || !data) {
      alert("Could not load that riddle: " + (error ? error.message : "not found"));
      return;
    }
    r = data;
  }
  __mediaGallery = r.image_url ? [r.image_url] : [];
  body.innerHTML = `
    <div class="admin-edit-box">
      <div class="admin-field"><label>Title</label><input id="ahrdTitle" value="${escapeHtml(r.title || "")}" placeholder="The Wild Way Back"></div>
      <div class="admin-field"><label>Verse — the riddle itself</label><textarea id="ahrdVerse" rows="7" placeholder="Not far from Poblacion's busy heart…">${escapeHtml(r.verse || "")}</textarea></div>
      <div class="admin-grid-2">
        <div class="admin-field"><label>Difficulty</label><input id="ahrdDiff" value="${escapeHtml(r.difficulty || "")}" placeholder="Easy / Medium / Hard"></div>
        <div class="admin-field"><label>Sort order</label><input type="number" id="ahrdSort" value="${Number(r.sort_order) || 0}"></div>
      </div>
      <div class="admin-grid-2">
        <div class="admin-field"><label>Latitude — where the answer is</label><input id="ahrdLat" type="number" step="any" value="${r.lat != null ? r.lat : ""}" placeholder="10.5286"></div>
        <div class="admin-field"><label>Longitude — where the answer is</label><input id="ahrdLng" type="number" step="any" value="${r.lng != null ? r.lng : ""}" placeholder="119.2364"></div>
      </div>
      <div class="admin-field"><label>Hint (optional)</label><input id="ahrdHint" value="${escapeHtml(r.hint || "")}"></div>
      <label class="admin-toggle-row" for="ahrdActive"><span>Show this riddle in The Hunt</span><input type="checkbox" id="ahrdActive"${r.active === false ? "" : " checked"}></label>
      <div style="margin-top:12px;">${mediaGalleryHtml("ahrd", "riddle")}</div>
      <div class="admin-field" style="font-size:.72rem;color:var(--white-dim);">The first photo is the one used on the riddle card. One is enough; extra photos are ignored.</div>
      <div class="admin-edit-actions">
        <button class="admin-save-btn" onclick="adminSaveRiddle('${isNew ? "" : id}')">${isNew ? "Create riddle" : "Save riddle"}</button>
        <button class="admin-cancel-btn" onclick="renderAdminHunt()">Cancel</button>
      </div>
    </div>`;
}

async function adminSaveRiddle(id) {
  if (!adminRequireWrite()) return;
  const isNew = id === "new";
  const title = document.getElementById("ahrdTitle").value.trim();
  const verse = document.getElementById("ahrdVerse").value.trim();
  const lat = parseFloat(document.getElementById("ahrdLat").value);
  const lng = parseFloat(document.getElementById("ahrdLng").value);
  if (!title) return alert("Give the riddle a title.");
  if (!verse) return alert("The riddle needs its verse.");
  if (!isFinite(lat) || !isFinite(lng))
    return alert("Add the latitude and longitude of the answer.");
  const payload = {
    title,
    verse,
    lat,
    lng,
    difficulty: document.getElementById("ahrdDiff").value.trim() || null,
    hint: document.getElementById("ahrdHint").value.trim() || null,
    image_url: (__mediaGallery && __mediaGallery[0]) || null,
    active: document.getElementById("ahrdActive").checked,
    sort_order: parseInt(document.getElementById("ahrdSort").value, 10) || 0,
  };
  try {
    if (isNew) {
      // The slug keys saved progress on a device, so it must be unique and then
      // never change.
      payload.slug = (adminSlug(title) || "riddle") + "-" + Date.now().toString(36).slice(-5);
      const { error } = await sb.from("hunt_riddles").insert(payload);
      if (error) throw error;
    } else {
      const { error } = await sb.from("hunt_riddles").update(payload).eq("id", id);
      if (error) throw error;
    }
    adminRefreshHuntRiddles();
    renderAdminHunt();
  } catch (err) {
    alert("Save failed: " + err.message);
  }
}

// Drop the cached copy so The Hunt reads the riddles again the next time it opens.
function adminRefreshHuntRiddles() {
  try {
    huntRiddlesLoaded = false;
    HUNT_RIDDLES = [];
    if (typeof renderHunt === "function") renderHunt();
  } catch (_) {
    /* The Hunt is not on screen */
  }
}

async function adminDeleteRiddle(id) {
  if (!adminRequireWrite()) return;
  if (!confirm("Delete this riddle? Visitors lose any progress on it.")) return;
  try {
    const { error } = await sb.from("hunt_riddles").delete().eq("id", id);
    if (error) throw error;
    adminRefreshHuntRiddles();
    renderAdminHunt();
  } catch (e) {
    alert("Delete failed: " + e.message);
  }
}

// ───────────── TALA ADMIN ─────────────

function renderAdminTala() {
  const body = document.getElementById("adminBody");
  let html = `
    <div class="admin-section-toggle" onclick="adminToggleSuggestionsPanel()">
      <span>${lucideSvg("zap", 13)} Quick suggestion chips ${lucideSvg(talaSuggestionsOpen ? "chevron-down" : "chevron-right", 13)}</span>
      <span class="admin-section-count">${talaSuggestions.length}</span>
    </div>
    <div id="adfSuggestionsPanel" style="display:${talaSuggestionsOpen ? "" : "none"}">
      ${adminSuggestionsPanelHtml()}
    </div>

    <div class="admin-field" style="margin-top:16px;">
      <label>Fallback response (used when nothing matches)</label>
      <textarea id="adfDefaultR" rows="3" onblur="adminSaveDefaultResponse()">${escapeHtml(defaultR)}</textarea>
    </div>
    <div class="admin-grid-2" style="margin-bottom:14px;">
      <button class="admin-add-btn" style="margin-bottom:0;" onclick="adminNewTala()">+ Add response</button>
      <button class="admin-add-btn" style="margin-bottom:0;" onclick="document.getElementById('adfBulkFile').click()">${lucideSvg("upload", 13)} Upload .txt files</button>
    </div>
    <input type="file" id="adfBulkFile" accept=".txt,text/plain" multiple style="display:none" onchange="adminHandleBulkFiles(event)">
    <div id="adfBulkQueue"></div>`;

  if (adminEditingTalaId !== null) {
    html += adminTalaFormHtml();
  }

  // Filter tabs + search
  const counts = {
    all: aiData.length,
    personality: aiData.filter((i) => (i.cat || "knowledge") === "personality").length,
    knowledge: aiData.filter((i) => (i.cat || "knowledge") === "knowledge").length,
  };
  html += `
    <div class="admin-tala-filters">
      <button class="admin-cat-tab ${talaFilterCat === "all" ? "active" : ""}" onclick="adminSetTalaFilter('all')">All <span>${counts.all}</span></button>
      <button class="admin-cat-tab personality ${talaFilterCat === "personality" ? "active" : ""}" onclick="adminSetTalaFilter('personality')">Personality <span>${counts.personality}</span></button>
      <button class="admin-cat-tab knowledge ${talaFilterCat === "knowledge" ? "active" : ""}" onclick="adminSetTalaFilter('knowledge')">Knowledge <span>${counts.knowledge}</span></button>
    </div>
    <input class="admin-tala-search" placeholder="Search keywords or content..." value="${escapeHtml(talaSearchQuery)}" oninput="adminSetTalaSearch(this.value)">`;

  // Apply filter + search
  let items = aiData;
  if (talaFilterCat !== "all")
    items = items.filter((i) => (i.cat || "knowledge") === talaFilterCat);
  if (talaSearchQuery.trim()) {
    const q = talaSearchQuery.trim().toLowerCase();
    items = items.filter(
      (i) => i.kw.join(" ").toLowerCase().includes(q) || (i.r || "").toLowerCase().includes(q),
    );
  }

  if (!items.length) {
    html += `<div class="admin-empty">${aiData.length ? "No matches for this filter/search." : "No responses yet."}</div>`;
  } else {
    html += items
      .map((item) => {
        const cat = item.cat || "knowledge";
        const len = talaContentLength(item.r);
        return `
      <div class="admin-list-item">
        <div class="admin-list-item-head">
          <div onclick="adminEditTala(${item.id})" style="flex:1;cursor:pointer;">
            <div class="admin-tala-badges">
              <span class="admin-cat-pill ${cat}">${cat === "personality" ? "Personality" : "Knowledge"}</span>
              <span class="admin-len-pill ${len.cls}">${len.label}</span>
            </div>
            <strong>${escapeHtml(item.kw.join(", "))}</strong>
          </div>
          <div class="admin-row-actions">
            <button class="admin-mini-btn" onclick="adminEditTala(${item.id})">Edit</button>
            <button class="admin-mini-btn danger" onclick="adminDeleteTala(${item.id})">Delete</button>
          </div>
        </div>
      </div>`;
      })
      .join("");
  }
  body.innerHTML = html;
}

function adminSetTalaFilter(cat) {
  talaFilterCat = cat;
  renderAdminTala();
}

function adminSetTalaSearch(val) {
  talaSearchQuery = val;
  // Re-render just the list portion would be ideal, but re-running the
  // full render is simple and fast enough at this data size. Preserve
  // focus by not fully replacing the search input itself on every key.
  const body = document.getElementById("adminBody");
  const scrollPos = body.scrollTop;
  renderAdminTala();
  body.scrollTop = scrollPos;
  const input = document.querySelector(".admin-tala-search");
  if (input) {
    input.focus();
    input.setSelectionRange(val.length, val.length);
  }
}

function adminTalaFormHtml() {
  const isNew = adminEditingTalaId === "new";
  const item = isNew
    ? { kw: [], r: "", cat: "knowledge" }
    : aiData.find((x) => x.id === adminEditingTalaId);
  if (!item) return "";
  const cat = item.cat || "knowledge";
  return `
    <div class="admin-edit-box">
      <div class="admin-field">
        <label>Category</label>
        <select id="atfCat">
          <option value="knowledge" ${cat === "knowledge" ? "selected" : ""}>Knowledge (facts about San Vicente)</option>
          <option value="personality" ${cat === "personality" ? "selected" : ""}>Personality (how Tala talks/acts)</option>
        </select>
      </div>
      <div class="admin-field"><label>Keywords (comma-separated)</label><input id="atfKw" value="${escapeHtml(item.kw.join(", "))}"></div>
      <div class="admin-field"><label>Response (HTML allowed, e.g. &lt;strong&gt;, &lt;br&gt;)</label><textarea id="atfResp" rows="5">${escapeHtml(item.r)}</textarea></div>
      <div class="admin-edit-actions">
        <button class="admin-save-btn" onclick="adminSaveTala()">${isNew ? "Create" : "Save changes"}</button>
        <button class="admin-cancel-btn" onclick="adminEditingTalaId=null;renderAdminTala();">Cancel</button>
      </div>
    </div>`;
}

function adminNewTala() {
  adminEditingTalaId = "new";
  renderAdminTala();
}

// ───────────── BULK .TXT UPLOAD ─────────────
// Reads each selected .txt file, shows it in a queue with an editable
// keyword field (pre-filled from the filename), and lets the admin
// save them all into tala_responses in one batch. Each file becomes
// one response entry — the full file content is the response, and the
// keywords typed in are what triggers it. No auto-parsing of arbitrary
// prose into multiple entries, since that's not reliable; this keeps
// the one unavoidable manual step (deciding trigger words) but removes
// everything else.
let bulkQueue = []; // { id, filename, content, keywords }
let bulkIdCounter = 0;

function guessKeywordsFromFilename(filename) {
  return filename
    .replace(/\.txt$/i, "")
    .replace(/^\d+[_\-\s]*/, "") // strip leading numbers like "01_"
    .replace(/[_\-]+/g, " ")
    .trim();
}

function adminHandleBulkFiles(event) {
  const files = Array.from(event.target.files || []);
  if (!files.length) return;

  let pending = files.length;
  files.forEach((file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      bulkQueue.push({
        id: ++bulkIdCounter,
        filename: file.name,
        content: e.target.result,
        keywords: guessKeywordsFromFilename(file.name),
      });
      pending--;
      if (pending === 0) renderBulkQueue();
    };
    reader.onerror = () => {
      pending--;
      if (pending === 0) renderBulkQueue();
    };
    reader.readAsText(file);
  });

  event.target.value = ""; // allow re-selecting the same file later
}

function renderBulkQueue() {
  const container = document.getElementById("adfBulkQueue");
  if (!container) return;
  if (!bulkQueue.length) {
    container.innerHTML = "";
    return;
  }

  container.innerHTML = `
    <div class="admin-edit-box">
      <div class="admin-field" style="margin-bottom:8px;">
        <label>${bulkQueue.length} file${bulkQueue.length > 1 ? "s" : ""} ready — set category + trigger keywords for each, then save</label>
      </div>
      ${bulkQueue
        .map(
          (item) => `
        <div class="admin-list-item" style="margin-bottom:10px;">
          <div style="font-size:.8rem;color:var(--white-soft);font-weight:500;margin-bottom:6px;">
            ${lucideSvg("file-text", 13)} ${escapeHtml(item.filename)} <span style="color:var(--white-dim);font-size:.68rem;">(${item.content.length.toLocaleString()} chars)</span>
          </div>
          <div class="admin-field" style="margin-bottom:6px;">
            <label>Category</label>
            <select onchange="bulkQueue.find(x=>x.id===${item.id}).category=this.value">
              <option value="knowledge" ${item.category !== "personality" ? "selected" : ""}>Knowledge (facts about San Vicente)</option>
              <option value="personality" ${item.category === "personality" ? "selected" : ""}>Personality (how Tala talks/acts)</option>
            </select>
          </div>
          <div class="admin-field" style="margin-bottom:6px;">
            <label>Trigger keywords (comma-separated — words a visitor might type that should bring up this content)</label>
            <input value="${escapeHtml(item.keywords)}" oninput="bulkQueue.find(x=>x.id===${item.id}).keywords=this.value">
          </div>
          <button class="admin-mini-btn danger" onclick="bulkQueue=bulkQueue.filter(x=>x.id!==${item.id});renderBulkQueue();">Remove from queue</button>
        </div>`,
        )
        .join("")}
      <div class="admin-edit-actions">
        <button class="admin-save-btn" id="adfBulkSaveBtn" onclick="adminSaveBulkQueue()">Save all ${bulkQueue.length} to Tala</button>
        <button class="admin-cancel-btn" onclick="bulkQueue=[];renderBulkQueue();">Cancel</button>
      </div>
    </div>`;
}

async function adminSaveBulkQueue() {
  if (!adminRequireWrite()) return;
  const saveBtn = document.getElementById("adfBulkSaveBtn");
  const invalid = bulkQueue.filter((item) => !item.keywords.trim());
  if (invalid.length) {
    alert(`Please add at least one keyword for: ${invalid.map((i) => i.filename).join(", ")}`);
    return;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = "Saving...";
  try {
    const rows = bulkQueue.map((item, i) => ({
      keywords: item.keywords
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      response: escapeHtml(item.content).replace(/\n/g, "<br>"),
      category: item.category || "knowledge",
      sort_order: aiData.length + i,
    }));
    const { error } = await sb.from("tala_responses").insert(rows);
    if (error) throw error;

    bulkQueue = [];
    await loadDataFromSupabase();
    renderAdminTala();
  } catch (err) {
    alert("Bulk save failed: " + (err.message || err));
    saveBtn.disabled = false;
    saveBtn.textContent = `Save all ${bulkQueue.length} to Tala`;
  }
}
function adminEditTala(id) {
  adminEditingTalaId = id;
  renderAdminTala();
}

async function adminSaveTala() {
  if (!adminRequireWrite()) return;
  const kw = document
    .getElementById("atfKw")
    .value.split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const r = document.getElementById("atfResp").value.trim();
  const cat = document.getElementById("atfCat").value;
  if (!kw.length || !r) {
    alert("At least one keyword and a response are required.");
    return;
  }
  try {
    if (adminEditingTalaId === "new") {
      const { error } = await sb
        .from("tala_responses")
        .insert({ keywords: kw, response: r, category: cat, sort_order: aiData.length });
      if (error) throw error;
    } else {
      const { error } = await sb
        .from("tala_responses")
        .update({ keywords: kw, response: r, category: cat })
        .eq("id", adminEditingTalaId);
      if (error) throw error;
    }
    await loadDataFromSupabase();
    adminEditingTalaId = null;
    renderAdminTala();
  } catch (err) {
    alert("Save failed: " + (err.message || err));
  }
}

async function adminDeleteTala(id) {
  if (!adminRequireWrite()) return;
  if (!confirm("Delete this response?")) return;
  try {
    const { error } = await sb.from("tala_responses").delete().eq("id", id);
    if (error) throw error;
    await loadDataFromSupabase();
    renderAdminTala();
  } catch (err) {
    alert("Delete failed: " + (err.message || err));
  }
}

async function adminSaveDefaultResponse() {
  if (!adminRequireWrite()) return;
  const val = document.getElementById("adfDefaultR").value.trim();
  if (!val || val === defaultR) return;
  try {
    const { error } = await sb
      .from("tala_settings")
      .upsert({ key: "default_response", value: val });
    if (error) throw error;
    defaultR = val;
  } catch (err) {
    alert("Save failed: " + (err.message || err));
  }
}

// ───────────── RESET TO DEFAULTS ─────────────

async function adminResetDefaults() {
  if (!adminRequireWrite()) return;
  if (
    !confirm(
      "This will erase ALL destinations, categories, and tala responses in Supabase and replace them with the original built-in defaults. Continue?",
    )
  )
    return;
  try {
    await sb.from("destinations").delete().neq("id", -1);
    await sb.from("tala_responses").delete().neq("id", -1);
    await sb.from("destination_categories").delete().neq("id", -1);

    const destRows = DEFAULT_DESTINATIONS.map((d, i) => ({
      name: d.name,
      lat: d.lat,
      lng: d.lng,
      category: d.category,
      image: d.image,
      images: d.images || [],
      description: d.description,
      tip: d.tip,
      color: d.color,
      sort_order: i,
      rating: d.stats.rating,
      travel: d.stats.travel,
      temp: d.stats.temp,
      season: d.stats.season,
    }));
    const talaRows = DEFAULT_TALA_DATA.map((t, i) => ({
      keywords: t.kw,
      response: t.r,
      sort_order: i,
    }));
    const catRows = Object.keys(DEFAULT_CAT_STYLE).map((key, i) => ({
      key,
      label: DEFAULT_CAT_STYLE[key].label,
      color: DEFAULT_CAT_STYLE[key].color,
      icon: DEFAULT_CAT_STYLE[key].icon,
      sort_order: i,
    }));

    await sb.from("destinations").insert(destRows);
    await sb.from("tala_responses").insert(talaRows);
    await sb.from("destination_categories").insert(catRows);
    await sb
      .from("tala_settings")
      .upsert({ key: "default_response", value: DEFAULT_FALLBACK_RESPONSE });

    await loadDataFromSupabase();
    rebuildMarkers();
    if (adminTab === "dest") renderAdminDest();
    else renderAdminTala();
    alert("Reset complete.");
  } catch (err) {
    alert("Reset failed: " + (err.message || err));
  }
}
