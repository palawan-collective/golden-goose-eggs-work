/* Shared pure timetable rules for "Getting around".
 *
 * No DOM, no database, no network. The sheet and the Backoffice editor both
 * read their rules from here, and `tests/getting-around.test.cjs` pins them.
 *
 * The data lives in one `site_settings` row (key `getting_around`) as JSON:
 *   { version, mock, verified_on, intro, terminals[], services[] }
 *
 * A service is a route with fixed departure times, not a live feed. Everything
 * a visitor reads is a sample until an editor replaces it in the Backoffice and
 * unticks "sample data".
 */
(function (root) {
  "use strict";

  const VERSION = 1;
  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const DAY_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  const MODES = {
    jeepney: { label: "Jeepney", icon: "bus", color: "#5eead4" },
    bus: { label: "Bus", icon: "bus-front", color: "#fbbf24" },
    van: { label: "Van", icon: "car-front", color: "#a78bfa" },
    shuttle: { label: "Shuttle", icon: "car-front", color: "#a78bfa" },
    boat: { label: "Boat", icon: "ship", color: "#38bdf8" },
    tricycle: { label: "Tricycle", icon: "car", color: "#f472b6" },
  };

  // Sample timetable. It exists so the sheet and the editor are usable before
  // the operators have confirmed anything. Every card built from this is
  // labelled as a sample; the Backoffice replaces it without a deploy.
  const DEFAULT_CONFIG = {
    version: VERSION,
    mock: true,
    verified_on: "2026-12-06",
    intro:
      "Jeepneys, buses and shuttles around San Vicente. These are sample times until each operator confirms the schedule.",
    // Approximate pins: the centre of each barangay, taken from the PSA
    // boundary file the map already ships (barangays.geojson.js). They are
    // good enough to draw a sample route; an editor replaces them with the
    // real terminal position in the Backoffice.
    terminals: [
      {
        id: "san-vicente-terminal",
        name: "San Vicente Van & Bus Terminal",
        note: "Puerto Princesa · Roxas · Taytay · El Nido",
        lat: 10.49886,
        lng: 119.28918,
        kind: "terminal",
      },
      {
        id: "port-barton-terminal",
        name: "Port Barton Terminal",
        note: "Village centre · shuttles and vans",
        lat: 10.41373,
        lng: 119.17033,
        kind: "terminal",
      },
      {
        id: "binga-lumambong",
        name: "Binga — Lumambong Beach",
        note: "West coast · jeepney terminus",
        lat: 10.76556,
        lng: 119.323,
        kind: "stop",
      },
      {
        id: "el-nido-terminal",
        name: "El Nido Bus Terminal",
        note: "Outside San Vicente · pin it to draw the bus route",
        lat: null,
        lng: null,
        kind: "stop",
      },
    ],
    services: [
      {
        id: "jeepney-binga",
        name: "Poblacion ↔ Binga jeepney",
        mode: "jeepney",
        operator: "Local operator — to confirm",
        fare_text: "₱60 sample",
        duration_text: "About 1 hour",
        runs_on: [0, 1, 2, 3, 4, 5, 6],
        status: "live",
        stops: ["san-vicente-terminal", "binga-lumambong"],
        departures: [
          {
            id: "j1",
            from: "Poblacion (San Vicente Terminal)",
            to: "Binga — Lumambong Beach",
            time: "07:00",
          },
          {
            id: "j2",
            from: "Poblacion (San Vicente Terminal)",
            to: "Binga — Lumambong Beach",
            time: "12:00",
          },
          {
            id: "j3",
            from: "Poblacion (San Vicente Terminal)",
            to: "Binga — Lumambong Beach",
            time: "16:00",
          },
          {
            id: "j4",
            from: "Binga — Lumambong Beach",
            to: "Poblacion (San Vicente Terminal)",
            time: "08:30",
          },
          {
            id: "j5",
            from: "Binga — Lumambong Beach",
            to: "Poblacion (San Vicente Terminal)",
            time: "13:30",
          },
          {
            id: "j6",
            from: "Binga — Lumambong Beach",
            to: "Poblacion (San Vicente Terminal)",
            time: "17:30",
          },
        ],
        contact: "",
        notes: "Runs daily. Sample timetable — confirm with the driver before travelling.",
      },
      {
        id: "bus-el-nido",
        name: "El Nido ↔ San Vicente bus",
        mode: "bus",
        operator: "Operator to be confirmed",
        fare_text: "₱— sample",
        duration_text: "About 3–4 hours",
        runs_on: [0, 1, 2, 3, 4, 5, 6],
        status: "planned",
        stops: ["san-vicente-terminal", "el-nido-terminal"],
        departures: [
          {
            id: "b1",
            from: "San Vicente Terminal",
            to: "El Nido",
            time: "06:00",
          },
          {
            id: "b2",
            from: "El Nido",
            to: "San Vicente Terminal",
            time: "13:00",
          },
        ],
        contact: "",
        notes: "Timetable being confirmed with the operator. Sample times only.",
      },
      {
        id: "shuttle-port-barton",
        name: "Port Barton → San Vicente shuttle",
        mode: "shuttle",
        operator: "Operator to be confirmed",
        fare_text: "₱— sample",
        duration_text: "About 1–1.5 hours",
        runs_on: [0, 1, 2, 3, 4, 5, 6],
        status: "planned",
        stops: ["port-barton-terminal", "san-vicente-terminal"],
        departures: [
          {
            id: "s1",
            from: "Port Barton Terminal",
            to: "San Vicente Terminal",
            time: "08:00",
          },
          {
            id: "s2",
            from: "San Vicente Terminal",
            to: "Port Barton Terminal",
            time: "15:00",
          },
        ],
        contact: "",
        notes: "Timetable being confirmed with the operator. Sample times only.",
      },
    ],
  };

  const isObject = (value) => !!value && typeof value === "object" && !Array.isArray(value);
  const text = (value, max) =>
    String(value == null ? "" : value)
      .trim()
      .slice(0, max);

  function number(value) {
    if (value === null || value === undefined || value === "") return null;
    const n = Number(value);
    return Number.isFinite(n) && Math.abs(n) <= 180 ? n : null;
  }

  function latitude(value) {
    const n = number(value);
    return n !== null && Math.abs(n) <= 90 ? n : null;
  }

  function longitude(value) {
    const n = number(value);
    return n !== null && Math.abs(n) <= 180 ? n : null;
  }

  function normalizeTerminal(raw, index) {
    const source = isObject(raw) ? raw : {};
    const kind = source.kind === "stop" ? "stop" : "terminal";
    return {
      id: text(source.id, 60) || "stop-" + (index + 1),
      name: text(source.name, 90) || "Untitled stop " + (index + 1),
      note: text(source.note, 160),
      lat: latitude(source.lat),
      lng: longitude(source.lng),
      kind: kind,
    };
  }

  const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

  function minutesOf(time) {
    const match = TIME_RE.exec(String(time || ""));
    if (!match) return null;
    return Number(match[1]) * 60 + Number(match[2]);
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function timeOf(minutes) {
    const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
    return pad2(Math.floor(m / 60)) + ":" + pad2(m % 60);
  }

  function normalizeDeparture(raw, index) {
    const source = isObject(raw) ? raw : {};
    const minutes = minutesOf(source.time);
    if (minutes === null) return null;
    const from = text(source.from, 90);
    const to = text(source.to, 90);
    if (!from || !to) return null;
    return {
      id: text(source.id, 40) || "departure-" + (index + 1),
      from: from,
      to: to,
      time: timeOf(minutes),
    };
  }

  function normalizeDays(raw) {
    if (!Array.isArray(raw)) return [0, 1, 2, 3, 4, 5, 6];
    const seen = {};
    raw.forEach((day) => {
      const n = Number(day);
      if (Number.isInteger(n) && n >= 0 && n <= 6) seen[n] = true;
    });
    const days = Object.keys(seen)
      .map(function (key) {
        return Number(key);
      })
      .sort(function (a, b) {
        return a - b;
      });
    return days.length ? days : [0, 1, 2, 3, 4, 5, 6];
  }

  // Terminal ids in the order the route visits them. Free text in the sheet
  // still comes from the departures; this list exists so the map knows which
  // pins to join, and so an editor can reroute without touching the code.
  function normalizeStops(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = {};
    const stops = [];
    raw.forEach(function (value) {
      const id = text(value, 60);
      if (!id || seen[id] || stops.length >= 12) return;
      seen[id] = true;
      stops.push(id);
    });
    return stops;
  }

  function normalizeService(raw, index) {
    const source = isObject(raw) ? raw : {};
    const mode = Object.prototype.hasOwnProperty.call(MODES, source.mode) ? source.mode : "van";
    const departures = Array.isArray(source.departures)
      ? source.departures
          .map(normalizeDeparture)
          .filter(Boolean)
          .sort(function (a, b) {
            return minutesOf(a.time) - minutesOf(b.time);
          })
      : [];
    return {
      id: text(source.id, 60) || "service-" + (index + 1),
      name: text(source.name, 90) || "Untitled service " + (index + 1),
      mode: mode,
      operator: text(source.operator, 90),
      fare_text: text(source.fare_text, 60),
      duration_text: text(source.duration_text, 60),
      runs_on: normalizeDays(source.runs_on),
      stops: normalizeStops(source.stops),
      status: source.status === "planned" ? "planned" : "live",
      departures: departures,
      contact: text(source.contact, 120),
      notes: text(source.notes, 300),
    };
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeConfig(raw) {
    if (!isObject(raw)) return clone(DEFAULT_CONFIG);
    const terminals = Array.isArray(raw.terminals)
      ? raw.terminals.map(normalizeTerminal).filter(Boolean)
      : [];
    const services = Array.isArray(raw.services)
      ? raw.services.map(normalizeService).filter(Boolean)
      : [];
    return {
      version: VERSION,
      mock: raw.mock !== false,
      verified_on: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.verified_on || ""))
        ? String(raw.verified_on)
        : "",
      intro: text(raw.intro, 400) || DEFAULT_CONFIG.intro,
      terminals: terminals,
      services: services,
    };
  }

  function modeInfo(mode) {
    return MODES[mode] || MODES.van;
  }

  function daysLabel(days) {
    const list = normalizeDays(days);
    if (list.length === 7) return "Daily";
    if (list.length === 5 && list.join(",") === "1,2,3,4,5") return "Mon–Fri";
    return list.map((day) => DAY_NAMES[day]).join(" · ");
  }

  // Manila is UTC+8 all year; no daylight saving, so a fixed offset is exact.
  function clock(now) {
    const date = now instanceof Date ? now : new Date(now);
    const ms = date.getTime() + 8 * 60 * 60 * 1000;
    const shifted = new Date(ms);
    return {
      day: shifted.getUTCDay(),
      minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
      date: shifted,
    };
  }

  function waitLabel(waitMinutes, dayOffset, dayIndex) {
    if (dayOffset === 0 && waitMinutes <= 0) return "Now";
    if (dayOffset === 0) {
      const hours = Math.floor(waitMinutes / 60);
      const minutes = waitMinutes % 60;
      if (hours <= 0) return "in " + minutes + " min";
      if (minutes === 0) return "in " + hours + " h";
      return "in " + hours + " h " + minutes + " min";
    }
    if (dayOffset === 1) return "Tomorrow";
    return DAY_FULL[dayIndex];
  }

  /**
   * The next departures for one service, in clock order, computed in Manila
   * time. Returns [] when the service is missing. Each item:
   *   { id, from, to, time, waitMinutes, dayOffset, dayLabel, when }
   * `when` is the visitor-facing line ("in 3 h 12 min", "Tomorrow", "Mon").
   */
  function nextDepartures(config, serviceId, options) {
    const opts = isObject(options) ? options : {};
    const count = Number.isInteger(opts.count) && opts.count > 0 ? opts.count : 3;
    const now = clock(opts.now === undefined ? Date.now() : opts.now);
    const list = isObject(config) && Array.isArray(config.services) ? config.services : [];
    const service = list.find(function (item) {
      return item && item.id === serviceId;
    });
    if (!service || !Array.isArray(service.departures)) return [];
    const days = normalizeDays(service.runs_on);
    const results = [];
    for (let offset = 0; offset <= 7 && results.length < count; offset++) {
      const dayIndex = (now.day + offset) % 7;
      if (!days.includes(dayIndex)) continue;
      service.departures.forEach(function (departure) {
        const minutes = minutesOf(departure.time);
        if (minutes === null) return;
        if (offset === 0 && minutes < now.minutes) return;
        const wait = offset * 1440 + minutes - now.minutes;
        results.push({
          id: departure.id,
          from: departure.from,
          to: departure.to,
          time: departure.time,
          waitMinutes: wait,
          dayOffset: offset,
          dayLabel: DAY_NAMES[dayIndex],
          when: waitLabel(wait, offset, dayIndex),
        });
      });
      results.sort(function (a, b) {
        return a.waitMinutes - b.waitMinutes;
      });
    }
    return results.slice(0, count);
  }

  // Departures grouped by direction, for a timetable block. Order follows the
  // route as written, so "there and back" reads in the order an editor typed.
  function directions(service) {
    const groups = [];
    const index = {};
    const list = isObject(service) && Array.isArray(service.departures) ? service.departures : [];
    list.forEach(function (departure) {
      const key = departure.from + "|" + departure.to;
      if (!Object.prototype.hasOwnProperty.call(index, key)) {
        index[key] = groups.length;
        groups.push({ from: departure.from, to: departure.to, times: [] });
      }
      groups[index[key]].times.push(departure.time);
    });
    groups.forEach(function (group) {
      group.times.sort();
    });
    return groups;
  }

  function summary(config, options) {
    const opts = isObject(options) ? options : {};
    const services = isObject(config) && Array.isArray(config.services) ? config.services : [];
    let next = null;
    let liveCount = 0;
    let plannedCount = 0;
    services.forEach(function (service) {
      if (service.status === "planned") {
        plannedCount += 1;
        return;
      }
      liveCount += 1;
      const upcoming = nextDepartures(config, service.id, { now: opts.now, count: 1 })[0];
      if (upcoming && (!next || upcoming.waitMinutes < next.waitMinutes)) {
        next = Object.assign({}, upcoming, {
          serviceId: service.id,
          serviceName: service.name,
          mode: service.mode,
        });
      }
    });
    return { next: next, liveCount: liveCount, plannedCount: plannedCount };
  }

  /**
   * The line the map draws for one service: its stops in order, with the ones
   * that carry a pin. A line needs two pinned stops — until then `drawable`
   * is false and the sheet asks for a pin instead of inventing a path.
   */
  function routePoints(config, serviceId) {
    const services = isObject(config) && Array.isArray(config.services) ? config.services : [];
    const service = services.find(function (item) {
      return item && item.id === serviceId;
    });
    if (!service) return null;
    const terminals = isObject(config) && Array.isArray(config.terminals) ? config.terminals : [];
    const byId = {};
    terminals.forEach(function (terminal) {
      if (terminal && terminal.id) byId[terminal.id] = terminal;
    });
    const stops = normalizeStops(service.stops)
      .map(function (id) {
        return byId[id];
      })
      .filter(Boolean)
      .map(function (terminal) {
        const pinned = terminal.lat !== null && terminal.lng !== null;
        return {
          id: terminal.id,
          name: terminal.name,
          pinned: pinned,
          lat: pinned ? Number(terminal.lat) : null,
          lng: pinned ? Number(terminal.lng) : null,
        };
      });
    const points = stops
      .filter(function (stop) {
        return stop.pinned;
      })
      .map(function (stop) {
        return { id: stop.id, name: stop.name, lat: stop.lat, lng: stop.lng };
      });
    return {
      serviceId: service.id,
      name: service.name,
      mode: service.mode,
      status: service.status,
      stops: stops,
      points: points,
      drawable: points.length >= 2,
    };
  }

  // Every service that can be drawn, in sheet order.
  function routes(config) {
    const services = isObject(config) && Array.isArray(config.services) ? config.services : [];
    return services
      .map(function (service) {
        return service && service.id ? routePoints(config, service.id) : null;
      })
      .filter(function (route) {
        return !!route && route.drawable;
      });
  }

  // The next departures across every running service, soonest first. The Today
  // card is built from this; planned services stay out of it on purpose.
  function upcoming(config, options) {
    const opts = isObject(options) ? options : {};
    const limit = Number.isInteger(opts.limit) && opts.limit > 0 ? opts.limit : 2;
    const services = isObject(config) && Array.isArray(config.services) ? config.services : [];
    const rows = [];
    services.forEach(function (service) {
      if (!service || service.status === "planned") return;
      nextDepartures(config, service.id, { now: opts.now, count: limit }).forEach(function (item) {
        rows.push(
          Object.assign({}, item, {
            serviceId: service.id,
            serviceName: service.name,
            mode: service.mode,
          }),
        );
      });
    });
    rows.sort(function (a, b) {
      return a.waitMinutes - b.waitMinutes || String(a.time).localeCompare(String(b.time));
    });
    return rows.slice(0, limit);
  }

  const api = {
    VERSION,
    DAY_NAMES,
    MODES,
    DEFAULT_CONFIG,
    normalizeConfig,
    normalizeTerminal,
    normalizeService,
    normalizeDeparture,
    normalizeDays,
    modeInfo,
    daysLabel,
    minutesOf,
    timeOf,
    clock,
    nextDepartures,
    directions,
    routePoints,
    routes,
    upcoming,
    waitLabel,
    summary,
    clone,
  };

  root.SanvicTransport = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
