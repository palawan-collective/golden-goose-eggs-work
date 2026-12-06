/* "Getting around" — the visitor sheet and its Backoffice editor.
 *
 * One sheet, one data row. The timetable lives in `site_settings` under the key
 * `getting_around` as JSON (see transport-model.js). Nothing here is baked into
 * markup: terminals, services, times, fares and notes are all editable in the
 * Backoffice, so a new jeepney run or a reroute is data, not a deploy.
 *
 * The bundled timetable is explicitly sample data. It is what a visitor sees
 * until an editor saves a real one; the sheet says so in plain words.
 */
(function () {
  "use strict";

  var KEY = "getting_around";
  var MODEL = window.SanvicTransport;
  var cfg = null;
  var loaded = false;
  var loading = null;
  var tickTimer = null;
  var picker = null;
  var draft = null;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[char];
    });
  }

  function el(id) {
    return document.getElementById(id);
  }

  function modeIcon(mode, size) {
    var px = size || 18;
    var path = {
      bus: '<path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>',
      car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
      ship: '<path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76"/><path d="M19 13V7a1 1 0 0 0-1-1h-8a1 1 0 0 0-1 1v6"/><path d="M12 10v4"/><path d="M12 2v3"/>',
    };
    var shapes = path[mode] || (mode === "jeepney" ? path.bus : path.car);
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" class="lucide" width="' +
      px +
      '" height="' +
      px +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      shapes +
      "</svg>"
    );
  }

  /* ─────────────────────────────── CSS ─────────────────────────────── */

  function mountStyle() {
    if (el("sanvicGettingAroundCss")) return;
    var style = document.createElement("style");
    style.id = "sanvicGettingAroundCss";
    style.textContent =
      ".sga{position:fixed;inset:0;z-index:10050;display:flex;align-items:stretch;justify-content:center;opacity:0;visibility:hidden;pointer-events:none;transition:opacity .28s ease,visibility .28s ease}" +
      ".sga.open{opacity:1;visibility:visible;pointer-events:auto}" +
      ".sga-backdrop{position:absolute;inset:0;background:rgba(2,6,14,.7);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}" +
      ".sga-panel{position:relative;display:flex;flex-direction:column;width:100%;max-width:760px;max-height:100%;margin:0 auto;background:linear-gradient(180deg,rgba(8,15,26,.985),rgba(4,9,18,.995));color:#e8f4f7;font-family:var(--font-body,'DM Sans',system-ui,sans-serif);border-left:1px solid rgba(255,255,255,.06);border-right:1px solid rgba(255,255,255,.06);overflow:hidden}" +
      ".sga-head{display:flex;align-items:flex-start;gap:14px;padding:calc(18px + env(safe-area-inset-top,0px)) 20px 14px;border-bottom:1px solid rgba(255,255,255,.07)}" +
      ".sga-kicker{font-size:.62rem;font-weight:600;letter-spacing:.3em;color:rgba(148,233,224,.8);margin-bottom:6px}" +
      ".sga-title{margin:0;font-family:'Cormorant Garamond',Georgia,serif;font-weight:500;font-size:clamp(1.7rem,6vw,2.3rem);line-height:1;letter-spacing:-.02em;color:#f4fbfd}" +
      ".sga-intro{margin:8px 0 0;font-size:.84rem;line-height:1.5;color:rgba(214,236,244,.72);max-width:58ch}" +
      ".sga-close{margin-left:auto;flex-shrink:0;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:#e8f4f7;font-size:1.3rem;line-height:1;cursor:pointer}" +
      ".sga-close:active{transform:scale(.94)}" +
      ".sga-scroll{flex:1;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:14px 20px calc(28px + env(safe-area-inset-bottom,0px))}" +
      ".sga-banner{margin:0 0 16px;padding:11px 14px;border-radius:14px;font-size:.76rem;line-height:1.45;border:1px solid rgba(251,191,36,.28);background:rgba(251,191,36,.09);color:rgba(253,230,138,.95)}" +
      ".sga-banner b{font-weight:700}" +
      ".sga-banner-quiet{border-color:rgba(148,233,224,.22);background:rgba(20,184,166,.08);color:rgba(204,251,241,.9)}" +
      ".sga-block{margin-bottom:22px}" +
      ".sga-block h3{margin:0 0 10px;font-size:.66rem;font-weight:700;letter-spacing:.22em;text-transform:uppercase;color:rgba(214,236,244,.55)}" +
      ".sga-terminals{list-style:none;margin:0;padding:0;display:grid;gap:8px}" +
      ".sga-terminal{display:flex;align-items:flex-start;gap:12px;padding:12px 13px;border-radius:14px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.035)}" +
      ".sga-t-pin{flex-shrink:0;width:34px;height:34px;border-radius:11px;display:flex;align-items:center;justify-content:center;background:rgba(94,234,212,.12);color:#5eead4}" +
      ".sga-t-main{flex:1;min-width:0}" +
      ".sga-t-name{font-size:.9rem;font-weight:600;color:#eef8fa;line-height:1.3}" +
      ".sga-t-note{margin-top:3px;font-size:.74rem;line-height:1.4;color:rgba(214,236,244,.62)}" +
      ".sga-t-kind{display:inline-block;margin-top:6px;padding:2px 8px;border-radius:999px;font-size:.6rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;background:rgba(255,255,255,.07);color:rgba(214,236,244,.7)}" +
      ".sga-t-map{flex-shrink:0;align-self:center;padding:7px 11px;border-radius:999px;border:1px solid rgba(94,234,212,.3);background:rgba(20,184,166,.12);color:#99f6e4;font-size:.68rem;font-weight:600;cursor:pointer;white-space:nowrap}" +
      ".sga-services{display:grid;gap:12px}" +
      ".sga-service{padding:14px;border-radius:16px;border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.035)}" +
      ".sga-service.is-planned{border-style:dashed;border-color:rgba(255,255,255,.12);background:rgba(255,255,255,.02)}" +
      ".sga-svc-head{display:flex;align-items:flex-start;gap:11px}" +
      ".sga-mode{flex-shrink:0;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center}" +
      ".sga-svc-main{flex:1;min-width:0}" +
      ".sga-svc-name{margin:0;font-size:.98rem;font-weight:600;line-height:1.25;color:#f2fafc}" +
      ".sga-svc-meta{margin-top:4px;font-size:.72rem;line-height:1.45;color:rgba(214,236,244,.6)}" +
      ".sga-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}" +
      ".sga-chip{padding:2px 8px;border-radius:999px;font-size:.6rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;background:rgba(94,234,212,.14);color:#99f6e4}" +
      ".sga-chip-sample{background:rgba(251,191,36,.14);color:#fcd34d}" +
      ".sga-chip-planned{background:rgba(255,255,255,.08);color:rgba(214,236,244,.72)}" +
      ".sga-chip-road{background:rgba(56,189,248,.15);color:#7dd3fc}" +
      ".sga-next{margin:11px 0 0;display:flex;align-items:center;gap:8px;font-size:.8rem;font-weight:600;color:#99f6e4}" +
      ".sga-next-dot{width:7px;height:7px;border-radius:50%;background:#5eead4;box-shadow:0 0 10px rgba(94,234,212,.9);flex-shrink:0}" +
      ".sga-next span{font-weight:400;color:rgba(214,236,244,.65)}" +
      ".sga-dirs{margin-top:11px;display:grid;gap:8px}" +
      ".sga-dir{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}" +
      ".sga-dir-label{flex:1 1 170px;min-width:150px;font-size:.75rem;line-height:1.35;color:rgba(214,236,244,.7)}" +
      ".sga-times{display:flex;flex-wrap:wrap;gap:5px}" +
      ".sga-time{font-variant-numeric:tabular-nums;padding:3px 8px;border-radius:8px;background:rgba(255,255,255,.06);font-size:.74rem;color:rgba(232,244,247,.9)}" +
      ".is-planned .sga-time{opacity:.62;text-decoration:line-through;text-decoration-color:rgba(255,255,255,.25)}" +
      ".sga-svc-notes{margin:10px 0 0;font-size:.72rem;line-height:1.45;color:rgba(214,236,244,.52)}" +
      ".sga-svc-foot{margin-top:9px;display:flex;flex-wrap:wrap;gap:10px;font-size:.7rem;color:rgba(214,236,244,.55)}" +
      ".sga-empty{padding:16px;border-radius:14px;border:1px dashed rgba(255,255,255,.14);font-size:.8rem;line-height:1.5;color:rgba(214,236,244,.6)}" +
      ".sga-foot{margin:4px 0 0;font-size:.68rem;line-height:1.5;color:rgba(214,236,244,.42)}" +
      "body.sga-open{overflow:hidden!important}" +
      "@media(min-width:820px){.sga{align-items:center;padding:24px}.sga-panel{max-height:calc(100% - 48px);border-radius:20px;border:1px solid rgba(255,255,255,.1);box-shadow:0 30px 80px rgba(0,0,0,.55)}.sga-head{padding-top:20px}}" +
      "@media(prefers-reduced-motion:reduce){.sga{transition:none}}" +
      /* Backoffice editor */
      ".gt-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}" +
      ".gt-row{border:1px solid rgba(255,255,255,.09);border-radius:14px;padding:12px;margin-bottom:12px;background:rgba(255,255,255,.02)}" +
      ".gt-row-head{display:flex;align-items:center;gap:10px;margin-bottom:10px}" +
      ".gt-row-head strong{flex:1;font-size:.86rem;color:#e8f4f7}" +
      ".gt-hint{font-size:.7rem;color:rgba(214,236,244,.55)}" +
      ".gt-days{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}" +
      ".gt-day{display:inline-flex;align-items:center;gap:5px;padding:4px 8px;border-radius:999px;border:1px solid rgba(255,255,255,.14);font-size:.7rem;cursor:pointer}" +
      ".gt-dep{display:grid;grid-template-columns:1fr 1fr 84px 34px;gap:6px;margin-bottom:6px;align-items:center}" +
      ".gt-dep input{min-width:0}" +
      ".gt-icon-btn{width:32px;height:32px;border-radius:9px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.04);color:#fca5a5;font-size:1rem;line-height:1;cursor:pointer}" +
      ".gt-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}" +
      /* Route lines + the Today card's departing-soon list */
      ".sga-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:-2px 0 12px}" +
      ".sga-route{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}" +
      ".sga-route-note{font-size:.7rem;line-height:1.4;color:rgba(214,236,244,.5)}" +
      ".sga-soon{list-style:none;margin:11px 0 0;padding:0;display:grid;gap:8px}" +
      ".sga-soon-row{display:flex;align-items:center;gap:10px}" +
      ".sga-soon-time{min-width:46px;font-variant-numeric:tabular-nums;font-size:.88rem;font-weight:700;color:#f4fbfd}" +
      ".sga-soon-main{flex:1;min-width:0;font-size:.76rem;line-height:1.35;color:rgba(214,236,244,.72)}" +
      ".sga-soon-pill{flex-shrink:0;padding:3px 9px;border-radius:999px;font-size:.63rem;font-weight:700;letter-spacing:.04em;background:rgba(94,234,212,.14);color:#99f6e4;white-space:nowrap}" +
      ".sga-soon-pill.is-now{background:rgba(251,191,36,.18);color:#fcd34d}" +
      ".gt-picker{position:fixed;inset:0;z-index:100200;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(2,6,14,.78)}" +
      ".gt-picker-panel{width:min(680px,100%);max-height:100%;display:flex;flex-direction:column;border-radius:16px;overflow:hidden;background:#0b1522;border:1px solid rgba(255,255,255,.14);color:#e8f4f7;font-family:var(--font-body,'DM Sans',system-ui,sans-serif)}" +
      ".gt-picker-head{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid rgba(255,255,255,.1)}" +
      ".gt-picker-head strong{flex:1;font-size:.86rem}" +
      ".gt-picker-map{height:min(58vh,420px);width:100%;background:#0e1a26}" +
      ".gt-picker-coords{display:flex;gap:8px;padding:10px 14px}" +
      ".gt-picker-coords input{flex:1;min-width:0}" +
      ".gt-picker-foot{display:flex;gap:8px;padding:0 14px 14px}";
    document.head.appendChild(style);
  }

  // The Explore ribbon carries a "Transportation" doorway chip from first
  // paint, so its style must exist before the sheet is ever opened.
  function mountChipStyle() {
    if (el("sanvicGettingAroundChipCss")) return;
    var style = document.createElement("style");
    style.id = "sanvicGettingAroundChipCss";
    style.textContent =
      ".es-chip-door{display:inline-flex;align-items:center;gap:6px;border-color:rgba(94,234,212,.34);background:rgba(255,255,255,.045);color:#d8f7f2;font-weight:600}" +
      ".es-chip-door svg{width:14px;height:14px;flex-shrink:0;color:#5eead4}";
    document.head.appendChild(style);
  }
  mountChipStyle();

  /* ────────────────────────────── SHEET ────────────────────────────── */

  function mountSheet() {
    if (el("sanvicGettingAround")) return;
    var section = document.createElement("section");
    section.id = "sanvicGettingAround";
    section.className = "sga";
    section.setAttribute("role", "dialog");
    section.setAttribute("aria-modal", "true");
    section.setAttribute("aria-labelledby", "sgaTitle");
    section.setAttribute("aria-hidden", "true");
    section.innerHTML =
      '<div class="sga-backdrop" data-sga-close></div>' +
      '<div class="sga-panel">' +
      '<header class="sga-head"><div><div class="sga-kicker">SAN VICENTE</div>' +
      '<h2 class="sga-title" id="sgaTitle">Getting around</h2>' +
      '<p class="sga-intro" id="sgaIntro"></p></div>' +
      '<button type="button" class="sga-close" data-sga-close aria-label="Close getting around">×</button></header>' +
      '<div class="sga-scroll" id="sgaScroll">' +
      '<div class="sga-banner" id="sgaBanner" hidden></div>' +
      '<section class="sga-block"><h3>Terminals &amp; stops</h3><ul class="sga-terminals" id="sgaTerminals"></ul></section>' +
      '<section class="sga-block"><h3>Services</h3><div class="sga-tools" id="sgaTools"></div>' +
      '<div class="sga-services" id="sgaServices"></div></section>' +
      '<p class="sga-foot" id="sgaFoot"></p>' +
      "</div></div>";
    document.body.appendChild(section);
    section.addEventListener("click", function (event) {
      if (event.target.closest("[data-sga-close]")) {
        close();
        return;
      }
      var gotoPin = event.target.closest("[data-sga-goto]");
      if (gotoPin) {
        showTerminalOnMap(gotoPin.getAttribute("data-sga-goto"));
        return;
      }
      var routeBtn = event.target.closest("[data-sga-route]");
      if (routeBtn) {
        openRoute(routeBtn.getAttribute("data-sga-route"));
        return;
      }
      if (event.target.closest("[data-sga-routes]")) openAllRoutes();
    });
  }

  function terminalHtml(terminal) {
    var button =
      terminal.lat != null && terminal.lng != null
        ? '<button type="button" class="sga-t-map" data-sga-goto="' +
          esc(terminal.id) +
          '">Show on map</button>'
        : "";
    return (
      '<li class="sga-terminal"><span class="sga-t-pin">' +
      modeIcon("bus", 17) +
      '</span><div class="sga-t-main"><div class="sga-t-name">' +
      esc(terminal.name) +
      "</div>" +
      (terminal.note ? '<div class="sga-t-note">' + esc(terminal.note) + "</div>" : "") +
      '<span class="sga-t-kind">' +
      (terminal.kind === "stop" ? "Stop" : "Terminal") +
      "</span></div>" +
      button +
      "</li>"
    );
  }

  // A service offers its line only when two of its stops carry a pin. Otherwise
  // it says what is missing — an empty map is worse than a sentence.
  function routeAction(service, route) {
    if (!route) return "";
    if (route.drawable) {
      return (
        '<div class="sga-route"><button type="button" class="sga-t-map" data-sga-route="' +
        esc(service.id) +
        '">Route on map</button></div>'
      );
    }
    var missing = route.stops.filter(function (stop) {
      return !stop.pinned;
    });
    if (!missing.length) return "";
    return (
      '<div class="sga-route"><span class="sga-route-note">' +
      "Add a map pin for " +
      esc(
        missing
          .map(function (stop) {
            return stop.name;
          })
          .join(", "),
      ) +
      " in the Backoffice to draw this route.</span></div>"
    );
  }

  function serviceHtml(service) {
    var mode = MODEL.modeInfo(service.mode);
    var groups = MODEL.directions(service);
    var planned = service.status === "planned";
    var upcoming = planned ? [] : MODEL.nextDepartures(cfg, service.id, { count: 1 });
    var next = upcoming[0];
    var shape = MODEL.routePoints(cfg, service.id);
    var route = routeAction(service, shape);
    return (
      '<article class="sga-service' +
      (planned ? " is-planned" : "") +
      '">' +
      '<div class="sga-svc-head"><span class="sga-mode" style="color:' +
      mode.color +
      ";background:" +
      mode.color +
      '1f">' +
      modeIcon(service.mode, 19) +
      "</span>" +
      '<div class="sga-svc-main"><h4 class="sga-svc-name">' +
      esc(service.name) +
      "</h4>" +
      '<div class="sga-svc-meta">' +
      esc(mode.label) +
      " · " +
      esc(MODEL.daysLabel(service.runs_on)) +
      (service.duration_text ? " · " + esc(service.duration_text) : "") +
      "</div>" +
      '<div class="sga-chips">' +
      (planned
        ? '<span class="sga-chip sga-chip-planned">Times being confirmed</span>'
        : '<span class="sga-chip">Running</span>') +
      (cfg.mock || planned ? '<span class="sga-chip sga-chip-sample">Sample times</span>' : "") +
      (shape && shape.onRoad
        ? '<span class="sga-chip sga-chip-road">Road route</span>'
        : shape && shape.drawable
          ? '<span class="sga-chip sga-chip-planned">Straight guide</span>'
          : "") +
      "</div></div></div>" +
      route +
      (next
        ? '<p class="sga-next"><span class="sga-next-dot"></span>' +
          esc(next.from) +
          " → " +
          esc(next.to) +
          " at " +
          esc(next.time) +
          " <span>(" +
          esc(next.when) +
          ")</span></p>"
        : "") +
      '<div class="sga-dirs">' +
      (groups.length
        ? groups
            .map(function (group) {
              return (
                '<div class="sga-dir"><span class="sga-dir-label">' +
                esc(group.from) +
                " → " +
                esc(group.to) +
                '</span><span class="sga-times">' +
                group.times
                  .map(function (time) {
                    return '<span class="sga-time">' + esc(time) + "</span>";
                  })
                  .join("") +
                "</span></div>"
              );
            })
            .join("")
        : '<div class="sga-empty">No departure times yet. Add them in the Backoffice under Getting around.</div>') +
      "</div>" +
      (service.fare_text
        ? '<div class="sga-svc-foot"><span>Fare: ' + esc(service.fare_text) + "</span>"
        : '<div class="sga-svc-foot">') +
      (service.operator ? "<span>" + esc(service.operator) + "</span>" : "") +
      (service.contact ? "<span>" + esc(service.contact) + "</span>" : "") +
      "</div>" +
      (service.notes ? '<p class="sga-svc-notes">' + esc(service.notes) + "</p>" : "") +
      "</article>"
    );
  }

  function render() {
    var section = el("sanvicGettingAround");
    if (!section) return;
    var intro = el("sgaIntro");
    var banner = el("sgaBanner");
    var terminals = el("sgaTerminals");
    var services = el("sgaServices");
    var foot = el("sgaFoot");
    if (!intro || !banner || !terminals || !services || !foot) return;

    if (!cfg) {
      intro.textContent = "Loading the timetable…";
      banner.hidden = true;
      terminals.innerHTML = "";
      services.innerHTML = "";
      foot.textContent = "";
      return;
    }

    intro.textContent = cfg.intro;
    if (cfg.mock) {
      banner.hidden = false;
      banner.className = "sga-banner";
      banner.innerHTML =
        "<b>Sample timetable.</b> Every time here is a placeholder until the operator confirms it. " +
        "Replace or reroute it in the Backoffice → Getting around.";
    } else if (cfg.verified_on) {
      banner.hidden = false;
      banner.className = "sga-banner sga-banner-quiet";
      banner.textContent =
        "Times last checked " + cfg.verified_on + ". Confirm with the operator before travelling.";
    } else {
      banner.hidden = true;
    }

    terminals.innerHTML = cfg.terminals.length
      ? cfg.terminals.map(terminalHtml).join("")
      : '<li class="sga-empty">No terminals listed yet. Add them in the Backoffice.</li>';
    renderTools();
    services.innerHTML = cfg.services.length
      ? cfg.services.map(serviceHtml).join("")
      : '<div class="sga-empty">No services listed yet. Add a jeepney, bus or shuttle in the Backoffice.</div>';
    foot.textContent =
      "Schedules change with the season and the operator. Confirm locally before you travel." +
      (cfg.verified_on && !cfg.mock ? " Times verified " + cfg.verified_on + "." : "") +
      " Road lines from OpenStreetMap contributors.";
  }

  // "Show the routes on the map" toggles every drawable line at once.
  function renderTools() {
    var tools = el("sgaTools");
    if (!tools) return;
    var drawable = MODEL.routes(cfg);
    if (!drawable.length) {
      tools.innerHTML = "";
      return;
    }
    var showing = window.sanvicTransportMap && window.sanvicTransportMap.visible();
    tools.innerHTML =
      '<button type="button" class="sga-t-map" data-sga-routes="1">' +
      (showing ? "Hide the route lines" : "Show the routes on the map") +
      "</button>";
  }

  function startTicker() {
    stopTicker();
    tickTimer = window.setInterval(render, 30000);
  }

  function stopTicker() {
    if (tickTimer) window.clearInterval(tickTimer);
    tickTimer = null;
  }

  async function ensureLoaded(force) {
    if (loaded && !force) return cfg;
    if (loading && !force) return loading;
    loading = (async function () {
      var next = MODEL.clone(MODEL.DEFAULT_CONFIG);
      try {
        if (typeof sb !== "undefined" && sb && sb.from) {
          var result = await sb.from("site_settings").select("value").eq("key", KEY).maybeSingle();
          if (!result.error && result.data && result.data.value) {
            var parsed =
              typeof result.data.value === "string"
                ? JSON.parse(result.data.value)
                : result.data.value;
            if (parsed && typeof parsed === "object") next = MODEL.normalizeConfig(parsed);
          }
        }
      } catch (_) {
        // The bundled sample timetable still renders if settings cannot be read.
      }
      cfg = next;
      loaded = true;
      draft = MODEL.clone(cfg);
      return cfg;
    })();
    return loading;
  }

  function open() {
    mountStyle();
    mountSheet();
    var section = el("sanvicGettingAround");
    if (!section) return;
    ensureLoaded().then(function () {
      render();
      refreshTodayCard();
    });
    render();
    section.classList.add("open");
    section.setAttribute("aria-hidden", "false");
    document.body.classList.add("sga-open");
    var closeBtn = section.querySelector(".sga-close");
    if (closeBtn && closeBtn.focus) closeBtn.focus({ preventScroll: true });
    startTicker();
  }

  function close() {
    var section = el("sanvicGettingAround");
    if (!section) return;
    section.classList.remove("open");
    section.setAttribute("aria-hidden", "true");
    document.body.classList.remove("sga-open");
    stopTicker();
  }

  // A button that closes the sheet and then finds no map has to say so. Silence
  // is what made "Show on map" look broken.
  function mapNotReady() {
    var foot = el("sgaFoot");
    if (foot) {
      foot.textContent =
        "The map is still loading. Open Explore, let the map appear, then tap again.";
    }
  }

  function openRoute(serviceId) {
    var routes = window.sanvicTransportMap;
    if (!routes) {
      mapNotReady();
      return;
    }
    if (routes.show(serviceId) <= 0) mapNotReady();
  }

  function openAllRoutes() {
    var routes = window.sanvicTransportMap;
    if (!routes) {
      mapNotReady();
      return;
    }
    if (routes.visible()) {
      routes.hide();
      renderTools();
      return;
    }
    if (routes.showAll() <= 0) mapNotReady();
  }

  function showTerminalOnMap(id) {
    if (!cfg) return;
    var terminal = cfg.terminals.find(function (item) {
      return item.id === id;
    });
    if (!terminal || terminal.lat == null || terminal.lng == null) return;
    var lat = Number(terminal.lat);
    var lng = Number(terminal.lng);
    var map = typeof window.sanvicMap === "function" ? window.sanvicMap() : window.map;
    if (!map || typeof map.flyTo !== "function") {
      mapNotReady();
      return;
    }
    close();
    if (typeof window.closeAllPanels === "function") window.closeAllPanels();
    if (typeof window.setActiveDock === "function") window.setActiveDock("map");
    window.setTimeout(function () {
      try {
        if (typeof map.invalidateSize === "function") map.invalidateSize();
        map.flyTo([lat, lng], 14, { duration: 0.9 });
        if (window.L && typeof window.L.circleMarker === "function") {
          var pin = window.L.circleMarker([lat, lng], {
            radius: 9,
            color: "#5eead4",
            weight: 3,
            fillColor: "#0f766e",
            fillOpacity: 0.9,
          }).addTo(map);
          window.setTimeout(function () {
            try {
              map.removeLayer(pin);
            } catch (_) {}
          }, 12000);
        }
      } catch (_) {}
    }, 420);
  }

  /* ───────────────────────────── TODAY CARD ───────────────────────────── */

  function refreshTodayCard() {
    if (document.body.dataset.activeTab !== "map") return;
    if (typeof renderTodayContent !== "function") return;
    try {
      renderTodayContent();
    } catch (_) {}
  }

  // "Leaving now" beats "in 3 min" beats "in 2 h": the pill is the one line a
  // visitor reads while walking to the terminal.
  function soonPill(row) {
    if (row.waitMinutes <= 1) return "Leaving now";
    if (row.waitMinutes <= 10) return "Leaves in " + row.waitMinutes + " min";
    return row.when;
  }

  function soonRow(row) {
    var soon = row.waitMinutes <= 10;
    return (
      '<li class="sga-soon-row"><span class="sga-soon-time">' +
      esc(row.time) +
      '</span><span class="sga-soon-main">' +
      esc(row.from) +
      " → " +
      esc(row.to) +
      '</span><span class="sga-soon-pill' +
      (soon ? " is-now" : "") +
      '">' +
      esc(soonPill(row)) +
      "</span></li>"
    );
  }

  function todayCardHtml() {
    var open =
      '<button type="button" class="today-newpick" onclick="sanvicGettingAround.open()">Open getting around</button>';
    if (!cfg) {
      return (
        '<article class="today-card">' +
        '<div class="today-kicker">Getting around</div><div class="today-title">Jeepney, bus and shuttle</div>' +
        '<p class="today-lede">Terminals, timetables and fares for San Vicente, Port Barton and Binga.</p>' +
        open +
        "</article>"
      );
    }
    var rows = MODEL.upcoming(cfg, { limit: 2 });
    if (!rows.length) {
      var stats = MODEL.summary(cfg, {});
      var line = stats.plannedCount
        ? stats.plannedCount +
          " service" +
          (stats.plannedCount === 1 ? "" : "s") +
          " being confirmed"
        : "Terminals and timetables for San Vicente, Port Barton and Binga.";
      return (
        '<article class="today-card">' +
        '<div class="today-kicker">Getting around</div><div class="today-title">Jeepney, bus and shuttle</div>' +
        '<p class="today-lede">' +
        esc(line) +
        "</p>" +
        open +
        "</article>"
      );
    }
    return (
      '<article class="today-card">' +
      '<div class="today-kicker">Getting around</div><div class="today-title">Departing soon</div>' +
      '<ul class="sga-soon">' +
      rows.map(soonRow).join("") +
      "</ul>" +
      open +
      "</article>"
    );
  }

  /* ────────────────────────────── ADMIN ────────────────────────────── */

  function statusLine(message, tone) {
    var node = el("gtStatus");
    if (!node) return;
    node.textContent = message;
    node.style.color = tone === "error" ? "#f87171" : tone === "ok" ? "#5eead4" : "";
  }

  function terminalRow(terminal, index) {
    return (
      '<div class="gt-row"><div class="gt-row-head"><strong>' +
      esc(terminal.name || "New stop") +
      '</strong><button type="button" class="admin-cancel-btn" onclick="gtRemoveTerminal(' +
      index +
      ')">Remove</button></div>' +
      '<div class="admin-field"><label>Name</label><input type="text" maxlength="90" value="' +
      esc(terminal.name) +
      '" oninput="gtEditTerminal(' +
      index +
      ",'name',this.value)\"></div>" +
      '<div class="admin-field"><label>Note shown under the name</label><input type="text" maxlength="160" value="' +
      esc(terminal.note) +
      '" oninput="gtEditTerminal(' +
      index +
      ",'note',this.value)\"></div>" +
      '<div class="gt-grid"><div class="admin-field"><label>Latitude</label><input type="number" step="0.000001" min="-90" max="90" value="' +
      (terminal.lat == null ? "" : terminal.lat) +
      '" oninput="gtEditTerminal(' +
      index +
      ",'lat',this.value)\"></div>" +
      '<div class="admin-field"><label>Longitude</label><input type="number" step="0.000001" min="-180" max="180" value="' +
      (terminal.lng == null ? "" : terminal.lng) +
      '" oninput="gtEditTerminal(' +
      index +
      ",'lng',this.value)\"></div>" +
      '<div class="admin-field"><label>Kind</label><select onchange="gtEditTerminal(' +
      index +
      ',\'kind\',this.value)"><option value="terminal"' +
      (terminal.kind === "terminal" ? " selected" : "") +
      '>Terminal</option><option value="stop"' +
      (terminal.kind === "stop" ? " selected" : "") +
      ">Stop</option></select></div></div>" +
      '<div class="gt-actions"><button type="button" class="admin-cancel-btn" onclick="gtPickTerminal(' +
      index +
      ')">' +
      (terminal.lat == null ? "Pick on map" : "Move pin") +
      '</button><span class="gt-hint">' +
      (terminal.lat == null
        ? "No pin yet — the sheet still lists the stop."
        : "Pinned at " + Number(terminal.lat).toFixed(5) + ", " + Number(terminal.lng).toFixed(5)) +
      "</span></div></div>"
    );
  }

  function departureRow(serviceIndex, departure, index) {
    return (
      '<div class="gt-dep"><input type="text" maxlength="90" list="gtStopNames" placeholder="From" value="' +
      esc(departure.from) +
      '" oninput="gtEditDeparture(' +
      serviceIndex +
      "," +
      index +
      ',\'from\',this.value)"><input type="text" maxlength="90" list="gtStopNames" placeholder="To" value="' +
      esc(departure.to) +
      '" oninput="gtEditDeparture(' +
      serviceIndex +
      "," +
      index +
      ',\'to\',this.value)"><input type="time" value="' +
      esc(departure.time) +
      '" oninput="gtEditDeparture(' +
      serviceIndex +
      "," +
      index +
      ',\'time\',this.value)"><button type="button" class="gt-icon-btn" aria-label="Remove departure" onclick="gtRemoveDeparture(' +
      serviceIndex +
      "," +
      index +
      ')\">×</button></div>'
    );
  }

  // The stops the map joins, in tick order. Ids, not names, so renaming a
  // terminal in the editor cannot silently break the line.
  function stopsField(serviceIndex, service) {
    var terminals = draft && Array.isArray(draft.terminals) ? draft.terminals : [];
    if (!terminals.length) return "";
    var picked = Array.isArray(service.stops) ? service.stops : [];
    var boxes = terminals
      .map(function (terminal) {
        var on = picked.indexOf(terminal.id) !== -1;
        var unpinned = terminal.lat == null || terminal.lng == null;
        return (
          '<label class="gt-day"><input type="checkbox"' +
          (on ? " checked" : "") +
          ' onchange="gtToggleStop(' +
          serviceIndex +
          ",'" +
          esc(terminal.id) +
          "',this.checked)\">" +
          esc(terminal.name || "Untitled stop") +
          (unpinned ? ' <span style="opacity:.55">· no pin</span>' : "") +
          "</label>"
        );
      })
      .join("");
    var pinned = picked.filter(function (id) {
      var terminal = terminals.find(function (item) {
        return item.id === id;
      });
      return terminal && terminal.lat != null && terminal.lng != null;
    }).length;
    return (
      '<div class="admin-field"><label>Stops on the map route</label><div class="gt-days">' +
      boxes +
      '</div><p class="gt-hint">Tick them in travel order. ' +
      (pinned >= 2
        ? "Two stops are pinned, so this route draws a line."
        : "A route draws a line once two ticked stops have pins.") +
      "</p></div>"
    );
  }

  // The road shape is data the editor can keep or throw away; there is no
  // vector editor in a phone browser, so the honest controls are "keep" and
  // "remove", plus JSON import for a replacement.
  function pathField(serviceIndex, service) {
    var path = Array.isArray(service.path) ? service.path : [];
    if (!path.length) {
      return '<p class="gt-hint">No saved road line — the map draws a straight guide between the ticked stops.</p>';
    }
    return (
      '<div class="admin-field"><label>Road line</label>' +
      '<p class="gt-hint">Saved road shape, ' +
      path.length +
      " points. It is drawn only while its ends match the first and last ticked stop; " +
      "move a pin and the map falls back to a straight guide until you import a new one." +
      '</p><button type="button" class="admin-cancel-btn" onclick="gtClearPath(' +
      serviceIndex +
      ')">Remove road line</button></div>'
    );
  }

  function serviceRow(service, index) {
    var modes = Object.keys(MODEL.MODES)
      .map(function (mode) {
        return (
          '<option value="' +
          mode +
          '"' +
          (service.mode === mode ? " selected" : "") +
          ">" +
          esc(MODEL.MODES[mode].label) +
          "</option>"
        );
      })
      .join("");
    var days = MODEL.DAY_NAMES.map(function (name, day) {
      return (
        '<label class="gt-day"><input type="checkbox"' +
        (service.runs_on.indexOf(day) !== -1 ? " checked" : "") +
        ' onchange="gtToggleDay(' +
        index +
        "," +
        day +
        ',this.checked)">' +
        name +
        "</label>"
      );
    }).join("");
    return (
      '<div class="gt-row"><div class="gt-row-head"><strong>' +
      esc(service.name || "New service") +
      '</strong><button type="button" class="admin-cancel-btn" onclick="gtRemoveService(' +
      index +
      ')">Remove</button></div>' +
      '<div class="admin-field"><label>Name</label><input type="text" maxlength="90" value="' +
      esc(service.name) +
      '" oninput="gtEditService(' +
      index +
      ",'name',this.value)\"></div>" +
      '<div class="gt-grid"><div class="admin-field"><label>Mode</label><select onchange="gtEditService(' +
      index +
      ",'mode',this.value)\">" +
      modes +
      '</select></div><div class="admin-field"><label>Status</label><select onchange="gtEditService(' +
      index +
      ',\'status\',this.value)"><option value="live"' +
      (service.status === "live" ? " selected" : "") +
      '>Running</option><option value="planned"' +
      (service.status === "planned" ? " selected" : "") +
      ">Being confirmed</option></select></div></div>" +
      '<div class="gt-grid"><div class="admin-field"><label>Fare text</label><input type="text" maxlength="60" placeholder="₱60" value="' +
      esc(service.fare_text) +
      '" oninput="gtEditService(' +
      index +
      ',\'fare_text\',this.value)"></div><div class="admin-field"><label>Trip time</label><input type="text" maxlength="60" placeholder="About 1 hour" value="' +
      esc(service.duration_text) +
      '" oninput="gtEditService(' +
      index +
      ',\'duration_text\',this.value)"></div><div class="admin-field"><label>Operator</label><input type="text" maxlength="90" value="' +
      esc(service.operator) +
      '" oninput="gtEditService(' +
      index +
      ",'operator',this.value)\"></div></div>" +
      '<div class="admin-field"><label>Runs on</label><div class="gt-days">' +
      days +
      "</div></div>" +
      stopsField(index, service) +
      pathField(index, service) +
      '<div class="admin-field"><label>Departures (from · to · time)</label>' +
      service.departures
        .map(function (departure, depIndex) {
          return departureRow(index, departure, depIndex);
        })
        .join("") +
      '<button type="button" class="admin-cancel-btn" onclick="gtAddDeparture(' +
      index +
      ')">Add departure</button></div>' +
      '<div class="admin-field"><label>Notes shown on the card</label><textarea rows="2" maxlength="300" oninput="gtEditService(' +
      index +
      ",'notes',this.value)\">" +
      esc(service.notes) +
      "</textarea></div>" +
      '<div class="admin-field"><label>Contact / booking</label><input type="text" maxlength="120" value="' +
      esc(service.contact) +
      '" oninput="gtEditService(' +
      index +
      ",'contact',this.value)\"></div></div>"
    );
  }

  function renderAdmin() {
    var body = el("adminBody");
    if (!body) return;
    closePicker();
    if (!draft) draft = MODEL.clone(cfg || MODEL.DEFAULT_CONFIG);
    var stopNames = draft.terminals
      .map(function (terminal) {
        return '<option value="' + esc(terminal.name) + '"></option>';
      })
      .join("");
    body.innerHTML =
      '<div class="admin-empty" style="margin-bottom:12px;">This is the sheet visitors open from Today. Save here and every visitor sees it — no deploy.</div>' +
      '<section class="admin-card"><div class="admin-card-head"><div><h3>Getting around</h3>' +
      '<p style="margin:5px 0 0;opacity:.65;font-size:.84em;">Terminals, services and departure times. Sample data ships in the code until you save a version here.</p></div></div>' +
      '<div class="admin-field"><label>Intro line at the top of the sheet</label><textarea id="gtIntro" rows="2" maxlength="400" oninput="gtEdit(\'intro\',this.value)">' +
      esc(draft.intro) +
      "</textarea></div>" +
      '<div class="gt-grid"><div class="admin-field"><label>Times last checked</label><input id="gtVerified" type="date" value="' +
      esc(draft.verified_on) +
      '" oninput="gtEdit(\'verified_on\',this.value)"></div>' +
      '<div class="admin-field"><label>Sample data</label><label class="gt-day" style="margin-top:6px;"><input type="checkbox"' +
      (draft.mock ? " checked" : "") +
      " onchange=\"gtEdit('mock',this.checked)\"> Show the “sample timetable” notice</label></div></div>" +
      "</section>" +
      '<section class="admin-card"><div class="admin-card-head"><div><h3>Terminals &amp; stops</h3>' +
      '<p style="margin:5px 0 0;opacity:.65;font-size:.84em;">Pins are optional. “Pick on map” opens a map you can click.</p></div>' +
      '<button type="button" class="admin-save-btn" onclick="gtAddTerminal()">Add terminal</button></div>' +
      (draft.terminals.length
        ? draft.terminals.map(terminalRow).join("")
        : '<div class="admin-empty">No terminals yet.</div>') +
      "</section>" +
      '<section class="admin-card"><div class="admin-card-head"><div><h3>Services</h3>' +
      '<p style="margin:5px 0 0;opacity:.65;font-size:.84em;">A jeepney run, a bus or a shuttle. Rerouting means editing the times and ticking the stops the map should join.</p></div>' +
      '<button type="button" class="admin-save-btn" onclick="gtAddService()">Add service</button></div>' +
      (draft.services.length
        ? draft.services.map(serviceRow).join("")
        : '<div class="admin-empty">No services yet.</div>') +
      "</section>" +
      '<div class="gt-actions"><button type="button" class="admin-save-btn" onclick="gtSave()">Save getting around</button>' +
      '<button type="button" class="admin-cancel-btn" onclick="gtPreview()">Preview sheet</button>' +
      '<button type="button" class="admin-cancel-btn" onclick="gtDownload()">Download JSON</button>' +
      '<label class="admin-cancel-btn" style="display:inline-flex;align-items:center;cursor:pointer;">Import JSON<input type="file" accept="application/json,.json" onchange="gtImport(this)" hidden></label>' +
      '<button type="button" class="admin-cancel-btn" onclick="gtRestoreSample()">Restore sample data</button></div>' +
      '<div class="admin-empty" id="gtStatus" role="status" style="margin-top:10px;">Changes publish when you press Save. Preview does not save.</div>' +
      '<datalist id="gtStopNames">' +
      stopNames +
      "</datalist>";
  }

  async function bootAdmin() {
    var body = el("adminBody");
    if (body) {
      body.innerHTML = '<div class="admin-empty">Loading the saved timetable…</div>';
    }
    await ensureLoaded();
    draft = MODEL.clone(cfg || MODEL.DEFAULT_CONFIG);
    renderAdmin();
  }

  /* ─────────────────────────── ADMIN HANDLERS ─────────────────────────── */

  function edit(key, value) {
    if (!draft) return;
    draft[key] = value;
  }

  function editTerminal(index, key, value) {
    var terminal = draft && draft.terminals[index];
    if (!terminal) return;
    if (key === "lat" || key === "lng") {
      terminal[key] = value === "" ? null : Number(value);
    } else {
      terminal[key] = value;
    }
  }

  function editService(index, key, value) {
    var service = draft && draft.services[index];
    if (!service) return;
    service[key] = value;
  }

  function editDeparture(serviceIndex, index, key, value) {
    var service = draft && draft.services[serviceIndex];
    var departure = service && service.departures[index];
    if (!departure) return;
    departure[key] = value;
  }

  function toggleDay(serviceIndex, day, on) {
    var service = draft && draft.services[serviceIndex];
    if (!service) return;
    var days = service.runs_on.filter(function (value) {
      return value !== day;
    });
    if (on) days.push(day);
    service.runs_on = days.sort(function (a, b) {
      return a - b;
    });
  }

  function clearPath(serviceIndex) {
    var service = draft && draft.services[serviceIndex];
    if (!service) return;
    service.path = [];
    renderAdmin();
    statusLine(
      "Road line removed. Press Save to publish — the map will draw a straight guide.",
      "ok",
    );
  }

  function toggleStop(serviceIndex, terminalId, on) {
    var service = draft && draft.services[serviceIndex];
    if (!service) return;
    var list = Array.isArray(service.stops) ? service.stops : [];
    var next = list.filter(function (id) {
      return id !== terminalId;
    });
    if (on) next.push(terminalId);
    service.stops = next;
  }

  function addTerminal() {
    if (!draft) return;
    draft.terminals.push({
      id: "stop-" + Date.now().toString(36),
      name: "New stop",
      note: "",
      lat: null,
      lng: null,
      kind: "stop",
    });
    renderAdmin();
  }

  function removeTerminal(index) {
    if (!draft) return;
    draft.terminals.splice(index, 1);
    renderAdmin();
  }

  function addService() {
    if (!draft) return;
    draft.services.push({
      id: "service-" + Date.now().toString(36),
      name: "New service",
      mode: "van",
      operator: "",
      fare_text: "",
      duration_text: "",
      runs_on: [0, 1, 2, 3, 4, 5, 6],
      stops: [],
      status: "planned",
      departures: [],
      contact: "",
      notes: "",
    });
    renderAdmin();
  }

  function removeService(index) {
    if (!draft) return;
    draft.services.splice(index, 1);
    renderAdmin();
  }

  function addDeparture(serviceIndex) {
    var service = draft && draft.services[serviceIndex];
    if (!service) return;
    var last = service.departures[service.departures.length - 1];
    service.departures.push({
      id: "departure-" + Date.now().toString(36),
      from: last ? last.from : draft.terminals[0] ? draft.terminals[0].name : "",
      to: last ? last.to : "",
      time: "08:00",
    });
    renderAdmin();
  }

  function removeDeparture(serviceIndex, index) {
    var service = draft && draft.services[serviceIndex];
    if (!service) return;
    service.departures.splice(index, 1);
    renderAdmin();
  }

  async function save() {
    if (!draft) return;
    var payload = MODEL.normalizeConfig(draft);
    var before = draft.services.reduce(function (total, service) {
      return total + service.departures.length;
    }, 0);
    var after = payload.services.reduce(function (total, service) {
      return total + service.departures.length;
    }, 0);
    statusLine("Saving…");
    try {
      if (typeof sb === "undefined" || !sb || !sb.from)
        throw new Error("Supabase is not available.");
      var result = await sb
        .from("site_settings")
        .upsert({ key: KEY, value: JSON.stringify(payload) });
      if (result.error) throw result.error;
      cfg = payload;
      draft = MODEL.clone(payload);
      renderAdmin();
      statusLine(
        "Saved. Visitors now see this timetable." +
          (after < before
            ? " " + (before - after) + " departure(s) were incomplete and were not saved."
            : ""),
        "ok",
      );
      if (typeof window.adminRecordActivity === "function") {
        window.adminRecordActivity("site", "Updated getting around", KEY);
      }
      refreshTodayCard();
    } catch (error) {
      statusLine("Save failed: " + (error.message || error), "error");
    }
  }

  function preview() {
    if (!draft) return;
    cfg = MODEL.normalizeConfig(draft);
    mountStyle();
    mountSheet();
    render();
    var section = el("sanvicGettingAround");
    if (section) {
      section.classList.add("open");
      section.setAttribute("aria-hidden", "false");
      document.body.classList.add("sga-open");
    }
    startTicker();
  }

  function download() {
    if (!draft) return;
    var payload = MODEL.normalizeConfig(draft);
    var blob = new Blob([JSON.stringify({ schemaVersion: 1, getting_around: payload }, null, 2)], {
      type: "application/json",
    });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "sanvic-getting-around.json";
    link.click();
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
    statusLine("Downloaded a backup of this timetable.");
  }

  function importJson(input) {
    var file = input && input.files && input.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || "{}"));
        var config = parsed.getting_around || parsed;
        if (!config || typeof config !== "object" || Array.isArray(config)) {
          throw new Error("The file does not contain getting-around settings.");
        }
        draft = MODEL.normalizeConfig(config);
        renderAdmin();
        statusLine("Imported into this form. Review it, then press Save getting around.", "ok");
      } catch (error) {
        statusLine("Import failed: " + (error.message || error), "error");
      }
      input.value = "";
    };
    reader.onerror = function () {
      statusLine("Could not read that file.", "error");
    };
    reader.readAsText(file);
  }

  function restoreSample() {
    if (
      !window.confirm(
        "Replace the form with the bundled sample timetable? Save afterwards to publish it.",
      )
    ) {
      return;
    }
    draft = MODEL.clone(MODEL.DEFAULT_CONFIG);
    renderAdmin();
    statusLine("Sample timetable restored in the form. Press Save to publish it.");
  }

  /* ───────────────────────────── MAP PICKER ───────────────────────────── */

  function closePicker() {
    if (picker && picker.map) {
      try {
        picker.map.remove();
      } catch (_) {}
    }
    picker = null;
    var node = el("gtPicker");
    if (node && node.parentNode) node.parentNode.removeChild(node);
  }

  function openPicker(index) {
    if (!draft || !draft.terminals[index]) return;
    if (typeof window.L === "undefined" || !window.L || !window.L.map) {
      statusLine("The map library is still loading. Try again in a moment.", "error");
      return;
    }
    closePicker();
    var terminal = draft.terminals[index];
    var start = [
      terminal.lat != null ? Number(terminal.lat) : 10.53,
      terminal.lng != null ? Number(terminal.lng) : 119.24,
    ];
    var zoom = terminal.lat != null ? 15 : 11;
    var node = document.createElement("div");
    node.id = "gtPicker";
    node.className = "gt-picker";
    node.innerHTML =
      '<div class="gt-picker-panel"><div class="gt-picker-head">' +
      "<strong>Pick the pin for " +
      esc(terminal.name || "this stop") +
      "</strong>" +
      '<button type="button" class="admin-cancel-btn" onclick="gtClosePicker()">Close</button></div>' +
      '<div class="gt-picker-map" id="gtPickerMap"></div>' +
      '<div class="gt-picker-coords"><input id="gtPickLat" type="text" inputmode="decimal" placeholder="Latitude" value="' +
      (terminal.lat == null ? "" : terminal.lat) +
      '"><input id="gtPickLng" type="text" inputmode="decimal" placeholder="Longitude" value="' +
      (terminal.lng == null ? "" : terminal.lng) +
      '"></div>' +
      '<div class="gt-picker-foot"><button type="button" class="admin-save-btn" onclick="gtConfirmPick(' +
      index +
      ')">Use this point</button>' +
      '<button type="button" class="admin-cancel-btn" onclick="gtClosePicker()">Cancel</button></div></div>';
    document.body.appendChild(node);

    var map = window.L.map("gtPickerMap", { zoomControl: true }).setView(start, zoom);
    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);
    var marker = null;
    if (terminal.lat != null && terminal.lng != null) {
      marker = window.L.marker(start, { draggable: true }).addTo(map);
    }
    function place(lat, lng) {
      if (marker) {
        marker.setLatLng([lat, lng]);
      } else {
        marker = window.L.marker([lat, lng], { draggable: true }).addTo(map);
      }
      var latInput = el("gtPickLat");
      var lngInput = el("gtPickLng");
      if (latInput) latInput.value = Number(lat).toFixed(6);
      if (lngInput) lngInput.value = Number(lng).toFixed(6);
    }
    map.on("click", function (event) {
      place(event.latlng.lat, event.latlng.lng);
    });
    if (marker) {
      marker.on("dragend", function () {
        place(marker.getLatLng().lat, marker.getLatLng().lng);
      });
    }
    picker = { map: map, index: index };
    window.setTimeout(function () {
      try {
        map.invalidateSize();
      } catch (_) {}
    }, 120);
  }

  function confirmPick(index) {
    if (!draft || !draft.terminals[index]) return;
    var lat = el("gtPickLat") ? Number(el("gtPickLat").value) : NaN;
    var lng = el("gtPickLng") ? Number(el("gtPickLng").value) : NaN;
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    ) {
      statusLine("Choose a point on the map (or type a valid latitude and longitude).", "error");
      return;
    }
    draft.terminals[index].lat = lat;
    draft.terminals[index].lng = lng;
    closePicker();
    renderAdmin();
    statusLine(
      "Pin set for " + (draft.terminals[index].name || "this stop") + ". Press Save to publish.",
      "ok",
    );
  }

  /* ─────────────────────────────── PUBLIC ─────────────────────────────── */

  window.sanvicGettingAround = {
    open: open,
    close: close,
    getConfig: function () {
      return cfg;
    },
    refresh: function () {
      return ensureLoaded(true).then(function (config) {
        render();
        refreshTodayCard();
        return config;
      });
    },
  };
  window.sanvicGettingAroundCard = todayCardHtml;

  window.renderAdminTransport = bootAdmin;
  window.gtEdit = edit;
  window.gtEditTerminal = editTerminal;
  window.gtEditService = editService;
  window.gtEditDeparture = editDeparture;
  window.gtToggleDay = toggleDay;
  window.gtToggleStop = toggleStop;
  window.gtClearPath = clearPath;
  window.gtAddTerminal = addTerminal;
  window.gtRemoveTerminal = removeTerminal;
  window.gtAddService = addService;
  window.gtRemoveService = removeService;
  window.gtAddDeparture = addDeparture;
  window.gtRemoveDeparture = removeDeparture;
  window.gtSave = save;
  window.gtPreview = preview;
  window.gtDownload = download;
  window.gtImport = importJson;
  window.gtRestoreSample = restoreSample;
  window.gtPickTerminal = openPicker;
  window.gtClosePicker = closePicker;
  window.gtConfirmPick = confirmPick;

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if (el("gtPicker")) {
      event.preventDefault();
      closePicker();
      return;
    }
    var section = el("sanvicGettingAround");
    if (section && section.classList.contains("open")) {
      event.preventDefault();
      close();
    }
  });

  window.addEventListener("load", function () {
    // Warm the timetable once so the Today card can show a real next departure.
    window.setTimeout(function () {
      ensureLoaded().then(refreshTodayCard);
    }, 1200);
    // A half-finished map picker must not survive a Backoffice tab change.
    var originalSwitch = window.switchAdminTab;
    if (typeof originalSwitch === "function") {
      window.switchAdminTab = function () {
        closePicker();
        return originalSwitch.apply(this, arguments);
      };
    }
    var originalClose = window.closeAdminPanel;
    if (typeof originalClose === "function") {
      window.closeAdminPanel = function () {
        closePicker();
        return originalClose.apply(this, arguments);
      };
    }
  });
})();
