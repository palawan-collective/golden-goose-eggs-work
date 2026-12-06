const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { read, client, has } = require("./support/client.cjs");

// The timetable rules are pure, so they run in a bare context with no DOM.
const source = read("transport-model.js");
function model() {
  const context = vm.createContext({});
  vm.runInContext(source, context);
  return context.SanvicTransport;
}

// Manila is UTC+8 all year.
const manila = (iso) => new Date(iso);

test("the bundled timetable carries the three San Vicente services", () => {
  const m = model();
  const cfg = m.normalizeConfig(null);
  assert.equal(cfg.terminals.length, 3);
  assert.equal(cfg.services.length, 3);
  const names = cfg.services.map((s) => s.name).join(" | ");
  assert.match(names, /Binga/);
  assert.match(names, /El Nido/);
  assert.match(names, /Port Barton/);
  assert.equal(cfg.mock, true, "sample data must announce itself");
  const jeepney = cfg.services.find((s) => s.id === "jeepney-binga");
  assert.equal(jeepney.status, "live");
  assert.equal(jeepney.runs_on.join(","), "0,1,2,3,4,5,6");
});

test("the sheet and the editor read the same rules", () => {
  const m = model();
  const cfg = m.normalizeConfig(m.DEFAULT_CONFIG);
  assert.equal(cfg.services[0].departures.length, 6);
  const groups = m.directions(cfg.services[0]);
  assert.equal(groups.length, 2, "there and back are separate directions");
  assert.equal(groups[0].times.join(","), "07:00,12:00,16:00");
  assert.equal(groups[1].times.join(","), "08:30,13:30,17:30");
});

test("a corrupt saved row cannot empty the sheet on its own", () => {
  const m = model();
  // Not an object at all: the bundled sample is the only safe answer.
  assert.equal(m.normalizeConfig("nope").services.length, 3);
  assert.equal(m.normalizeConfig(null).terminals.length, 3);
  // A real object is respected, including deliberate empty lists.
  const emptied = m.normalizeConfig({ terminals: [], services: [] });
  assert.equal(emptied.terminals.length, 0);
  assert.equal(emptied.services.length, 0);
});

test("bad coordinates, modes, days and times are cleaned, not shown", () => {
  const m = model();
  const cfg = m.normalizeConfig({
    terminals: [{ name: "Dock", lat: "999", lng: "not-a-number" }],
    services: [
      {
        name: "Boat",
        mode: "rocket",
        status: "weird",
        runs_on: [9, -1, 2],
        departures: [
          { from: "A", to: "B", time: "25:00" },
          { from: "A", to: "B", time: "06:05" },
          { from: "", to: "B", time: "07:00" },
        ],
      },
    ],
  });
  assert.equal(cfg.terminals[0].lat, null);
  assert.equal(cfg.terminals[0].lng, null);
  assert.equal(cfg.services[0].mode, "van");
  assert.equal(cfg.services[0].status, "live");
  assert.equal(cfg.services[0].runs_on.join(","), "2");
  assert.equal(cfg.services[0].departures.length, 1);
  assert.equal(cfg.services[0].departures[0].time, "06:05");
});

test("next departures run in clock order and speak visitor language", () => {
  const m = model();
  const cfg = m.normalizeConfig(m.DEFAULT_CONFIG);
  // 00:30 UTC is 08:30 in Manila on a Monday: a departure is leaving now.
  const now = manila("2026-12-07T00:30:00Z");
  const next = m.nextDepartures(cfg, "jeepney-binga", { now, count: 2 });
  assert.equal(next[0].time, "08:30");
  assert.equal(next[0].when, "Now");
  assert.equal(next[1].time, "12:00");
  assert.equal(next[1].when, "in 3 h 30 min");
});

test("after the last run the next departure is tomorrow", () => {
  const m = model();
  const cfg = m.normalizeConfig(m.DEFAULT_CONFIG);
  // 10:00 UTC is 18:00 Manila; every jeepney has gone.
  const next = m.nextDepartures(cfg, "jeepney-binga", {
    now: manila("2026-12-06T10:00:00Z"),
    count: 1,
  });
  assert.equal(next[0].time, "07:00");
  assert.equal(next[0].dayOffset, 1);
  assert.equal(next[0].when, "Tomorrow");
});

test("a service that does not run today waits for its next day", () => {
  const m = model();
  const cfg = m.normalizeConfig({
    services: [
      {
        id: "market-day",
        name: "Market day van",
        mode: "van",
        runs_on: [1],
        departures: [{ from: "Poblacion", to: "Roxas", time: "07:00" }],
      },
    ],
  });
  // Sunday 12:00 in Manila.
  const next = m.nextDepartures(cfg, "market-day", {
    now: manila("2026-12-06T04:00:00Z"),
    count: 1,
  });
  assert.equal(next[0].dayOffset, 1);
  assert.equal(next[0].dayLabel, "Mon");
  assert.equal(next[0].when, "Tomorrow");
});

test("the Today summary prefers the soonest live service", () => {
  const m = model();
  const cfg = m.normalizeConfig(m.DEFAULT_CONFIG);
  // 05:30 Manila: the 06:00 El Nido bus is first, but it is still "planned".
  const stats = m.summary(cfg, { now: manila("2026-12-06T21:30:00Z") });
  assert.equal(stats.next.serviceId, "jeepney-binga");
  assert.equal(stats.next.time, "07:00");
  assert.equal(stats.liveCount, 1);
  assert.equal(stats.plannedCount, 2);
});

test("days read as words, not numbers", () => {
  const m = model();
  assert.equal(m.daysLabel([0, 1, 2, 3, 4, 5, 6]), "Daily");
  assert.equal(m.daysLabel([1, 2, 3, 4, 5]), "Mon–Fri");
  assert.equal(m.daysLabel([0, 6]), "Sun · Sat");
});

test("the page loads the model before the sheet, and the sheet before the app boots", () => {
  const html = read("index.html");
  const modelAt = html.indexOf("'transport-model.js'");
  const sheetAt = html.indexOf("'getting-around.js'");
  assert.ok(modelAt > -1, "transport-model.js must be in the loader");
  assert.ok(sheetAt > -1, "getting-around.js must be in the loader");
  assert.ok(modelAt < sheetAt, "the pure model loads first");
  assert.ok(html.includes('data-tab="transport"'), "the Backoffice needs its own tab");
});

test("Explore offers Transportation as a doorway, not an empty filter", () => {
  const app = client();
  assert.ok(has(app, 'class="es-chip es-chip-door"'), "the chip must be rendered by Explore");
  assert.ok(has(app, "sanvicGettingAround.open()"), "the chip must open the sheet");
  assert.ok(has(app, "hasTransportCategory"), "it must step aside if real transport places exist");
  assert.ok(
    app.includes('bus: \'<path d="M8 6v6"'),
    "the bus glyph is registered, not a pin fallback",
  );
  assert.ok(has(app, ".es-chip-door"), "the chip style ships with the sheet module");
});

test("the card, the sheet and the Backoffice editor are wired together", () => {
  const app = client();
  assert.ok(has(app, "window.sanvicGettingAroundCard = todayCardHtml"));
  assert.ok(has(app, "snap + gettingAround + pick"));
  assert.ok(has(app, "window.renderAdminTransport = bootAdmin"));
  assert.ok(has(app, 'transport: "renderAdminTransport"'));
  // The sheet must never present sample times as confirmed ones.
  assert.ok(has(app, "Sample timetable."));
  assert.ok(has(app, "Replace or reroute it in the Backoffice"));
});
