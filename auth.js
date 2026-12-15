/* Sign-in and data loading, shared by every page. Same handoff as the FHA Loan Atlas and the 515 Atlas:
   the Worker sends the browser to Microsoft, then returns it here with #atlas_token=..., which this file moves
   into storage and sends as an Authorization header. Locally (dataBase not an http URL) there is no sign-in. */
window.Atlas = (function () {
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
      <h1>LIHTC Applicant Atlas</h1>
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
    box.querySelector("button").addEventListener("click", () => { clearToken(); location.reload(); });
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
  function fetchAll(names) {
    return Promise.all(names.map((n) => fetchData(n).catch((e) => { if (e.message === "Sign-in required") throw e; console.warn(e.message); return []; })))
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
  return { boot, fetchData, fetchAll, placeName, remote: REMOTE, developerOf, devKey, developers };
})();
