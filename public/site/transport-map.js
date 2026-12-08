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
    hideBar();
  }

  /* ──────────────────────── A WAY OFF THE MAP ────────────────────────
   * The partners tapped a service, the sheet slid away and the lines stayed
   * with no control anywhere on screen to take them off: "once you enter in
   * this page you can't close it or go back". So the lines now bring their own
   * bar, with Clear (take the lines away, stay on the map) and Back (take the
   * lines away and return to Explore). Escape does the same as Clear.
   */
  function mountBarStyle() {
    if (document.getElementById("sanvicRouteBarCss")) return;
    var style = document.createElement("style");
    style.id = "sanvicRouteBarCss";
    style.textContent =
      ".srb{position:fixed;left:50%;transform:translateX(-50%) translateY(10px);bottom:calc(88px + env(safe-area-inset-bottom,0px));z-index:116;display:flex;align-items:center;gap:8px;max-width:calc(100vw - 20px);padding:7px 7px 7px 13px;border-radius:999px;background:rgba(8,18,30,.94);border:1px solid rgba(94,234,212,.3);box-shadow:0 14px 36px rgba(0,0,0,.45);color:#e8f4f7;font-family:var(--font-body,'DM Sans',system-ui,sans-serif);opacity:0;pointer-events:none;transition:opacity .25s ease,transform .25s ease}" +
      ".srb.on{opacity:1;pointer-events:auto;transform:translateX(-50%) translateY(0)}" +
      ".srb-label{display:flex;align-items:center;gap:8px;min-width:0;font-size:.76rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      ".srb-dot{width:8px;height:8px;border-radius:50%;background:#5eead4;box-shadow:0 0 10px rgba(94,234,212,.9);flex:0 0 auto}" +
      ".srb-btn{flex:0 0 auto;min-height:38px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.07);color:#e8f4f7;font:inherit;font-size:.76rem;font-weight:600;cursor:pointer}" +
      ".srb-btn:active{transform:scale(.96)}" +
      ".srb-btn-back{border-color:rgba(94,234,212,.45);background:rgba(20,184,166,.2);color:#c9fff6}" +
      "@media(max-width:360px){.srb-label{font-size:.7rem}.srb-btn{padding:0 11px}}";
    document.head.appendChild(style);
  }

  function barNode() {
    var node = document.getElementById("sanvicRouteBar");
    if (node) return node;
    mountBarStyle();
    node = document.createElement("div");
    node.id = "sanvicRouteBar";
    node.className = "srb";
    node.setAttribute("role", "region");
    node.setAttribute("aria-label", "Transport routes on the map");
    node.innerHTML =
      '<span class="srb-label"><span class="srb-dot" aria-hidden="true"></span><span id="sanvicRouteBarText">Transport routes</span></span>' +
      '<button type="button" class="srb-btn" id="sanvicRouteBarClear">Clear</button>' +
      '<button type="button" class="srb-btn srb-btn-back" id="sanvicRouteBarBack">Back</button>';
    document.body.appendChild(node);
    document.getElementById("sanvicRouteBarClear").addEventListener("click", function () {
      hide();
    });
    document.getElementById("sanvicRouteBarBack").addEventListener("click", function () {
      hide();
      try {
        if (typeof window.dockNav === "function") window.dockNav("discover");
      } catch (_) {}
    });
    if (!window.__sanvicRouteBarEsc) {
      window.__sanvicRouteBarEsc = true;
      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && visible()) hide();
      });
    }
    return node;
  }

  function showBar(routes) {
    var node = barNode();
    if (!node) return;
    var text = document.getElementById("sanvicRouteBarText");
    if (text) {
      text.textContent = routes && routes.length === 1 ? routes[0].name : "Transport routes";
    }
    node.classList.add("on");
  }

  function hideBar() {
    var node = document.getElementById("sanvicRouteBar");
    if (node) node.classList.remove("on");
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
    showBar(routes);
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
      // Clearing the panels hid the dock; without it the map screen had no
      // visible way back to the rest of the app.
      var dock = document.getElementById("bottomDock");
      if (dock) dock.classList.add("visible");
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
