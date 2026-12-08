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

test("the bundled timetable carries the four San Vicente services", () => {
  const m = model();
  const cfg = m.normalizeConfig(null);
  assert.equal(cfg.terminals.length, 5);
  assert.equal(cfg.services.length, 6);
  const names = cfg.services.map((s) => s.name).join(" | ");
  assert.match(names, /Binga/);
  assert.match(names, /El Nido/);
  assert.match(names, /Port Barton/);
  assert.match(names, /El Nido ↔ Port Barton van/, "vans run from Port Barton to El Nido too");
  assert.match(names, /Port Barton van/, "and Port Barton ↔ Puerto Princesa");
  assert.match(names, /San Vicente van/, "and San Vicente ↔ Puerto Princesa");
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
  assert.equal(m.normalizeConfig("nope").services.length, 6);
  assert.equal(m.normalizeConfig(null).terminals.length, 5);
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
  assert.equal(stats.plannedCount, 5, "everything except the jeepney waits on confirmed times");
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

test("each sample route carries a real road line, not a straight hop", () => {
  const m = model();
  const cfg = m.normalizeConfig(null);

  const jeepney = m.routePoints(cfg, "jeepney-binga");
  assert.equal(jeepney.drawable, true);
  assert.equal(jeepney.pins.length, 2);
  assert.equal(jeepney.onRoad, true, "the shipped line follows the road");
  assert.ok(jeepney.points.length > 10, "a road is more than two points");
  // It starts at the terminal and lands within walking distance of the beach.
  assert.ok(m.metersBetween(jeepney.points[0], jeepney.pins[0]) < 60);
  assert.ok(m.metersBetween(jeepney.points[jeepney.points.length - 1], jeepney.pins[1]) < 500);

  const shuttle = m.routePoints(cfg, "shuttle-port-barton");
  assert.equal(shuttle.onRoad, true);
  assert.ok(shuttle.points.length > 10);

  // El Nido is pinned now, so the bus and the Port Barton van both draw roads.
  const bus = m.routePoints(cfg, "bus-el-nido");
  assert.equal(bus.drawable, true);
  assert.equal(bus.onRoad, true);
  assert.equal(bus.points.length, 45, "San Vicente → El Nido, 123.5 km of road");
  assert.ok(m.metersBetween(bus.points[bus.points.length - 1], bus.pins[1]) < 500);

  const van = m.routePoints(cfg, "van-el-nido");
  assert.equal(van.onRoad, true);
  assert.equal(van.points.length, 34, "Port Barton → El Nido, 162.7 km of road");
  const puerto = m.routePoints(cfg, "van-puerto-sanvicente");
  assert.equal(puerto.onRoad, true);
  assert.equal(puerto.points.length, 61, "San Vicente → Puerto Princesa, 173 km of road");
  assert.equal(m.routes(cfg).length, 6, "every service can draw");
});

test("a moved pin falls back to a straight guide instead of a stale road", () => {
  const m = model();
  const cfg = m.normalizeConfig(null);
  const binga = cfg.terminals.find((t) => t.id === "binga-lumambong");
  binga.lat = 10.55; // nowhere near Lumambong
  binga.lng = 119.2;
  const route = m.routePoints(cfg, "jeepney-binga");
  assert.equal(route.onRoad, false, "the saved road no longer matches the stops");
  assert.equal(route.points.length, 2, "so it draws the honest straight guide");
  assert.equal(route.drawable, true);

  // Losing a pin leaves the service undrawable, and it says which stop to pin.
  const elNido = cfg.terminals.find((t) => t.id === "el-nido-terminal");
  elNido.lat = null;
  elNido.lng = null;
  const bus = m.routePoints(cfg, "bus-el-nido");
  assert.equal(bus.drawable, false, "a road with one end missing is not a line");
  assert.equal(bus.stops[1].pinned, false, "the sheet names the stop to pin");
  assert.equal(m.routes(cfg).length, 4, "the jeepney, the shuttle and both Puerto runs still draw");

  // Bad geometry is dropped rather than drawn.
  const odd = m.normalizeConfig({
    terminals: [
      { id: "a", name: "A", lat: 10.5, lng: 119.2 },
      { id: "b", name: "B", lat: 10.6, lng: 119.3 },
    ],
    services: [
      {
        id: "s",
        name: "S",
        stops: ["a", "b", "ghost"],
        path: [
          [10.5, 119.2],
          [999, 119.2],
          [10.6, 119.3],
        ],
      },
    ],
  });
  const clean = m.routePoints(odd, "s");
  assert.equal(clean.stops.length, 2, "unknown ids are dropped");
  assert.equal(clean.points.length, 2, "the impossible point is dropped");
  assert.equal(clean.onRoad, true, "what is left still matches both pins");
});

test("the Today board lists the next two departures, soonest first", () => {
  const m = model();
  const cfg = m.normalizeConfig(null);
  // 07:05 in Manila on a Sunday: the 07:00 has gone, 08:30 is next.
  const rows = m.upcoming(cfg, { now: manila("2026-12-05T23:05:00Z"), limit: 2 });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].time, "08:30");
  assert.equal(rows[0].waitMinutes, 85);
  assert.equal(rows[1].time, "12:00");
  assert.equal(rows[0].serviceId, "jeepney-binga");
  // Nothing planned reaches the board.
  assert.equal(
    rows.some((row) => row.serviceId !== "jeepney-binga"),
    false,
  );
});

test("the map, the sheet and the card ship together", () => {
  const app = client();
  const html = read("index.html");
  const mapAt = html.indexOf("'transport-map.js'");
  const sheetAt = html.indexOf("'getting-around.js'");
  assert.ok(mapAt > -1, "transport-map.js must be in the loader");
  assert.ok(mapAt < sheetAt, "the map layer loads before the sheet that calls it");
  assert.ok(has(app, "window.sanvicTransportMap = {"), "the map layer exposes itself");
  assert.ok(has(app, "routes.show(serviceId)"), "a service card draws its own line");
  assert.ok(has(app, "routes.showAll()"), "the sheet can show every route");
  assert.ok(has(app, 'data-sga-route="'), "the card button carries the service id");
  assert.ok(has(app, "The map is still loading"), "a dead button must say why");
  assert.ok(
    has(app, "Straight guide between stops, not the road"),
    "a line never pretends to be the road",
  );
  assert.ok(has(app, "Departing soon"), "the Today card leads with the next departure");
  assert.ok(has(app, "Leaving now"), "a departure about to leave says so");
  assert.ok(has(app, "Stops on the map route"), "the Backoffice picks the stops the line joins");
  assert.ok(has(app, "window.gtToggleStop = toggleStop"), "and that picker is wired");
});

test("the lines never strand the visitor on the map", () => {
  const app = client();
  // The partners tapped a service, the sheet slid away, and the map became a
  // page with no close: "you can't close it or go back".
  assert.ok(has(app, 'id="sanvicRouteBar"'), "the lines bring their own bar");
  assert.ok(has(app, "Transport routes"), "the bar says what is on the map");
  assert.ok(has(app, "sanvicRouteBarClear"), "Clear takes the lines away");
  assert.ok(has(app, 'id="sanvicRouteBarBack"'), "Back leaves the map");
  assert.ok(has(app, 'window.dockNav("discover")'), "Back lands on Explore");
  assert.ok(has(app, 'event.key === "Escape"'), "Escape clears them too");
  assert.ok(has(app, "hideBar()"), "cleared lines take the bar with them");
  assert.ok(
    has(app, 'dock.classList.add("visible")'),
    "the dock stays on screen as the other way back",
  );
});

test("buttons reach the real map, not window.map", () => {
  const app = client();
  // `map` is a top-level `let` in app-map-explore-today.js, so it is not a
  // property of window. Reaching for window.map is how "Show on map" silently
  // stopped working.
  assert.ok(has(app, "window.sanvicMap = () => map"), "the map module publishes an accessor");
  assert.ok(has(app, 'typeof window.sanvicMap === "function"'), "the sheet asks for it");
  assert.ok(has(app, "function getMap()"), "the route layer resolves the map once");
  assert.ok(has(app, "window.closeAllPanels()"), "the sheet stands on the bare map, not over it");
  assert.ok(has(app, "map.invalidateSize()"), "the map is re-measured after the panels slide away");
});
