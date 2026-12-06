/* Route lines for "Getting around", drawn on the main map.
 *
 * The timetable says where a service goes; this file turns that into a dashed
 * line you can look at. It owns one Leaflet layer and nothing else — no data of
 * its own, no pins of its own. Stops come from `site_settings.getting_around`,
 * so rerouting a service in the Backoffice reroutes the line.
 *
 * Honesty rules, because a wrong line is worse than no line:
 *   - a line joins two stops that both carry a pin; no pin, no line
 *   - the line is straight between stops, and says so in every popup
 *   - a service "being confirmed" draws dotted, a running one dashed
 */
(function () {
  "use strict";

  var layer = null;

  function model() {
    return window.SanvicTransport;
  }

  function config() {
    if (window.sanvicGettingAround && typeof window.sanvicGettingAround.getConfig === "function") {
      return window.sanvicGettingAround.getConfig();
    }
    return null;
  }

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return (
        {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }[char] || char
      );
    });
  }

  function reducedMotion() {
    try {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (_) {
      return false;
    }
  }

  // Which services can actually be drawn right now.
  function plan(ids) {
    var M = model();
    var cfg = config();
    if (!M || !cfg) return [];
    var wanted = null;
    if (typeof ids === "string" && ids) wanted = [ids];
    else if (Array.isArray(ids) && ids.length) wanted = ids;
    return M.routes(cfg).filter(function (route) {
      return !wanted || wanted.indexOf(route.serviceId) !== -1;
    });
  }

  /**
   * The live Leaflet map. `map` in app-map-explore-today.js is a top-level
   * `let`, which is NOT a property of `window` — so `window.map` is undefined
   * and starting there meant every button drew nothing. Ask the accessor the
   * map module publishes, then the global binding, then window.
   */
  function getMap() {
    if (typeof window.sanvicMap === "function") {
      try {
        var early = window.sanvicMap();
        if (early) return early;
      } catch (_) {}
    }
    if (window.map) return window.map;
    try {
      if (typeof map !== "undefined" && map) return map;
    } catch (_) {}
    return null;
  }

  function visible() {
    return !!layer;
  }

  function clear() {
    var map = getMap();
    if (layer && map && typeof map.removeLayer === "function") {
      try {
        map.removeLayer(layer);
      } catch (_) {}
    }
    layer = null;
  }

  function routeName(route) {
    return route.points
      .map(function (point) {
        return point.name;
      })
      .join(" → ");
  }

  function popupFor(route) {
    var cfg = config();
    var sample = cfg && cfg.mock ? " · sample timetable" : "";
    var note = route.onRoad
      ? "Follows the road between the stops"
      : "Straight guide between stops, not the road";
    return (
      "<strong>" +
      esc(route.name) +
      "</strong><br>" +
      esc(routeName(route)) +
      '<br><span style="opacity:.7">' +
      esc(note) +
      esc(sample) +
      ".</span>"
    );
  }

  function paint(routes) {
    var map = getMap();
    var M = model();
    if (!map || !M || typeof window.L === "undefined" || !routes.length) return 0;
    clear();
    layer = window.L.layerGroup();
    routes.forEach(function (route) {
      var color = M.modeInfo(route.mode).color;
      var points = route.points.map(function (point) {
        return [point.lat, point.lng];
      });
      window.L.polyline(points, {
        color: color,
        weight: route.onRoad ? 4 : 3,
        opacity: route.onRoad ? 0.9 : 0.7,
        // Solid on a real road (dotted while unconfirmed), dashed when the only
        // honest thing to draw is a straight line between two pins.
        dashArray: route.status === "planned" ? "2 9" : route.onRoad ? null : "10 8",
        lineCap: "round",
        lineJoin: "round",
      })
        .bindPopup(popupFor(route))
        .addTo(layer);
      route.pins.forEach(function (point, index) {
        var ends = index === 0 || index === route.pins.length - 1;
        window.L.circleMarker([point.lat, point.lng], {
          radius: ends ? 7 : 5,
          color: color,
          weight: 3,
          fillColor: "#08131f",
          fillOpacity: 0.95,
        })
          .bindPopup(
            "<strong>" +
              esc(point.name) +
              "</strong><br>" +
              esc(route.name) +
              (ends ? "" : " · stop"),
          )
          .addTo(layer);
      });
    });
    layer.addTo(map);
    try {
      map.fitBounds(layer.getBounds().pad(0.3), {
        maxZoom: 13,
        animate: !reducedMotion(),
      });
    } catch (_) {}
    return routes.length;
  }

  function leaveSheet() {
    if (window.sanvicGettingAround && typeof window.sanvicGettingAround.close === "function") {
      window.sanvicGettingAround.close();
    }
    // Explore and Today are sheets lying over the map, so dockNav("discover")
    // hid the very line about to be drawn. Clear the panels and stand on the
    // map itself instead.
    try {
      if (typeof window.closeAllPanels === "function") window.closeAllPanels();
      if (typeof window.setActiveDock === "function") window.setActiveDock("map");
    } catch (_) {}
  }

  /**
   * Draw one service (`ids` = [serviceId]) or every drawable service (`ids`
   * omitted). Returns the number of lines it will draw, 0 when nothing can be
   * drawn — the caller then explains why instead of showing an empty map.
   */
  function show(ids) {
    var routes = plan(ids);
    if (!routes.length) return 0;
    if (!getMap()) return -1;
    leaveSheet();
    // The sheet is still sliding away; drawing first would size to the wrong
    // viewport, so wait for the transition the sheet runs.
    // Panels finish sliding before the map is measured, or fitBounds lands on
    // a viewport that no longer exists.
    window.setTimeout(function () {
      var map = getMap();
      if (map && typeof map.invalidateSize === "function") {
        try {
          map.invalidateSize();
        } catch (_) {}
      }
      paint(plan(ids));
    }, 420);
    return routes.length;
  }

  function hide() {
    clear();
    return false;
  }

  // Show everything, or take it away when the lines are already up.
  function toggle() {
    if (visible()) return hide();
    return show(null) > 0;
  }

  window.sanvicTransportMap = {
    show: show,
    showAll: function () {
      return show(null);
    },
    hide: hide,
    toggle: toggle,
    visible: visible,
    clear: clear,
    // For tests and for the sheet: which lines could be drawn, without a map.
    plan: plan,
    map: getMap,
  };
})();
