/* Sign-in and data loading, shared by every page. Same handoff as the FHA Loan Atlas and the 515 Atlas:
   the Worker sends the browser to Microsoft, then returns it here with #atlas_token=..., which this file moves
   into storage and sends as an Authorization header. Locally (dataBase not an http URL) there is no sign-in. */
window.Atlas = (function () {
  // Each page notes its address (with filters) when it is left, for the property page's Back button
  addEventListener("pagehide", () => { try { sessionStorage.setItem("atlasPrev", location.pathname + location.search + location.hash); } catch (e) {} });
  const BASE = (window.ATLAS_CONFIG.dataBase || "../ga/out").replace(/\/$/, "");
  const REMOTE = /^https?:\/\//i.test(BASE);
  const TOKEN_KEY = "lihtc.session", HASH_KEY = "lihtc.hash";
  let memoryToken = null;

  function captureToken() {
    const m = /[#&]atlas_token=([^&]+)/.exec(location.hash || "");
    if (!m) return;
    memoryToken = decodeURIComponent(m[1]);
    try { localStorage.setItem(TOKEN_KEY, memoryToken); } catch (e) {}
    let restore = "";
    try { restore = sessionStorage.getItem(HASH_KEY) || ""; sessionStorage.removeItem(HASH_KEY); } catch (e) {}
    history.replaceState(null, "", location.pathname + location.search + restore);
  }
  function payload(raw) {
    try {
      const b = String(raw).split(".")[0].replace(/-/g, "+").replace(/_/g, "/");
      return JSON.parse(atob(b + "===".slice((b.length + 3) % 4)));
    } catch (e) { return null; }
  }
  function token() {
    let raw = memoryToken;
    if (!raw) { try { raw = localStorage.getItem(TOKEN_KEY); } catch (e) { raw = null; } }
    if (!raw) return null;
    const p = payload(raw);
    if (p && typeof p.exp === "number" && p.exp * 1000 < Date.now()) { clearToken(); return null; }
    return raw;
  }
  function clearToken() {
    memoryToken = null;
    try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
  }
  function signInUrl() {
    try { if (location.hash) sessionStorage.setItem(HASH_KEY, location.hash); } catch (e) {}
    return `${BASE.replace(/\/lihtc$/, "")}/login?return=${encodeURIComponent(location.origin + location.pathname + location.search)}`;
  }
  function promptSignIn() {
    document.documentElement.classList.add("locked");
    if (document.getElementById("gate")) return;
    // Same look as the PBS8 Property Database sign-in (Charlie's choice): navy page, white card.
    const gate = document.createElement("div");
    gate.id = "gate";
    gate.innerHTML = `<div class="gate-card">
      <div class="gate-firm">Greysteel</div>
      <h1>LIHTC Application Atlas</h1>
      <div class="gate-by">Created by Charlie Lederberg</div>
      <p>Sign in with your Greysteel account to continue.</p>
      <a class="gate-go"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="0" y="0" width="8.5" height="8.5" fill="#f25022"/><rect x="9.5" y="0" width="8.5" height="8.5" fill="#7fba00"/><rect x="0" y="9.5" width="8.5" height="8.5" fill="#00a4ef"/><rect x="9.5" y="9.5" width="8.5" height="8.5" fill="#ffb900"/></svg>Sign in with Microsoft</a>
    </div>`;
    document.body.appendChild(gate);
    gate.querySelector(".gate-go").href = signInUrl();
  }
  function paintSession() {
    const box = document.getElementById("session");
    if (!box || !REMOTE) return;
    const p = payload(token());
    box.innerHTML = `${p && p.email ? `<span class="session-who">${String(p.email).replace(/[<>&]/g, "")}</span>` : ""}<button type="button" class="btn btn-link">Sign out</button>`;
    box.querySelector("button").addEventListener("click", () => {
      clearToken();
      try { indexedDB.deleteDatabase(IDB_NAME); } catch (e) {}  // the stored copy of the data goes with the session
      location.reload();
    });
  }
  const cache = new Map();
  function fetchData(name) {
    if (cache.has(name)) return cache.get(name);
    const p = (async () => {
      const t = token();
      const res = await fetch(REMOTE ? `${BASE}/data/${name}` : `${BASE}/${name}`, REMOTE && t ? { headers: { Authorization: `Bearer ${t}` } } : {});
      if (res.status === 401 || res.status === 403) { clearToken(); promptSignIn(); throw new Error("Sign-in required"); }
      if (!res.ok) throw new Error(`${name} returned ${res.status}`);
      return res.json();
    })();
    cache.set(name, p);
    p.catch(() => cache.delete(name));
    return p;
  }
  /** Every state's file, concatenated. A file that is missing (404) is skipped so one state can't break the page;
      a sign-in failure still stops everything. Records without a state are Georgia's (the first pilot). */
  /** A typeable state filter (scales past a handful of states). opts: { states: [[code, name, count?], ...],
      value: code or "" for all, onChange(code) }. Type a name or postal code; arrows and Enter, or click, to pick;
      Escape or the clear button for all states. Returns { set(value, states) } to refresh it in place. */
  function statePicker(el, opts) {
    const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    let states = opts.states, value = opts.value || "", active = -1, shown = [];
    const id = "sp" + Math.random().toString(36).slice(2, 8);
    el.classList.add("spick");
    el.innerHTML = `<input type="text" role="combobox" aria-expanded="false" aria-controls="${id}" aria-autocomplete="list" aria-label="State" placeholder="All states" autocomplete="off" spellcheck="false">
      <button type="button" class="spick-x" aria-label="Show all states" hidden>&times;</button><ul class="spick-list" id="${id}" role="listbox" hidden></ul>`;
    const input = el.querySelector("input"), list = el.querySelector("ul"), clear = el.querySelector(".spick-x");
    const nameOf = (code) => (states.find((s) => s[0] === code) || [code, code])[1];
    function paintValue() { input.value = value ? nameOf(value) : ""; clear.hidden = !value; }
    function open(q) {
      q = (q || "").trim().toLowerCase();
      shown = [["", "All states", null]].concat(states).filter((s) => !q || s[1].toLowerCase().includes(q) || s[0].toLowerCase() === q || (s[0] === "" && "all".startsWith(q)));
      active = shown.length ? Math.max(0, shown.findIndex((s) => s[0] === value && !q)) : -1;
      if (q && shown.length > 1 && shown[0][0] === "") active = 1;
      list.innerHTML = shown.length ? shown.map((s, i) => `<li role="option" id="${id}-${i}" data-v="${esc(s[0])}" aria-selected="${i === active}" class="${i === active ? "is-active" : ""}${s[0] === value ? " is-on" : ""}">
        <span>${esc(s[1])}</span>${s[2] != null ? `<span class="n">${Number(s[2]).toLocaleString()}</span>` : ""}</li>`).join("") : `<li class="spick-none">No state matches</li>`;
      list.hidden = false; input.setAttribute("aria-expanded", "true");
      if (active >= 0) input.setAttribute("aria-activedescendant", `${id}-${active}`);
    }
    function close() { list.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); paintValue(); }
    function pick(v) { const changed = v !== value; value = v; close(); input.blur(); if (changed) opts.onChange(v); }
    function move(d) {
      if (list.hidden) return open(input.value === nameOf(value) ? "" : input.value);
      if (!shown.length) return;
      active = (active + d + shown.length) % shown.length;
      list.querySelectorAll("li").forEach((li, i) => { li.classList.toggle("is-active", i === active); li.setAttribute("aria-selected", i === active); });
      input.setAttribute("aria-activedescendant", `${id}-${active}`);
      const li = list.children[active]; if (li) li.scrollIntoView({ block: "nearest" });
    }
    input.addEventListener("focus", () => { input.select(); open(""); });
    input.addEventListener("input", () => open(input.value));
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter") { e.preventDefault(); if (!list.hidden && shown[active]) pick(shown[active][0]); }
      else if (e.key === "Escape") { close(); input.blur(); }
    });
    input.addEventListener("blur", () => setTimeout(() => { if (!el.contains(document.activeElement)) close(); }, 120));
    list.addEventListener("mousedown", (e) => { const li = e.target.closest("li[data-v]"); if (li) { e.preventDefault(); pick(li.dataset.v); } });
    clear.addEventListener("click", () => pick(""));
    paintValue();
    return { set(v, s) { if (s) states = s; value = v || ""; if (document.activeElement !== input) paintValue(); } };
  }
  /** A record's full detail (data/detail/<st>/<id>.json); records from a full file are returned as they are */
  function fetchDetail(r) {
    if (!r.detail) return Promise.resolve(r);
    return fetchData(`detail/${String(r.state).toLowerCase()}/${r.detail}.json`).then((full) => Object.assign({}, r, full));
  }
  /* Each state's index is kept in this browser (IndexedDB) under the fingerprint in data/index/version.json, and
     fetched again only when that fingerprint changes: a repeat visit costs one small request instead of the whole
     index. Signing out deletes the stored copy. If IndexedDB is unavailable, everything is fetched as before. */
  const IDB_NAME = "lihtc-atlas";
  function idb() {
    return new Promise((resolve) => {
      try {
        const q = indexedDB.open(IDB_NAME, 1);
        q.onupgradeneeded = () => q.result.createObjectStore("files");
        q.onsuccess = () => resolve(q.result);
        q.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
  }
  const idbGet = (db, k) => new Promise((resolve) => { try { const q = db.transaction("files").objectStore("files").get(k); q.onsuccess = () => resolve(q.result); q.onerror = () => resolve(null); } catch (e) { resolve(null); } });
  const idbPut = (db, k, v) => { try { db.transaction("files", "readwrite").objectStore("files").put(v, k); } catch (e) {} };
  async function fetchStored(name, ver, db) {
    const v = ver && ver[name];
    if (v && db) {
      const hit = await idbGet(db, name);
      if (hit && hit.v === v) return hit.rows;
    }
    const rows = await fetchData(name);
    if (v && db) idbPut(db, name, { v, rows });
    return rows;
  }
  async function fetchAll(names) {
    let ver = null;
    if (names.some((n) => n.startsWith("index/"))) {
      try { ver = await fetchData("index/version.json"); } catch (e) { if (e.message === "Sign-in required") throw e; }
    }
    const db = ver ? await idb() : null;
    return Promise.all(names.map((n) => fetchStored(n, ver, db).catch((e) => { if (e.message === "Sign-in required") throw e; console.warn(e.message); return []; })))
      .then((parts) => {
        const rows = [].concat(...parts);
        for (const r of rows) if (!r.state) r.state = "GA";
        return rows;
      });
  }
  /** "Fulton County" for Georgia (DCA writes the bare name); Virginia's jurisdictions already say County or City. */
  function placeName(r) {
    if (!r.county) return null;
    return /\b(County|City)$/.test(r.county) ? r.county : r.county + " County";
  }
  /** State and country lines at every zoom, dark enough to read on the light map and on satellite imagery.
      Positron draws them faintly and only from zoom 6 (below that it swaps in broad regions); with two states on
      screen the map opens around zoom 5. Call from the map's "load" handler. */
  function strongBorders(map) {
    for (const l of map.getStyle().layers) {
      if (l.type !== "line" || !/boundary/.test(l.id)) continue;
      const state = /state|admin_level_4|_4/.test(l.id), country = /country/.test(l.id);
      if (!state && !country) continue;
      map.setPaintProperty(l.id, "line-color", state ? "#4a5a78" : "#2b3a57");
      map.setPaintProperty(l.id, "line-width", ["interpolate", ["linear"], ["zoom"], 3, state ? 0.8 : 1.2, 7, state ? 1.8 : 2.2, 12, state ? 2.6 : 3]);
      map.setPaintProperty(l.id, "line-opacity", 1);
      try { map.setPaintProperty(l.id, "line-dasharray", [1, 0]); } catch (e) {}
      try {
        if (state) map.setFilter(l.id, ["==", ["get", "kind_detail"], 4]);
        map.setLayerZoomRange(l.id, 0, 24);
      } catch (e) {}
    }
    stateAbbrevs(map);
  }
  /* Two-letter state labels for the zoomed-out view; they fade out at zoom 5, where the basemap's full names begin */
  const STATE_PTS = { AL: [-86.8, 32.8], AZ: [-111.7, 34.3], AR: [-92.4, 34.9], CA: [-119.5, 37.2], CO: [-105.5, 39.0], CT: [-72.7, 41.6],
    DE: [-75.5, 39.0], FL: [-81.7, 28.3], GA: [-83.4, 32.7], ID: [-114.6, 44.2], IL: [-89.2, 40.0], IN: [-86.2, 39.9], IA: [-93.4, 42.0],
    KS: [-98.4, 38.5], KY: [-85.3, 37.5], LA: [-92.0, 31.0], ME: [-69.2, 45.3], MD: [-76.7, 39.1], MA: [-71.8, 42.3], MI: [-84.7, 43.6],
    MN: [-94.3, 46.3], MS: [-89.7, 32.7], MO: [-92.5, 38.4], MT: [-109.6, 47.0], NE: [-99.8, 41.5], NV: [-116.9, 39.3], NH: [-71.6, 43.7],
    NJ: [-74.5, 40.1], NM: [-106.1, 34.4], NY: [-75.5, 42.9], NC: [-79.4, 35.5], ND: [-100.5, 47.5], OH: [-82.8, 40.3], OK: [-97.5, 35.6],
    OR: [-120.6, 43.9], PA: [-77.6, 40.9], RI: [-71.5, 41.7], SC: [-80.9, 33.9], SD: [-100.2, 44.4], TN: [-86.4, 35.9], TX: [-99.3, 31.3],
    UT: [-111.7, 39.3], VT: [-72.7, 44.1], VA: [-78.8, 37.5], WA: [-120.5, 47.4], WV: [-80.6, 38.6], WI: [-89.9, 44.6], WY: [-107.5, 43.0],
    AK: [-152.0, 64.0], HI: [-157.0, 20.6] };
  function stateAbbrevs(map) {
    if (map.getSource("state-abbr")) return;
    map.addSource("state-abbr", { type: "geojson", data: { type: "FeatureCollection",
      features: Object.entries(STATE_PTS).map(([abbr, c]) => ({ type: "Feature", properties: { abbr }, geometry: { type: "Point", coordinates: c } })) } });
    const before = map.getLayer("place_state") ? "place_state" : undefined;  // inside the basemap's labels, under our points
    map.addLayer({ id: "state-abbr", type: "symbol", source: "state-abbr", maxzoom: 5.4,
      layout: { "text-field": ["get", "abbr"], "text-font": ["Montserrat SemiBold", "Open Sans Bold", "Noto Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 2, 10, 5, 13], "text-letter-spacing": 0.08, "text-padding": 1 },
      paint: { "text-color": "#7b879b", "text-halo-color": "rgba(255,255,255,0.9)", "text-halo-width": 1.2,
        "text-opacity": ["interpolate", ["linear"], ["zoom"], 4.6, 1, 5.3, 0] } }, before);
  }
  /** Satellite view for a MapLibre map: USGS aerial imagery drawn under the state lines, labels and our points, with a
      "Map | Satellite" switch in the top-left corner. Call from the map's "load" handler. `key` remembers the
      choice per map (localStorage); `start` is the default when nothing is remembered. */
  function addSatellite(map, key, start) {
    const CFG = window.ATLAS_CONFIG;
    let on = start;
    try { const v = localStorage.getItem(key); if (v != null) on = v === "1"; } catch (e) {}
    map.addSource("imagery", { type: "raster", tiles: [CFG.imageryTiles], tileSize: 256, maxzoom: 19, attribution: CFG.imageryAttribution });
    const before = (map.getStyle().layers.find((l) => /boundary|place|label|poi/.test(l.id) && l.type !== "fill") || {}).id;
    map.addLayer({ id: "imagery", type: "raster", source: "imagery", layout: { visibility: on ? "visible" : "none" } }, before);
    const box = document.createElement("div");
    box.className = "maplibregl-ctrl sat-toggle";
    box.innerHTML = `<button type="button" data-v="0">Map</button><button type="button" data-v="1">Satellite</button>`;
    const paint = () => box.querySelectorAll("button").forEach((b) => b.classList.toggle("is-on", (b.dataset.v === "1") === on));
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      on = b.dataset.v === "1";
      map.setLayoutProperty("imagery", "visibility", on ? "visible" : "none");
      try { localStorage.setItem(key, on ? "1" : "0"); } catch (err) {}
      paint();
    });
    paint();
    map.addControl({ onAdd: () => box, onRemove: () => box.remove() }, "top-left");
  }
  /** Call once per page. Returns false when the page is locked behind sign-in. */
  function boot() {
    captureToken();
    addEventListener("hashchange", () => { if (/[#&]atlas_token=/.test(location.hash)) { captureToken(); location.reload(); } });
    if (REMOTE && !token()) { promptSignIn(); return false; }
    document.documentElement.classList.remove("locked");
    paintSession();
    return true;
  }
  /** Developer identity: the pipeline's `developer` field (applicant organisation or DCA list team member, run
      through data/developer_aliases.csv in the data repo), matched on a key that ignores case, punctuation and
      legal suffixes. Keep devKey in step with tools/merge_ga.py dev_key(). */
  function developerOf(r) { return r.developer || r.applicant_org || r.developer_list || null; }
  function devKey(name) {
    return String(name || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ")
      .replace(/\b(the|llc|l l c|inc|incorporated|lp|l p|llp|lllp|ltd|co|company|corp|corporation)\b/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  /** key -> { name: most common spelling, n: applications } */
  function developers(rows) {
    const m = new Map();
    for (const r of rows) {
      const d = developerOf(r); const k = devKey(d);
      if (!k) continue;
      const e = m.get(k) || { name: d, n: 0, names: new Map() };
      e.n++; e.names.set(d, (e.names.get(d) || 0) + 1);
      m.set(k, e);
    }
    for (const e of m.values()) { e.name = [...e.names.entries()].sort((a, b) => b[1] - a[1])[0][0]; delete e.names; }
    return m;
  }
  return { boot, fetchData, fetchAll, fetchDetail, statePicker, placeName, addSatellite, strongBorders, remote: REMOTE, developerOf, devKey, developers };
})();
