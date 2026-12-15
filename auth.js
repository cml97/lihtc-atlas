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
    // A plain panel over the real header and basemap, not a splash page.
    const gate = document.createElement("div");
    gate.id = "gate";
    gate.className = "gate-panel";
    gate.innerHTML = `<h1>Sign in to open the atlas</h1>
      <p>Every 4% and 9% LIHTC application in Georgia since 2022, with a page for each property.</p>
      <a class="btn btn-primary gate-go">Sign in with your work account</a>
      <p class="gate-small">Greysteel accounts only.</p>`;
    (document.querySelector(".map-wrap") || document.querySelector("main") || document.body).appendChild(gate);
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
  /** Call once per page. Returns false when the page is locked behind sign-in. */
  function boot() {
    captureToken();
    addEventListener("hashchange", () => { if (/[#&]atlas_token=/.test(location.hash)) { captureToken(); location.reload(); } });
    if (REMOTE && !token()) { promptSignIn(); return false; }
    document.documentElement.classList.remove("locked");
    paintSession();
    return true;
  }
  return { boot, fetchData, remote: REMOTE };
})();
