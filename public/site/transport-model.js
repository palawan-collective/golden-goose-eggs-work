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
    // Real pins, taken from the Google Maps places the operator gave us:
    // San Vicente Van Terminal (G7H3+JHW, Poblacion), Port Barton Bus Terminal
    // (C55H+J5V) and the Binga drop-off at Lumambong Beach (10.767598,
    // 119.319771). El Nido has no pin yet, so its bus route stays unlined.
    terminals: [
      {
        id: "san-vicente-terminal",
        name: "San Vicente Van & Bus Terminal",
        note: "Poblacion · Puerto Princesa, Roxas, Taytay, El Nido",
        lat: 10.528946,
        lng: 119.253865,
        kind: "terminal",
      },
      {
        id: "port-barton-terminal",
        name: "Port Barton Terminal",
        note: "Purok Maunlad · San Jose Road · shuttles and vans",
        lat: 10.409113,
        lng: 119.177922,
        kind: "terminal",
      },
      {
        id: "binga-lumambong",
        name: "Binga — Lumambong Beach",
        note: "Lumambong Beach · jeepney drop-off and pickup",
        lat: 10.767598,
        lng: 119.319771,
        kind: "stop",
      },
      {
        id: "el-nido-terminal",
        name: "El Nido Bus Terminal",
        note: "Unnamed Road · 59CW+M3J · buses and vans to San Vicente, Port Barton",
        lat: 11.171719,
        lng: 119.395153,
        kind: "stop",
      },
      {
        id: "puerto-princesa-terminal",
        name: "Puerto Princesa — San Jose Terminal",
        note: "Esteban, Santa Monica · the city's van and bus hub",
        lat: 9.783741,
        lng: 118.745099,
        kind: "terminal",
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
        // Road line from OpenStreetMap routing (OSRM), Poblacion → Lumambong.
        // It is data, not code: replace it in the Backoffice or re-import JSON.
        path: [
          [10.528925, 119.253877],
          [10.54066, 119.279914],
          [10.544354, 119.279049],
          [10.547679, 119.286017],
          [10.571651, 119.308785],
          [10.574939, 119.314913],
          [10.582043, 119.318198],
          [10.582659, 119.321472],
          [10.590941, 119.321586],
          [10.598281, 119.331247],
          [10.602578, 119.330088],
          [10.603734, 119.326262],
          [10.611714, 119.329194],
          [10.616488, 119.322276],
          [10.63714, 119.333068],
          [10.643925, 119.329218],
          [10.653358, 119.333954],
          [10.658043, 119.330149],
          [10.679757, 119.339492],
          [10.701926, 119.344921],
          [10.73588, 119.345087],
          [10.737522, 119.35023],
          [10.748029, 119.32924],
          [10.765839, 119.325267],
          [10.769573, 119.320978],
        ],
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
        // Road line from OSRM, San Vicente → El Nido, 123.5 km.
        path: [
          [10.528925, 119.253877],
          [10.538964, 119.277543],
          [10.525066, 119.285684],
          [10.537275, 119.30775],
          [10.528328, 119.314812],
          [10.532521, 119.325488],
          [10.52865, 119.341983],
          [10.519118, 119.347166],
          [10.510634, 119.365057],
          [10.571073, 119.360562],
          [10.602877, 119.371673],
          [10.604714, 119.379847],
          [10.624043, 119.388323],
          [10.628444, 119.411681],
          [10.646851, 119.430615],
          [10.652864, 119.429205],
          [10.655652, 119.44283],
          [10.68444, 119.459184],
          [10.70051, 119.492149],
          [10.716134, 119.491433],
          [10.720199, 119.495939],
          [10.740796, 119.489221],
          [10.751876, 119.506727],
          [10.784413, 119.505809],
          [10.8155, 119.495507],
          [10.81463, 119.475302],
          [10.82314, 119.472174],
          [10.825438, 119.463559],
          [10.837653, 119.453335],
          [10.846296, 119.464914],
          [10.860984, 119.45066],
          [10.867754, 119.421223],
          [10.876634, 119.412672],
          [10.95604, 119.407336],
          [10.978872, 119.415136],
          [11.005968, 119.414161],
          [11.0408, 119.431194],
          [11.045395, 119.423741],
          [11.059198, 119.422808],
          [11.148218, 119.436826],
          [11.157932, 119.423754],
          [11.152728, 119.413776],
          [11.155414, 119.406447],
          [11.145103, 119.40084],
          [11.171613, 119.395197],
        ],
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
        // Road line from OpenStreetMap routing (OSRM), Port Barton → Poblacion.
        path: [
          [10.409115, 119.177806],
          [10.410232, 119.176953],
          [10.413779, 119.179556],
          [10.41338, 119.181245],
          [10.421175, 119.180589],
          [10.42493, 119.183786],
          [10.426753, 119.189701],
          [10.425032, 119.191146],
          [10.425126, 119.193329],
          [10.421073, 119.194409],
          [10.422524, 119.198109],
          [10.431783, 119.199493],
          [10.434016, 119.196309],
          [10.433024, 119.193874],
          [10.436623, 119.192086],
          [10.437666, 119.189636],
          [10.44423, 119.191135],
          [10.443573, 119.193184],
          [10.446451, 119.192488],
          [10.447672, 119.195036],
          [10.449261, 119.194043],
          [10.450411, 119.1958],
          [10.454038, 119.197019],
          [10.454736, 119.207611],
          [10.459558, 119.214985],
          [10.465811, 119.219504],
          [10.468988, 119.224055],
          [10.475564, 119.227753],
          [10.476277, 119.230243],
          [10.47768, 119.228435],
          [10.480289, 119.230797],
          [10.483363, 119.230042],
          [10.48521, 119.231756],
          [10.484659, 119.24179],
          [10.482442, 119.240922],
          [10.479333, 119.242969],
          [10.47795, 119.244966],
          [10.478667, 119.248913],
          [10.475984, 119.250333],
          [10.478817, 119.255389],
          [10.487495, 119.261723],
          [10.493523, 119.261142],
          [10.500471, 119.262758],
          [10.506819, 119.269783],
          [10.512332, 119.26986],
          [10.520041, 119.264858],
          [10.520817, 119.261066],
          [10.523977, 119.259631],
          [10.525203, 119.253881],
          [10.528925, 119.253877],
        ],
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
      {
        id: "van-el-nido",
        name: "El Nido ↔ Port Barton van",
        mode: "van",
        operator: "Operator to be confirmed",
        fare_text: "₱— sample",
        duration_text: "About 2 h 30 min",
        runs_on: [0, 1, 2, 3, 4, 5, 6],
        stops: ["port-barton-terminal", "el-nido-terminal"],
        // Road line from OSRM, Port Barton → El Nido, 162.7 km.
        path: [
          [10.409115, 119.177806],
          [10.378011, 119.176966],
          [10.358926, 119.196115],
          [10.34193, 119.252296],
          [10.309597, 119.262949],
          [10.315159, 119.291371],
          [10.304894, 119.315386],
          [10.315792, 119.33146],
          [10.382459, 119.376969],
          [10.418284, 119.368832],
          [10.438411, 119.376122],
          [10.478538, 119.354103],
          [10.510634, 119.365057],
          [10.587174, 119.363795],
          [10.623758, 119.387974],
          [10.628444, 119.411681],
          [10.680347, 119.454605],
          [10.700645, 119.49224],
          [10.740796, 119.489221],
          [10.751876, 119.506727],
          [10.808846, 119.499913],
          [10.825595, 119.463404],
          [10.837803, 119.453318],
          [10.846354, 119.4649],
          [10.861546, 119.450033],
          [10.876767, 119.412641],
          [10.95604, 119.407336],
          [11.005968, 119.414161],
          [11.0408, 119.431194],
          [11.059198, 119.422808],
          [11.148218, 119.436826],
          [11.157932, 119.423754],
          [11.145103, 119.40084],
          [11.171613, 119.395197],
        ],
        status: "planned",
        departures: [
          {
            id: "v1",
            from: "Port Barton Terminal",
            to: "El Nido Bus Terminal",
            time: "07:00",
          },
          {
            id: "v2",
            from: "El Nido Bus Terminal",
            to: "Port Barton Terminal",
            time: "14:00",
          },
        ],
        contact: "",
        notes:
          "Vans run both ways when there are enough passengers. Sample times — confirm at the terminal.",
      },
      {
        id: "van-puerto-portbarton",
        name: "Puerto Princesa ↔ Port Barton van",
        mode: "van",
        operator: "Operator to be confirmed",
        fare_text: "₱— sample",
        duration_text: "About 3–4 hours",
        runs_on: [0, 1, 2, 3, 4, 5, 6],
        stops: ["port-barton-terminal", "puerto-princesa-terminal"],
        // Road line from OSRM, Port Barton → Puerto Princesa, 141.7 km.
        path: [
          [10.409115, 119.177806],
          [10.385519, 119.181452],
          [10.385172, 119.173206],
          [10.378011, 119.176966],
          [10.378073, 119.18434],
          [10.368988, 119.185749],
          [10.358926, 119.196115],
          [10.35556, 119.228346],
          [10.345509, 119.237551],
          [10.34193, 119.252296],
          [10.329197, 119.258205],
          [10.320285, 119.254067],
          [10.309597, 119.262949],
          [10.295782, 119.243654],
          [10.283489, 119.236548],
          [10.27025, 119.214398],
          [10.251561, 119.205663],
          [10.231135, 119.217216],
          [10.181418, 119.225288],
          [10.137234, 119.212156],
          [10.090268, 119.212457],
          [10.06313, 119.197389],
          [10.055433, 119.199281],
          [10.026305, 119.147292],
          [10.029488, 119.123868],
          [10.022988, 119.11628],
          [10.02013, 119.078051],
          [10.011537, 119.062679],
          [9.997211, 118.990722],
          [9.986056, 118.971961],
          [9.979448, 118.939127],
          [9.985593, 118.911263],
          [9.996041, 118.896411],
          [9.993283, 118.877974],
          [9.961998, 118.827267],
          [9.94365, 118.808238],
          [9.945802, 118.797418],
          [9.967072, 118.785331],
          [9.961763, 118.779349],
          [9.944665, 118.782582],
          [9.940575, 118.774549],
          [9.946412, 118.751085],
          [9.937729, 118.7377],
          [9.92463, 118.734185],
          [9.917528, 118.710452],
          [9.909681, 118.70343],
          [9.896629, 118.713546],
          [9.880982, 118.714951],
          [9.861659, 118.730077],
          [9.86397, 118.73447],
          [9.85912, 118.737718],
          [9.84031, 118.735794],
          [9.80249, 118.749255],
          [9.78373, 118.745098],
        ],
        status: "planned",
        departures: [
          {
            id: "pp1",
            from: "Port Barton Terminal",
            to: "Puerto Princesa — San Jose Terminal",
            time: "07:00",
          },
          {
            id: "pp2",
            from: "Puerto Princesa — San Jose Terminal",
            to: "Port Barton Terminal",
            time: "13:00",
          },
        ],
        contact: "",
        notes: "Vans leave when full. Sample times — confirm at the terminal.",
      },
      {
        id: "van-puerto-sanvicente",
        name: "Puerto Princesa ↔ San Vicente van",
        mode: "van",
        operator: "Operator to be confirmed",
        fare_text: "₱— sample",
        duration_text: "About 4–5 hours",
        runs_on: [0, 1, 2, 3, 4, 5, 6],
        stops: ["san-vicente-terminal", "puerto-princesa-terminal"],
        // Road line from OSRM, San Vicente → Puerto Princesa, 173.3 km.
        path: [
          [10.528925, 119.253877],
          [10.538964, 119.277543],
          [10.525066, 119.285684],
          [10.537275, 119.30775],
          [10.528328, 119.314812],
          [10.532521, 119.325488],
          [10.52865, 119.341983],
          [10.519118, 119.347166],
          [10.510634, 119.365057],
          [10.484489, 119.360411],
          [10.478387, 119.354116],
          [10.463162, 119.358473],
          [10.45301, 119.370824],
          [10.438411, 119.376122],
          [10.418284, 119.368832],
          [10.382459, 119.376969],
          [10.369661, 119.364233],
          [10.348543, 119.360009],
          [10.333313, 119.34989],
          [10.305314, 119.3171],
          [10.315142, 119.291542],
          [10.31155, 119.266197],
          [10.268005, 119.212729],
          [10.250481, 119.205537],
          [10.231135, 119.217216],
          [10.181418, 119.225288],
          [10.137234, 119.212156],
          [10.090268, 119.212457],
          [10.06313, 119.197389],
          [10.055433, 119.199281],
          [10.026305, 119.147292],
          [10.029488, 119.123868],
          [10.022988, 119.11628],
          [10.02013, 119.078051],
          [10.011537, 119.062679],
          [9.997211, 118.990722],
          [9.986056, 118.971961],
          [9.979448, 118.939127],
          [9.985593, 118.911263],
          [9.996041, 118.896411],
          [9.993283, 118.877974],
          [9.961998, 118.827267],
          [9.94365, 118.808238],
          [9.945802, 118.797418],
          [9.967072, 118.785331],
          [9.961763, 118.779349],
          [9.944665, 118.782582],
          [9.940575, 118.774549],
          [9.946412, 118.751085],
          [9.937729, 118.7377],
          [9.92463, 118.734185],
          [9.917528, 118.710452],
          [9.909681, 118.70343],
          [9.896629, 118.713546],
          [9.880982, 118.714951],
          [9.861659, 118.730077],
          [9.86397, 118.73447],
          [9.85912, 118.737718],
          [9.84031, 118.735794],
          [9.80249, 118.749255],
          [9.78373, 118.745098],
        ],
        status: "planned",
        departures: [
          {
            id: "pv1",
            from: "San Vicente Van & Bus Terminal",
            to: "Puerto Princesa — San Jose Terminal",
            time: "06:00",
          },
          {
            id: "pv2",
            from: "Puerto Princesa — San Jose Terminal",
            to: "San Vicente Van & Bus Terminal",
            time: "12:00",
          },
        ],
        contact: "",
        notes: "Vans leave when full. Sample times — confirm at the terminal.",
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

  // A road line: an ordered list of points. Accepted as [lat, lng] pairs (how
  // the routing service hands them over) or {lat, lng} objects (how this file
  // keeps them once saved), so both a shipped sample and an imported JSON work.
  function normalizePath(raw) {
    if (!Array.isArray(raw)) return [];
    const points = [];
    raw.forEach(function (pair) {
      if (points.length >= 800) return;
      const lat = latitude(Array.isArray(pair) ? pair[0] : pair && pair.lat);
      const lng = longitude(Array.isArray(pair) ? pair[1] : pair && pair.lng);
      if (lat === null || lng === null) return;
      points.push({ lat: lat, lng: lng });
    });
    return points;
  }

  // metres between two {lat, lng} points, good enough at barangay scale.
  function metersBetween(a, b) {
    if (!a || !b) return Infinity;
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLng = (b.lng - a.lng) * rad;
    const h =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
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
      path: normalizePath(source.path),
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

  // How far a saved road line may start or end from its stop before we stop
  // trusting it. A moved pin means the line is stale: better a straight guide
  // than a road that goes to the wrong place.
  const PATH_MATCH_METERS = 500;

  /**
   * The line the map draws for one service.
   *
   * `pins` are the stops that carry a coordinate; `points` is what gets drawn:
   * the saved road path when both its ends sit on the first and last pin, else
   * a straight guide between the pins. `onRoad` says which of the two a visitor
   * is looking at, so the popup never calls a straight line a road.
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
    const pins = stops
      .filter(function (stop) {
        return stop.pinned;
      })
      .map(function (stop) {
        return { id: stop.id, name: stop.name, lat: stop.lat, lng: stop.lng };
      });
    const path = normalizePath(service.path);
    const onRoad =
      path.length >= 2 &&
      pins.length >= 2 &&
      metersBetween(path[0], pins[0]) <= PATH_MATCH_METERS &&
      metersBetween(path[path.length - 1], pins[pins.length - 1]) <= PATH_MATCH_METERS;
    const points = onRoad
      ? path.map(function (point) {
          return { lat: point.lat, lng: point.lng };
        })
      : pins.map(function (pin) {
          return { lat: pin.lat, lng: pin.lng };
        });
    return {
      serviceId: service.id,
      name: service.name,
      mode: service.mode,
      status: service.status,
      stops: stops,
      pins: pins,
      points: points,
      onRoad: onRoad,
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
    normalizePath,
    metersBetween,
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
