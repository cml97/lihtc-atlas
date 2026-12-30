/* LIHTC Application Atlas: map + filter rail + results list. Vanilla JS, no build step. */
(function () {
  const CFG = window.ATLAS_CONFIG;
  const STATUSES = ["Awarded", "Not awarded", "Applied", "Pending / unknown", "Withdrawn"];
  const TENANCY = ["Family", "Senior", "Supportive", "Family (inferred)"];
  const CONSTRUCTION = ["New construction", "Rehab / preservation", "Adaptive reuse", "Mixed"];
  const DEPTH = [["full", "Full application"], ["list", "List or rankings only"]];

  const S = { state: "all", credit: "all", status: new Set(), year: new Set(), tenancy: new Set(), construction: new Set(),
              counties: new Set(), cities: new Set(), exp: new Set(), developers: new Set(), depth: new Set(), s8: new Set(), q: "", sort: "year" };
  // county value -> "Fulton County, GA" (values stay as the agencies write them, so old links keep working)
  const CLABEL = new Map();
  const countyLabel = (c) => CLABEL.get(c) || c;
  const S8 = [["hap", "HAP contract (PBS8)"], ["pbra", "PBRA in application"]];
  const s8Of = (r) => (r.section8 ? "hap" : r.pbra_claimed ? "pbra" : "");
  let DATA = [], filtered = [], map, mapReady = false, popup, hot = null, DEVS = new Map();
  const $ = (s) => document.querySelector(s);

  // ---------- state <-> URL hash ----------
  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    S.state = p.get("state") || "all";
    S.credit = p.get("credit") || "all";
    S.status = new Set((p.get("status") || "").split("|").filter(Boolean));
    S.year = new Set((p.get("year") || "").split("|").filter(Boolean).map(Number));
    S.tenancy = new Set((p.get("tenancy") || "").split("|").filter(Boolean));
    S.construction = new Set((p.get("construction") || "").split("|").filter(Boolean));
    S.depth = new Set((p.get("depth") || "").split("|").filter(Boolean));
    S.s8 = new Set((p.get("s8") || "").split("|").filter(Boolean));
    S.counties = new Set((p.get("county") || "").split("|").filter(Boolean));
    S.cities = new Set((p.get("city") || "").split("|").filter(Boolean));
    S.developers = new Set((p.get("dev") || "").split("|").filter(Boolean));
    S.q = p.get("q") || "";
    S.sort = p.get("sort") || "year";
    S.view = p.get("view");
    S.exp = new Set((p.get("exp") || "").split("|").filter((v) => v === "15" || v === "30"));
    S.expWin = p.get("expwin") || "";
    S.expOnly = p.get("exponly") === "1";
  }
  function writeHash() {
    const p = new URLSearchParams();
    if (S.state !== "all") p.set("state", S.state);
    if (S.credit !== "all") p.set("credit", S.credit);
    if (S.status.size) p.set("status", [...S.status].join("|"));
    if (S.year.size) p.set("year", [...S.year].join("|"));
    if (S.tenancy.size) p.set("tenancy", [...S.tenancy].join("|"));
    if (S.construction.size) p.set("construction", [...S.construction].join("|"));
    if (S.depth.size) p.set("depth", [...S.depth].join("|"));
    if (S.s8.size) p.set("s8", [...S.s8].join("|"));
    if (S.counties.size) p.set("county", [...S.counties].join("|"));
    if (S.cities.size) p.set("city", [...S.cities].join("|"));
    if (S.developers.size) p.set("dev", [...S.developers].join("|"));
    if (S.q) p.set("q", S.q);
    if (S.sort !== "year") p.set("sort", S.sort);
    if (S.exp.size) {
      p.set("exp", [...S.exp].sort().join("|"));
      if (S.expWin) p.set("expwin", S.expWin);
      if (S.expOnly) p.set("exponly", "1");
    }
    if (mapReady) {
      const c = map.getCenter();
      p.set("view", `${c.lng.toFixed(4)},${c.lat.toFixed(4)},${map.getZoom().toFixed(2)}`);
    }
    history.replaceState(null, "", "#" + p.toString());
    try { sessionStorage.setItem("atlasHash", location.hash); } catch (e) {}
    updateRestore();
  }
  // "Restore last filters": the filters in force before Clear filters, or before zooming out reset the state
  let lastFilters = null;
  const filterKey = (hash) => { const p = new URLSearchParams(hash.replace(/^#/, "")); p.delete("view"); p.delete("sort"); return p.toString(); };
  function rememberFilters() {
    const k = filterKey(location.hash);
    if (k) lastFilters = k;
  }
  function updateRestore() {
    const b = document.getElementById("restore");
    if (b) b.hidden = !lastFilters || filterKey(location.hash) === lastFilters;
  }
  function restoreFilters() {
    if (!lastFilters) return;
    const p = new URLSearchParams(lastFilters);
    if (S.sort !== "year") p.set("sort", S.sort);
    history.replaceState(null, "", "#" + p.toString());
    readHash();
    $("#q").value = S.q; $("#f-county").value = ""; $("#f-city").value = ""; $("#f-dev").value = "";
    apply();
    const bb = dataBounds();
    if (mapReady && bb) map.fitBounds(bb, { padding: 30, duration: 600 });
  }

  // ---------- the search box understands filters ----------
  // "awarded 9% fulton 2024 senior oak" -> status Awarded, credit 9%, county Fulton, year 2024, tenancy Senior,
  // and "oak" searched as text. Recognised words are shown under the box so it is clear what happened.
  let COUNTIES = [];
  let Q = { state: null, credit: null, status: new Set(), years: new Set(), tenancy: new Set(), construction: new Set(), counties: new Set(), s8: new Set(), terms: [], understood: [] };
  function parseQuery(q) {
    const out = { state: null, credit: null, status: new Set(), years: new Set(), tenancy: new Set(), construction: new Set(), counties: new Set(), s8: new Set(), terms: [], understood: [] };
    let s = " " + q.toLowerCase().replace(/[,;]/g, " ").replace(/\s+/g, " ") + " ";
    const take = (re, fn) => { s = s.replace(re, (m, g1) => { fn(g1); return " "; }); };
    take(/ (new hampshire|nh) /g, () => { out.state = "NH"; out.understood.push("New Hampshire"); });
    take(/ (rhode island|ri) /g, () => { out.state = "RI"; out.understood.push("Rhode Island"); });
    take(/ delaware /g, () => { out.state = "DE"; out.understood.push("Delaware"); });
    take(/ idaho /g, () => { out.state = "ID"; out.understood.push("Idaho"); });
    take(/ montana /g, () => { out.state = "MT"; out.understood.push("Montana"); });
    take(/ (north dakota|nd) /g, () => { out.state = "ND"; out.understood.push("North Dakota"); });
    take(/ (wyoming|wy) /g, () => { out.state = "WY"; out.understood.push("Wyoming"); });
    take(/ (alaska|ak) /g, () => { out.state = "AK"; out.understood.push("Alaska"); });
    take(/ (south dakota|sd) /g, () => { out.state = "SD"; out.understood.push("South Dakota"); });
    take(/ vermont /g, () => { out.state = "VT"; out.understood.push("Vermont"); });
    take(/ (hawaii|hawaiian) /g, () => { out.state = "HI"; out.understood.push("Hawaii"); });
    take(/ maine /g, () => { out.state = "ME"; out.understood.push("Maine"); });
    take(/ (west virginia|wv) /g, () => { out.state = "WV"; out.understood.push("West Virginia"); });
    take(/ (virginia|va) /g, () => { out.state = "VA"; out.understood.push("Virginia"); });
    take(/ (georgia|ga) /g, () => { out.state = "GA"; out.understood.push("Georgia"); });
    take(/ (ohio|oh) /g, () => { out.state = "OH"; out.understood.push("Ohio"); });
    take(/ (california|ca) /g, () => { out.state = "CA"; out.understood.push("California"); });
    take(/ (texas|tx) /g, () => { out.state = "TX"; out.understood.push("Texas"); });
    take(/ (florida|fl) /g, () => { out.state = "FL"; out.understood.push("Florida"); });
    take(/ (michigan|mi) /g, () => { out.state = "MI"; out.understood.push("Michigan"); });
    take(/ (indiana) /g, () => { out.state = "IN"; out.understood.push("Indiana"); });
    take(/ (south carolina|sc) /g, () => { out.state = "SC"; out.understood.push("South Carolina"); });
    take(/ (missouri|mo) /g, () => { out.state = "MO"; out.understood.push("Missouri"); });
    take(/ (oregon) /g, () => { out.state = "OR"; out.understood.push("Oregon"); });
    take(/ (washington dc|district of columbia|dc) /g, () => { out.state = "DC"; out.understood.push("District of Columbia"); });
    take(/ (pennsylvania|pa) /g, () => { out.state = "PA"; out.understood.push("Pennsylvania"); });
    take(/ (new york|ny) /g, () => { out.state = "NY"; out.understood.push("New York"); });
    take(/ (new jersey|nj) /g, () => { out.state = "NJ"; out.understood.push("New Jersey"); });
    take(/ (illinois) /g, () => { out.state = "IL"; out.understood.push("Illinois"); });
    take(/ (tennessee|tn) /g, () => { out.state = "TN"; out.understood.push("Tennessee"); });
    take(/ (colorado) /g, () => { out.state = "CO"; out.understood.push("Colorado"); });
    take(/ (arizona|az) /g, () => { out.state = "AZ"; out.understood.push("Arizona"); });
    take(/ (north carolina|nc) /g, () => { out.state = "NC"; out.understood.push("North Carolina"); });
    take(/ (washington state|washington|wa) /g, () => { out.state = "WA"; out.understood.push("Washington"); });
    take(/ (maryland|md) /g, () => { out.state = "MD"; out.understood.push("Maryland"); });
    take(/ (minnesota|mn) /g, () => { out.state = "MN"; out.understood.push("Minnesota"); });
    take(/ (wisconsin|wi) /g, () => { out.state = "WI"; out.understood.push("Wisconsin"); });
    take(/ (kentucky|ky) /g, () => { out.state = "KY"; out.understood.push("Kentucky"); });
    take(/ (louisiana) /g, () => { out.state = "LA"; out.understood.push("Louisiana"); });
    take(/ (alabama) /g, () => { out.state = "AL"; out.understood.push("Alabama"); });
    take(/ (connecticut) /g, () => { out.state = "CT"; out.understood.push("Connecticut"); });
    take(/ (nevada) /g, () => { out.state = "NV"; out.understood.push("Nevada"); });
    take(/ (oklahoma) (?!city )/g, () => { out.state = "OK"; out.understood.push("Oklahoma"); });
    take(/ (mississippi) /g, () => { out.state = "MS"; out.understood.push("Mississippi"); });
    take(/ (arkansas) /g, () => { out.state = "AR"; out.understood.push("Arkansas"); });
    take(/ (iowa) /g, () => { out.state = "IA"; out.understood.push("Iowa"); });
    take(/ (kansas|ks) /g, () => { out.state = "KS"; out.understood.push("Kansas"); });
    take(/ (new mexico|nm) /g, () => { out.state = "NM"; out.understood.push("New Mexico"); });
    take(/ nebraska /g, () => { out.state = "NE"; out.understood.push("Nebraska"); });
    take(/ (not awarded|unawarded|non-?select(ed)?|lost) /g, () => { out.status.add("Not awarded"); out.understood.push("Not awarded"); });
    take(/ (awarded|selected|won) /g, () => { out.status.add("Awarded"); out.understood.push("Awarded"); });
    take(/ (pending) /g, () => { out.status.add("Pending / unknown"); out.understood.push("Pending"); });
    take(/ (withdrawn) /g, () => { out.status.add("Withdrawn"); out.understood.push("Withdrawn"); });
    take(/ (4%|4 ?percent|bonds?) /g, () => { out.credit = "4%"; out.understood.push("4%"); });
    take(/ (9%|9 ?percent|competitive) /g, () => { out.credit = "9%"; out.understood.push("9%"); });
    take(/ (twins?) /g, () => { out.credit = "twin"; out.understood.push("Twin"); });
    take(/ (202[2-9]) /g, (y) => { out.years.add(+y); out.understood.push(y); });
    take(/ (senior|seniors|elderly|hfop|55\+|62\+) /g, () => { out.tenancy.add("Senior"); out.understood.push("Senior"); });
    take(/ (family) /g, () => { out.tenancy.add("Family"); out.understood.push("Family"); });
    take(/ (new construction|new build) /g, () => { out.construction.add("New construction"); out.understood.push("New construction"); });
    take(/ (rehab|rehabilitation|preservation|acq\/rehab|acquisition) /g, () => { out.construction.add("Rehab / preservation"); out.understood.push("Rehab"); });
    take(/ (adaptive reuse|adaptive|conversion) /g, () => { out.construction.add("Adaptive reuse"); out.understood.push("Adaptive reuse"); });
    take(/ (supportive|psh|homeless) /g, () => { out.tenancy.add("Supportive"); out.understood.push("Supportive"); });
    take(/ (section 8|sec 8|hap|hap contract) /g, () => { out.s8.add("hap"); out.understood.push("HAP contract"); });
    take(/ (pbra) /g, () => { out.s8.add("pbra"); out.understood.push("PBRA"); });
    for (const c of COUNTIES) {
      const re = new RegExp(" " + c.toLowerCase().replace(/[^a-z ]/g, "") + "( county| co\\.?)? ", "g");
      if (re.test(s)) { s = s.replace(re, " "); out.counties.add(c); out.understood.push(countyLabel(c)); }
    }
    out.terms = s.trim().split(/\s+/).filter(Boolean);
    return out;
  }
  function matchesQ(r) {
    if (Q.state && r.state !== Q.state) return false;
    if (Q.credit && (Q.credit === "twin" ? !r.twin : r.credit !== Q.credit)) return false;
    if (Q.status.size && !Q.status.has(r.status)) return false;
    if (Q.years.size && !Q.years.has(r.year)) return false;
    if (Q.tenancy.size && ![...Q.tenancy].some((t) => (r.tenancy_norm || "").startsWith(t))) return false;
    if (Q.construction.size && !Q.construction.has(r.construction_norm || "")) return false;
    if (Q.counties.size && !Q.counties.has(r.county)) return false;
    if (Q.s8.size && !((Q.s8.has("hap") && r.section8) || (Q.s8.has("pbra") && r.pbra_claimed))) return false;
    for (const t of Q.terms) if (!r._blob.includes(t)) return false;
    return true;
  }
  function renderHint() {
    const h = $("#q-hint");
    if (!S.q || (!Q.understood.length && !Q.terms.length)) { h.hidden = true; return; }
    const chips = Q.understood.map((u) => `<span class="q-chip">${esc(u)}</span>`).join("");
    const text = Q.terms.length ? `searching for <b>${esc(Q.terms.join(" "))}</b>` : "";
    h.innerHTML = (chips ? `Filtering by ${chips}` : "") + (chips && text ? " and " : "") + text;
    h.hidden = false;
  }

  // ---------- filtering ----------
  function depthOf(r) { return r.data_depth && r.data_depth.startsWith("Full") ? "full" : "list"; }
  function searchBlob(r) {
    return [r.name, r.city, r.county, r.app_no, r.developer, r.developer_list, r.applicant_org, r.owner_entity, r.owner_principal,
            r.equity_investor, r.ddf_payee, r.general_contractor, r.management_company, r.architect]
      .filter(Boolean).join(" ").toLowerCase();
  }
  function matches(r, skip) {
    if (skip !== "state" && S.state !== "all" && r.state !== S.state) return false;
    if (skip !== "credit" && S.credit !== "all") {
      if (S.credit === "twin" ? !r.twin : r.credit !== S.credit) return false;
    }
    if (skip !== "status" && S.status.size && !S.status.has(r.status)) return false;
    if (skip !== "year" && S.year.size && !S.year.has(r.year)) return false;
    if (skip !== "tenancy" && S.tenancy.size && !S.tenancy.has(r.tenancy_norm || "")) return false;
    if (skip !== "construction" && S.construction.size && !S.construction.has(r.construction_norm || "")) return false;
    if (skip !== "depth" && S.depth.size && !S.depth.has(depthOf(r))) return false;
    if (skip !== "s8" && S.s8.size && !((S.s8.has("hap") && r.section8) || (S.s8.has("pbra") && r.pbra_claimed))) return false;
    if (skip !== "county" && S.counties.size && !S.counties.has(r.county)) return false;
    if (skip !== "city" && S.cities.size && !S.cities.has(r._city)) return false;
    if (skip !== "developer" && S.developers.size && !S.developers.has(r._devkey)) return false;
    if (skip !== "q" && S.q && !matchesQ(r)) return false;
    return true;
  }
  function countWhere(skip, pred) {
    let n = 0;
    for (const r of DATA) if (pred(r) && matches(r, skip)) n++;
    return n;
  }

  // Words the search understood ("senior", "4%", "awarded", "texas") become ordinary filters on Enter or when the box
  // loses focus, so they show in the filter bar and clear like any other; only the free text stays in the box.
  function promoteQuery() {
    const q = parseQuery(S.q || "");
    if (!q.understood.length) return;
    if (q.state) S.state = q.state;
    if (q.credit) S.credit = q.credit;
    q.status.forEach((v) => S.status.add(v));
    q.years.forEach((v) => S.year.add(v));
    q.tenancy.forEach((v) => TENANCY.filter((t) => t.startsWith(v)).forEach((t) => S.tenancy.add(t)));  // "family" includes inferred
    q.construction.forEach((v) => S.construction.add(v));
    q.counties.forEach((v) => S.counties.add(v));
    q.s8.forEach((v) => S.s8.add(v));
    S.q = q.terms.join(" ");
    $("#q").value = S.q;
    apply();
  }
  // a chip the search is about to switch on shows as selected while you type
  function queued(facet, v) {
    if (!S.q) return false;
    if (facet === "tenancy") return [...Q.tenancy].some((t) => v.startsWith(t));
    if (facet === "status") return Q.status.has(v);
    if (facet === "construction") return Q.construction.has(v);
    return false;
  }

  // ---------- rail rendering ----------
  function renderChips(el, facet, values, getter, labels) {
    el.innerHTML = "";
    values.forEach((v, i) => {
      const n = countWhere(facet, (r) => getter(r) === v);
      const on = S[facet].has(v) || queued(facet, v);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (on ? " is-on" : "") + (n === 0 && !on ? " is-zero" : "");
      b.setAttribute("aria-pressed", on);
      b.innerHTML = `${esc(labels ? labels[i] : v)} <span class="n">${n.toLocaleString()}</span>`;
      b.addEventListener("click", () => { on ? S[facet].delete(v) : S[facet].add(v); apply(); });
      el.appendChild(b);
    });
  }
  function renderYears() {
    const years = [...new Set(DATA.map((r) => r.year))].sort();
    renderChips($("#f-year"), "year", years, (r) => r.year);
  }
  // County: typeable, several at once. Selected counties show as removable chips before the input.
  function countyCounts() {
    const counts = new Map();
    for (const r of DATA) if (r.county && matches(r, "county")) counts.set(r.county, (counts.get(r.county) || 0) + 1);
    return counts;
  }
  function renderCounty() {
    const box = $("#county-chips");
    box.innerHTML = "";
    for (const c of [...S.counties].sort()) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip is-on";
      b.innerHTML = `${esc(countyLabel(c))} <span class="x" aria-label="Remove">×</span>`;
      b.addEventListener("click", () => { S.counties.delete(c); apply(); });
      box.appendChild(b);
    }
    $("#f-county").placeholder = S.counties.size ? "Add a county" : "Type a county";
  }
  function countyMenu(term) {
    const menu = $("#county-menu");
    const counts = countyCounts();
    const all = [...new Set(DATA.map((r) => r.county).filter(Boolean))].sort();
    const t = term.trim().toLowerCase();
    const hits = all.filter((c) => !S.counties.has(c) && (!t || c.toLowerCase().startsWith(t) || c.toLowerCase().includes(" " + t)))
      .sort((a, b) => (t ? 0 : (counts.get(b) || 0) - (counts.get(a) || 0)) || a.localeCompare(b)).slice(0, 10);
    menu.innerHTML = "";
    if (!hits.length) { menu.hidden = true; return; }
    hits.forEach((c, i) => {
      const d = document.createElement("div");
      d.className = "menu-item" + (i === 0 ? " is-first" : "");
      d.setAttribute("role", "option");
      d.dataset.value = c;
      d.innerHTML = `<span>${esc(countyLabel(c))}</span><span class="n">${(counts.get(c) || 0).toLocaleString()}</span>`;
      d.addEventListener("mousedown", (e) => { e.preventDefault(); pickCounty(c); });
      menu.appendChild(d);
    });
    menu.hidden = false;
  }
  function pickCounty(c) {
    S.counties.add(c);
    $("#f-county").value = "";
    $("#county-menu").hidden = true;
    apply();
    fitToData();
  }
  // City: the same control. A city is "name|ST" in lower case (so Portland, OR and Portland, ME stay apart and
  // "ATLANTA" matches "Atlanta"); scattered-site records listing several towns are one entry as the agency wrote it.
  const CITYLABEL = new Map();
  const cityLabel = (c) => CITYLABEL.get(c) || c;
  function cityCounts() {
    const counts = new Map();
    for (const r of DATA) if (r._city && matches(r, "city")) counts.set(r._city, (counts.get(r._city) || 0) + 1);
    return counts;
  }
  function renderCity() {
    const box = $("#city-chips");
    box.innerHTML = "";
    for (const c of [...S.cities].sort()) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip is-on";
      b.innerHTML = `${esc(cityLabel(c))} <span class="x" aria-label="Remove">×</span>`;
      b.addEventListener("click", () => { S.cities.delete(c); apply(); });
      box.appendChild(b);
    }
    $("#f-city").placeholder = S.cities.size ? "Add a city" : "Type a city";
  }
  function cityMenu(term) {
    const menu = $("#city-menu");
    const counts = cityCounts();
    const t = term.trim().toLowerCase();
    // with a term, every matching city; without one, the busiest cities under the other filters
    const pool = t ? [...CITYLABEL.keys()] : [...counts.keys()];
    const hits = pool.filter((c) => !S.cities.has(c) && (!t || c.startsWith(t) || c.includes(" " + t)))
      .sort((a, b) => ((counts.get(b) || 0) - (counts.get(a) || 0)) || a.localeCompare(b)).slice(0, 10);
    menu.innerHTML = "";
    if (!hits.length) { menu.hidden = true; return; }
    hits.forEach((c, i) => {
      const d = document.createElement("div");
      d.className = "menu-item" + (i === 0 ? " is-first" : "");
      d.setAttribute("role", "option");
      d.dataset.value = c;
      d.innerHTML = `<span>${esc(cityLabel(c))}</span><span class="n">${(counts.get(c) || 0).toLocaleString()}</span>`;
      d.addEventListener("mousedown", (e) => { e.preventDefault(); pickCity(c); });
      menu.appendChild(d);
    });
    menu.hidden = false;
  }
  function pickCity(c) {
    S.cities.add(c);
    $("#f-city").value = "";
    $("#city-menu").hidden = true;
    apply();
    fitToData();
  }
  // Developer: same control, over normalised developer names
  function renderDeveloper() {
    const box = $("#dev-chips");
    box.innerHTML = "";
    for (const k of [...S.developers].sort()) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip is-on";
      b.innerHTML = `${esc((DEVS.get(k) || { name: k }).name)} <span class="x" aria-label="Remove">×</span>`;
      b.addEventListener("click", () => { S.developers.delete(k); apply(); });
      box.appendChild(b);
    }
    $("#f-dev").placeholder = S.developers.size ? "Add a developer" : "Type a developer";
  }
  function devMenu(term) {
    const menu = $("#dev-menu");
    const t = term.trim().toLowerCase();
    const counts = new Map();
    for (const r of DATA) if (r._devkey && matches(r, "developer")) counts.set(r._devkey, (counts.get(r._devkey) || 0) + 1);
    const hits = [...DEVS.entries()].filter(([k, e]) => !S.developers.has(k) && (!t || e.name.toLowerCase().includes(t) || k.includes(t)))
      .sort((a, b) => (counts.get(b[0]) || 0) - (counts.get(a[0]) || 0) || a[1].name.localeCompare(b[1].name)).slice(0, 10);
    menu.innerHTML = "";
    if (!hits.length) { menu.hidden = true; return; }
    hits.forEach(([k, e], i) => {
      const d = document.createElement("div");
      d.className = "menu-item" + (i === 0 ? " is-first" : "");
      d.setAttribute("role", "option");
      d.dataset.key = k;
      d.innerHTML = `<span>${esc(e.name)}</span><span class="n">${(counts.get(k) || 0).toLocaleString()}</span>`;
      d.addEventListener("mousedown", (ev) => { ev.preventDefault(); pickDev(k); });
      menu.appendChild(d);
    });
    menu.hidden = false;
  }
  function pickDev(k) {
    S.developers.add(k);
    $("#f-dev").value = "";
    $("#dev-menu").hidden = true;
    apply();
  }
  // states in the data, by name, with how many applications each has under the other filters
  let statePick = null;
  function stateOptions() {
    const stateName = (s) => (CFG.states[s] || {}).name || s;
    return [...new Set(DATA.map((r) => r.state))].sort((a, b) => stateName(a).localeCompare(stateName(b)))
      .map((s) => [s, stateName(s), countWhere("state", (r) => r.state === s)]);
  }
  function renderRail() {
    $("#credit").querySelectorAll("button").forEach((b) => b.classList.toggle("is-on", b.dataset.v === S.credit));
    if (statePick) statePick.set(S.state === "all" ? "" : S.state, stateOptions());
    renderChips($("#f-status"), "status", STATUSES, (r) => r.status, ["Awarded", "Not awarded", "Applied", "Pending", "Withdrawn"]);
    renderYears();
    renderChips($("#f-tenancy"), "tenancy", TENANCY, (r) => r.tenancy_norm || "");
    renderChips($("#f-construction"), "construction", CONSTRUCTION, (r) => r.construction_norm || "", ["New construction", "Rehab", "Adaptive reuse", "Mixed"]);
    renderChips($("#f-depth"), "depth", DEPTH.map((d) => d[0]), depthOf, DEPTH.map((d) => d[1]));
    // Section 8 chips count records having that property (a record can have both)
    const s8el = $("#f-s8");
    s8el.innerHTML = "";
    for (const [v, label] of S8) {
      const n = countWhere("s8", (r) => (v === "hap" ? !!r.section8 : !!r.pbra_claimed));
      const on = S.s8.has(v);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (on ? " is-on" : "") + (n === 0 && !on ? " is-zero" : "");
      b.setAttribute("aria-pressed", on);
      b.innerHTML = `${label} <span class="n">${n.toLocaleString()}</span>`;
      b.addEventListener("click", () => { on ? S.s8.delete(v) : S.s8.add(v); apply(); });
      s8el.appendChild(b);
    }
    renderCounty();
    renderCity();
    renderDeveloper();
    $("#sort").value = S.sort;
    if ($("#q").value !== S.q) $("#q").value = S.q;
    const active = S.state !== "all" || S.credit !== "all" || S.status.size || S.year.size || S.tenancy.size || S.construction.size ||
      S.depth.size || S.s8.size || S.counties.size || S.cities.size || S.developers.size || S.q;
    $("#clear").classList.toggle("is-active", !!active);
  }

  // ---------- list ----------
  const fmtUnits = (n) => (n ? `${Math.round(n).toLocaleString()} units` : "");
  // The agency's score where there is one (DCA score, Virginia Housing's ranking score), else the applicant's own
  const scoreOf = (r) => r.dca_score ?? r.ranking_score ?? r.self_score ?? null;
  function statusClass(s) { return "st " + (s === "Awarded" ? "status-awarded" : s === "Not awarded" || s === "Withdrawn" ? "status-not" : "status-pending"); }
  function sortRows(rows) {
    const by = S.sort;
    return rows.sort((a, b) => {
      if (by === "name") return (a.name || "").localeCompare(b.name || "");
      if (by === "units") return (b.total_units || 0) - (a.total_units || 0);
      if (by === "score") return (scoreOf(b) ?? -1) - (scoreOf(a) ?? -1);
      return b.year - a.year || (a.name || "").localeCompare(b.name || "");
    });
  }
  function renderList() {
    const list = $("#list");
    let rows = filtered.slice();
    let inView = rows, noLoc = [];
    const mapOn = mapReady && $("#map").getBoundingClientRect().width > 0;  // hidden on small screens in list view
    if (mapOn && national()) {  // zoomed out, no state picked: the states, not thousands of rows
      const states = stateSummary();
      $("#results-title").textContent = `${filtered.length.toLocaleString()} applications in ${states.length} states`;
      const frag = document.createDocumentFragment();
      const g = document.createElement("li");
      g.className = "list-group";
      g.textContent = "Pick a state, or zoom in, to see its applications";
      frag.appendChild(g);
      for (const s of states) {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.className = "row state-row";
        a.href = "#";
        a.innerHTML = `<div><span class="row-name">${esc((CFG.states[s.state] || {}).name || s.state)}</span> <span class="row-place">${esc((CFG.states[s.state] || {}).agency || "")}</span></div>
          <div class="row-meta"><span>${s.point_count.toLocaleString()} applications</span><span>${s.awarded.toLocaleString()} awarded</span>${s.pend ? `<span>${s.pend.toLocaleString()} applied or pending</span>` : ""}</div>`;
        a.addEventListener("click", (e) => { e.preventDefault(); pickState(s.state); });
        li.appendChild(a);
        frag.appendChild(li);
      }
      list.innerHTML = "";
      list.appendChild(frag);
      return;
    }
    if (mapOn) {  // the list always follows the map
      const b = map.getBounds();
      inView = rows.filter((r) => r.lat && b.contains([r.lon, r.lat]));
      noLoc = rows.filter((r) => !r.lat);
    }
    sortRows(inView);
    const title = mapOn ? `${inView.length.toLocaleString()} on the map` : `${rows.length.toLocaleString()} applications`;
    $("#results-title").textContent = title;
    const frag = document.createDocumentFragment();
    if (!inView.length && !noLoc.length) {
      const d = document.createElement("li");
      d.className = "list-empty";
      d.textContent = rows.length ? "Nothing on this part of the map. Zoom out to see more." : "No applications match these filters.";
      frag.appendChild(d);
    }
    const mk = (r) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.className = "row";
      a.href = `property.html?id=${encodeURIComponent(r.id)}`;
      a.dataset.id = r.id;
      // Virginia's independent cities: "Richmond, VA", not "Richmond, Richmond City, VA"
      const pn = Atlas.placeName(r);
      const place = [r.city, pn && r.city && pn === r.city + " City" ? null : pn, r.state].filter(Boolean).join(", ");
      const credit = r.credit === "9%" ? "tag tag-9" : "tag tag-4";
      a.innerHTML = `<div><span class="row-name">${esc(r.name)}</span> <span class="row-place">${esc(place)}</span></div>
        <div class="row-meta"><span class="${credit}">${r.year} ${r.credit}</span>${r.twin ? '<span class="tag tag-twin">twin</span>' : ""}${roundsTag(r)}<span class="${statusClass(r.status)}">${esc(r.status === "Pending / unknown" ? "Pending" : r.status)}</span><span>${fmtUnits(r.total_units)}</span>${r.section8 ? `<span class="tag tag-hap" title="HAP contract: ${r.section8.contract_units} units, expires ${esc(r.section8.expires || "")}">HAP</span>` : r.pbra_claimed ? '<span class="tag tag-pbra" title="Application claims project-based rental assistance">PBRA</span>' : ""}${r.coord_approx ? '<span class="approx">approx. location</span>' : ""}</div>`;
      a.addEventListener("mouseenter", () => highlight(r.id));
      a.addEventListener("mouseleave", () => highlight(null));
      li.appendChild(a);
      return li;
    };
    const MAX_ROWS = 300;  // a longer list costs more to draw than anyone scrolls
    inView.slice(0, MAX_ROWS).forEach((r) => frag.appendChild(mk(r)));
    if (inView.length > MAX_ROWS) {
      const more = document.createElement("li");
      more.className = "list-empty";
      more.textContent = `First ${MAX_ROWS} of ${inView.length.toLocaleString()} shown. Zoom in or filter to see the rest; Download has all of them.`;
      frag.appendChild(more);
    }
    if (noLoc.length) {
      const g = document.createElement("li");
      g.className = "list-group";
      g.textContent = `No location (${noLoc.length})`;
      frag.appendChild(g);
      sortRows(noLoc).forEach((r) => frag.appendChild(mk(r)));
    }
    list.innerHTML = "";
    list.appendChild(frag);
  }
  // "3 rounds": the property applied in other rounds too (hover lists them)
  let BYID = new Map();
  function roundsTag(r) {
    const others = (r.related_ids || []).map((id) => BYID.get(id)).filter(Boolean);
    if (!others.length) return "";
    const all = [r].concat(others).sort((a, b) => a.year - b.year);
    const tip = all.map((x) => `${x.year} ${x.credit}: ${x.status === "Pending / unknown" ? "Pending" : x.status}`).join("; ");
    return `<span class="tag tag-twin" title="${esc(tip)}">${all.length} rounds</span>`;
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

  // ---------- national view ----------
  // Zoomed out with no state picked, the map shows one marker per state (its applications and their status mix)
  // instead of thousands of points, and the list shows the states; picking a state, or zooming in, brings the points.
  const NATIONAL_ZOOM = 6.2;
  const national = () => S.state === "all" && mapReady && map.getZoom() < NATIONAL_ZOOM;
  // Where each state's marker sits: the middle of the state's shape [lon, lat], not its applications (which cluster in cities)
  const STATE_CENTER = {
    AZ: [-111.7, 34.3], CA: [-119.6, 37.2], CO: [-105.5, 39.0], DC: [-77.02, 38.9], FL: [-81.6, 28.3], GA: [-83.4, 32.7],
    IL: [-89.2, 40.0], IN: [-86.3, 39.9], MI: [-84.7, 43.6], MO: [-92.5, 38.4], NC: [-79.4, 35.6], WA: [-118.0, 47.4], MD: [-76.9, 39.0], MN: [-94.3, 46.0], WI: [-89.8, 44.6], KY: [-85.3, 37.6], LA: [-91.9, 31.0], AL: [-86.8, 32.8], CT: [-72.7, 41.6], NV: [-116.6, 39.3], OK: [-97.5, 35.6], MS: [-89.7, 32.7], AR: [-92.4, 34.9], IA: [-93.5, 42.0], KS: [-98.4, 38.5], NM: [-106.1, 34.4], NE: [-99.8, 41.5], WV: [-80.6, 38.6], ME: [-69.2, 45.3], NH: [-71.6, 43.7], RI: [-71.5, 41.7], DE: [-75.5, 39.0], HI: [-157.0, 20.6], ID: [-114.6, 44.4], MT: [-109.6, 47.0], VT: [-72.7, 44.0], SD: [-100.2, 44.4], ND: [-100.5, 47.4], WY: [-107.5, 43.0], AK: [-150.0, 63.5], NJ: [-74.6, 40.1], NY: [-75.4, 42.9],
    OH: [-82.8, 40.3], OR: [-120.6, 43.9], PA: [-77.6, 40.9], SC: [-80.9, 33.85], TN: [-86.3, 35.85], TX: [-99.3, 31.3],
    VA: [-79.3, 37.3],
  };
  function stateSummary() {
    const by = new Map();
    for (const r of filtered) {
      let s = by.get(r.state);
      if (!s) by.set(r.state, (s = { state: r.state, point_count: 0, awarded: 0, notaw: 0, pend: 0, lats: [], lons: [] }));
      s.point_count++;
      if (r.status === "Awarded") s.awarded++; else if (r.status === "Not awarded" || r.status === "Withdrawn") s.notaw++; else s.pend++;
      if (r.lat && !r.coord_approx) { s.lats.push(r.lat); s.lons.push(r.lon); }
    }
    const mid = (a) => { const v = a.slice().sort((x, y) => x - y); return v[Math.floor(v.length / 2)]; };
    return [...by.values()].map((s) => {
      const c = STATE_CENTER[s.state];
      return c ? Object.assign(s, { lon: c[0], lat: c[1] }) : s.lats.length ? Object.assign(s, { lat: mid(s.lats), lon: mid(s.lons) }) : null;
    }).filter(Boolean).sort((a, b) => b.point_count - a.point_count);
  }
  const stateMarkers = [];
  function pickState(st) {
    S.state = st;
    apply();
    const bb = dataBounds();
    if (mapReady && bb) map.fitBounds(bb, { padding: 30, duration: 600 });
  }
  function renderNational() {
    stateMarkers.forEach((m) => m.remove());
    stateMarkers.length = 0;
    const on = national();
    if (mapReady) map.setLayoutProperty("points", "visibility", on || appsHidden() ? "none" : "visible");
    if (!on || appsHidden()) return;
    clearClusterMarkers();
    for (const s of stateSummary()) {
      const el = donut(s, true);
      el.classList.add("state-marker");
      el.insertAdjacentHTML("beforeend", `<span class="state-marker-label">${esc(s.state)}</span>`);
      el.title = `${(CFG.states[s.state] || {}).name || s.state}: ${s.point_count.toLocaleString()} applications, ${s.awarded.toLocaleString()} awarded. Click to show them.`;
      el.addEventListener("click", () => pickState(s.state));
      stateMarkers.push(new maplibregl.Marker({ element: el }).setLngLat([s.lon, s.lat]).addTo(map));
    }
  }

  // ---------- Year 15 / Year 30 layer ----------
  // LIHTC properties from HUD's database whose Year 15 (end of the compliance period) or Year 30 (federal minimum
  // extended use) falls in a window: where the next deals could come from. Years are estimated from HUD's
  // placed-in-service year (data/expiring.json, tools/expiring.py). Follows the State and City filters only.
  const THIS_YEAR = new Date().getFullYear();
  const EXP_WINDOWS = [[THIS_YEAR - 3, THIS_YEAR - 1, "passed"], [THIS_YEAR, THIS_YEAR + 2], [THIS_YEAR + 3, THIS_YEAR + 5],
                       [THIS_YEAR + 6, THIS_YEAR + 9]];
  const winKey = (w) => `${w[0]}-${w[1]}`;
  let EXP = null, expLoading = null, expBox = null;
  const EXP_15 = "#6c4f9c", EXP_30 = "#b2456e";
  function expWindow() { return EXP_WINDOWS.find((w) => winKey(w) === S.expWin) || EXP_WINDOWS[1]; }
  function loadExpiring() {
    if (EXP || expLoading) return expLoading;
    expLoading = Atlas.fetchData("expiring.json").then((d) => {
      const F = d.fields;
      EXP = d.rows.map((a) => Object.fromEntries(F.map((f, i) => [f, a[i]])));
      for (const e of EXP) {
        e._city = e.city ? `${e.city.toLowerCase().replace(/\s+/g, " ")}|${e.state}` : "";
        e.reapplied = e.apps.some((l) => l[1] === "r");
      }
      renderExpiring();
    }).catch((err) => { expLoading = null; if (expBox) expBox.querySelector(".exp-note").textContent = "Could not load: " + err.message; });
    return expLoading;
  }
  // which of the chosen milestones (15, 30) a property reaches inside the window
  function expHits(e) {
    const [lo, hi] = expWindow();
    return [...S.exp].filter((m) => e.pis + Number(m) >= lo && e.pis + Number(m) <= hi);
  }
  function expRows() {
    if (!EXP || !S.exp.size) return [];
    return EXP.filter((e) => (S.state === "all" || e.state === S.state) && (!S.cities.size || S.cities.has(e._city)) &&
      expHits(e).length);
  }
  // "Only these properties": applications, their groups and the state markers step aside
  const appsHidden = () => S.exp.size > 0 && S.expOnly;
  function renderExpiring() {
    if (!expBox) return;
    expBox.querySelectorAll(".exp-kind button").forEach((b) => b.classList.toggle("is-on", S.exp.has(b.dataset.v)));
    const sel = expBox.querySelector("select");
    sel.value = winKey(expWindow());
    expBox.querySelector(".exp-more").hidden = !S.exp.size;
    expBox.querySelector(".exp-only input").checked = !!S.expOnly;
    expBox.querySelectorAll(".exp-key [data-k]").forEach((el) => { el.hidden = !S.exp.has(el.dataset.k); });
    if (!map || !map.getSource("exp")) return;
    if (mapReady) { renderNational(); updateClusterMarkers(); }
    if (S.exp.size && !EXP) { expBox.querySelector(".exp-note").textContent = "Loading HUD properties…"; loadExpiring(); }
    const rows = expRows();
    map.getSource("exp").setData({ type: "FeatureCollection", features: rows.map((e) => ({
      type: "Feature", geometry: { type: "Point", coordinates: [e.lon, e.lat] },
      properties: { hud: e.hud_id, re: e.reapplied ? 1 : 0, k: expHits(e)[0] } })) });
    expShown = rows;
    expCount();
  }
  // The count follows the map: properties inside the current view (and the filters)
  let expShown = [];
  function expCount() {
    if (!expBox || !S.exp.size || !EXP || !mapReady) return;
    const b = map.getBounds();
    const rows = expShown.filter((e) => b.contains([e.lon, e.lat]));
    const units = rows.reduce((t, e) => t + (e.units || 0), 0), re = rows.filter((e) => e.reapplied).length;
    const by = S.exp.size > 1 ? ["15", "30"].map((m) => `Year ${m}: ${rows.filter((e) => expHits(e).includes(m)).length.toLocaleString()}`).join(", ") + "<br>" : "";
    expBox.querySelector(".exp-note").innerHTML = `${rows.length.toLocaleString()} properties on the map, ${units.toLocaleString()} units<br>` + by +
      (re ? `${re.toLocaleString()} already applied for new credits` : "");
  }
  function addExpiringControl() {
    map.addSource("exp", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addLayer({
      id: "exp-points", type: "circle", source: "exp",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 2.6, 8, 4.5, 12, 7],
        "circle-color": ["case", ["==", ["get", "re"], 1], ["match", ["get", "k"], "30", EXP_30, EXP_15], "#ffffff"],
        "circle-stroke-color": ["match", ["get", "k"], "30", EXP_30, EXP_15],
        "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 4, 1.2, 10, 2],
      },
    }, "points");
    expBox = document.createElement("div");
    expBox.className = "maplibregl-ctrl exp-ctrl";
    expBox.innerHTML = `<div class="exp-kind" role="group" aria-label="Show properties reaching Year 15 or Year 30">
        <button type="button" data-v="15" title="End of the 15-year compliance period: investor exit, sale or resyndication">Year 15</button>
        <button type="button" data-v="30" title="End of the 30-year federal minimum extended-use period">Year 30</button></div>
      <div class="exp-more" hidden>
        <label class="exp-row">In <select aria-label="Years">${EXP_WINDOWS.map((w) =>
          `<option value="${winKey(w)}">${w[0]}–${w[1]}${w[2] ? " (passed)" : ""}</option>`).join("")}</select></label>
        <div class="exp-note"></div>
        <label class="exp-only"><input type="checkbox"> Show only these properties</label>
        <div class="exp-key"><span data-k="15"><i class="exp-dot"></i>Year 15</span><span data-k="30"><i class="exp-dot is-30"></i>Year 30</span>
          <span><i class="exp-dot is-re"></i>Filled: already applied again</span></div>
        <div class="exp-fine">Estimated from HUD's placed-in-service year. Many states require more than 30 years of affordability.</div>
      </div>`;
    expBox.querySelector(".exp-kind").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      S.exp.has(b.dataset.v) ? S.exp.delete(b.dataset.v) : S.exp.add(b.dataset.v);
      renderExpiring(); writeHash();
    });
    expBox.querySelector(".exp-only input").addEventListener("change", (e) => { S.expOnly = e.target.checked; renderExpiring(); writeHash(); });
    expBox.querySelector("select").addEventListener("change", (e) => { S.expWin = e.target.value; renderExpiring(); writeHash(); });
    map.addControl({ onAdd: () => expBox, onRemove: () => expBox.remove() }, "top-left");

    const expPop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 8, maxWidth: "280px" });
    const byHud = () => new Map((EXP || []).map((e) => [e.hud_id, e]));
    let HUDIX = null;
    map.on("mouseenter", "exp-points", (ev) => {
      if (!HUDIX || HUDIX.size !== (EXP || []).length) HUDIX = byHud();
      const e = HUDIX.get(ev.features[0].properties.hud);
      if (!e) return;
      map.getCanvas().style.cursor = e.apps.length ? "pointer" : "";
      const title = (t) => t.toLowerCase().replace(/\b[a-z]/g, (m) => m.toUpperCase());
      const re = e.apps.find((l) => l[1] === "r");
      expPop.setLngLat(ev.features[0].geometry.coordinates).setHTML(
        `<div class="pop-name">${esc(title(e.name || "LIHTC property"))}</div>` +
        `<div class="pop-meta">${esc(title(e.address || ""))}${e.city ? ", " + esc(title(e.city)) : ""}, ${e.state}<br>` +
        `Placed in service ${e.pis}${e.units ? `, ${e.units} units` : ""}${e.bond ? ", bond financed" : ""}<br>` +
        ["15", "30"].map((m) => expHits(e).includes(m) ? `<b>Year ${m} ≈ ${e.pis + Number(m)}</b>` : `Year ${m} ≈ ${e.pis + Number(m)}`).join(", ") +
        (re ? `<br>Applied for new credits: ${esc(re[0])}. Click to open.` : e.apps.length ? "<br>Click for its application." : "") +
        `</div>`).addTo(map);
    });
    map.on("mouseleave", "exp-points", () => { map.getCanvas().style.cursor = ""; expPop.remove(); });
    map.on("click", "exp-points", (ev) => {
      if (!HUDIX) HUDIX = byHud();
      const e = HUDIX.get(ev.features[0].properties.hud);
      if (e && e.apps.length) location.href = `property.html?id=${encodeURIComponent(e.apps[0][0])}`;
    });
    renderExpiring();
  }

  // ---------- map ----------
  function toGeoJSON(rows) {
    return {
      type: "FeatureCollection",
      features: rows.filter((r) => r.lat && r.lon).map((r) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [r.lon, r.lat] },
        properties: { id: r.id, name: r.name, status: r.status, credit: r.credit, year: r.year, units: r.total_units || 0,
                      approx: r.coord_approx ? 1 : 0, twin: r.twin ? 1 : 0 },
      })),
    };
  }
  // Bounds of the located applications that pass the filters (falls back to every located one)
  function fitToData() {
    const bb = dataBounds();
    if (mapReady && bb) map.fitBounds(bb, { padding: 40, maxZoom: 12, duration: 600 });
  }
  function dataBounds() {
    // Hawaii (and later Alaska, Puerto Rico) stay outside the default view: pick the state to fly there
    const pts = (filtered.length ? filtered : DATA).filter((r) => r.lat && r.lon && !r.coord_approx && !["HI", "AK", "PR"].includes(r.state));
    if (!pts.length) return null;
    let w = 180, s = 90, e = -180, n = -90;
    for (const r of pts) { w = Math.min(w, r.lon); e = Math.max(e, r.lon); s = Math.min(s, r.lat); n = Math.max(n, r.lat); }
    n = Math.max(n, 48.9);  // Washington's circle likewise clears the top
    e = Math.max(e, -71.0);  // Connecticut's circle (a town centre, so not counted above) clears the right edge
    return [[w, s], [e, n]];
  }
  function initMap() {
    map = new maplibregl.Map({
      container: "map",
      style: CFG.basemapStyle,
      bounds: dataBounds() || CFG.bounds,
      fitBoundsOptions: { padding: 20 },
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.scrollZoom.setWheelZoomRate(1 / 150);  // default 1/450: one wheel notch zooms about three times as far
    map.scrollZoom.setZoomRate(1 / 40);        // trackpads (default 1/100)
    map.on("load", () => {
      Atlas.strongBorders(map);
      Atlas.addSatellite(map, "atlasSatMap", false);  // imagery under the borders, labels and points; off by default
      const is = (s) => ["==", ["get", "status"], s];
      map.addSource("apps", {
        // Clusters only at state level (zoom 8 and out); from metro level in, every application is its own point.
        type: "geojson", data: toGeoJSON(filtered), cluster: true, clusterRadius: 34, clusterMaxZoom: 8,
        clusterProperties: {
          awarded: ["+", ["case", is("Awarded"), 1, 0]],
          notaw: ["+", ["case", ["any", is("Not awarded"), is("Withdrawn")], 1, 0]],
          pend: ["+", ["case", ["any", is("Awarded"), is("Not awarded"), is("Withdrawn")], 0, 1]],
        },
      });
      map.addLayer({
        id: "points", type: "circle", source: "apps", filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, ["case", ["==", ["get", "approx"], 1], 4, 5], 12, ["case", ["==", ["get", "approx"], 1], 5.5, 7]],
          "circle-color": ["match", ["get", "status"], "Awarded", "#3b7f83", "Not awarded", "#7f8ca0", "Withdrawn", "#b9c0cb", "#f29651"],
          "circle-opacity": ["case", ["==", ["get", "approx"], 1], 0.55, 1],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 1.3,
        },
      });
      map.addLayer({
        id: "hot", type: "circle", source: "apps", filter: ["==", ["get", "id"], ""],
        paint: { "circle-radius": 11, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#081937", "circle-stroke-width": 2 },
      });
      addExpiringControl();
      popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10, maxWidth: "260px" });
      map.on("mouseenter", "points", (e) => {
        map.getCanvas().style.cursor = "pointer";
        const p = e.features[0].properties;
        popup.setLngLat(e.features[0].geometry.coordinates)
          .setHTML(`<div class="pop-name">${esc(p.name)}</div><div class="pop-meta">${p.year} ${p.credit}${p.twin ? " twin" : ""}, ${esc(p.status)}${p.units ? ", " + p.units + " units" : ""}${p.approx ? "<br>Approximate location" : ""}</div>`)
          .addTo(map);
        highlightRow(p.id, true);
      });
      map.on("mouseleave", "points", () => { map.getCanvas().style.cursor = ""; popup.remove(); highlightRow(null); });
      map.on("click", "points", (e) => { location.href = `property.html?id=${encodeURIComponent(e.features[0].properties.id)}`; });
      map.on("sourcedata", (e) => { if (e.sourceId === "apps" && e.isSourceLoaded) updateClusterMarkers(); });
      map.on("moveend", () => {
        // Zoomed out past the whole country with a state picked: reset to every state, framed as on first load
        const usZoom = (map.cameraForBounds(CFG.bounds, { padding: 20 }) || {}).zoom;
        if (S.state !== "all" && usZoom && map.getZoom() < usZoom - 0.4) {
          rememberFilters(); S.state = "all"; apply(); map.fitBounds(CFG.bounds, { padding: 20, duration: 600 }); return;
        }
        renderNational(); updateClusterMarkers(); renderList(); expCount(); writeHash();
      });
      mapReady = true;
      renderNational();
      if (S.view) {
        const [lng, lat, z] = S.view.split(",").map(Number);
        if (!isNaN(lng) && !isNaN(lat) && !isNaN(z)) map.jumpTo({ center: [lng, lat], zoom: z });
      }
      renderList();
    });
  }
  // Cluster markers: a donut of the status mix with the count inside, so a group reads as "33 applications,
  // mostly awarded" rather than a bare number. HTML markers are rebuilt from the source's cluster features.
  const markers = {}, markersOnScreen = {};
  const DONUT = [["awarded", "#3b7f83"], ["notaw", "#9aa5b1"], ["pend", "#f29651"]];
  // small: the national view's state markers, kept compact so neighbouring states don't touch
  function donut(p, small) {
    const n = p.point_count;
    const r = small ? (n >= 1000 ? 22 : n >= 300 ? 20 : n >= 100 ? 18 : 16)
      : n >= 1000 ? 30 : n >= 300 ? 27 : n >= 100 ? 24 : n >= 30 ? 20 : n >= 10 ? 17 : 14;
    const r0 = r - (small ? 3.5 : 4.5);
    const w = r * 2;
    let html = `<svg width="${w}" height="${w}" viewBox="0 0 ${w} ${w}" style="display:block">`;
    let a = 0;
    for (const [k, color] of DONUT) {
      const v = p[k] || 0;
      if (!v) continue;
      const a1 = a + v / n;
      html += segment(a, a1 > 0.9999 ? 0.9999 : a1, r, r0, color);
      a = a1;
    }
    html += `<circle cx="${r}" cy="${r}" r="${r0}" fill="#fff"/>
      <text x="${r}" y="${r}" dy="0.36em" text-anchor="middle" font-family="Figtree, Arial, sans-serif" font-size="${small ? (n >= 1000 ? 10.5 : 11) : n >= 1000 ? 12.5 : n >= 100 ? 12 : 11.5}" font-weight="600" fill="#081937">${n}</text></svg>`;
    const el = document.createElement("div");
    el.className = "cluster";
    el.innerHTML = html;
    el.title = `${n} applications: ${p.awarded || 0} awarded, ${p.notaw || 0} not awarded, ${p.pend || 0} applied or pending. Click to zoom in.`;
    return el;
  }
  function segment(start, end, r, r0, color) {
    const a0 = 2 * Math.PI * (start - 0.25), a1 = 2 * Math.PI * (end - 0.25);
    const x0 = Math.cos(a0), y0 = Math.sin(a0), x1 = Math.cos(a1), y1 = Math.sin(a1);
    const large = end - start > 0.5 ? 1 : 0;
    return `<path d="M ${r + r0 * x0} ${r + r0 * y0} L ${r + r * x0} ${r + r * y0} A ${r} ${r} 0 ${large} 1 ${r + r * x1} ${r + r * y1} L ${r + r0 * x1} ${r + r0 * y1} A ${r0} ${r0} 0 ${large} 0 ${r + r0 * x0} ${r + r0 * y0}" fill="${color}"/>`;
  }
  function updateClusterMarkers() {
    if (!map.getSource("apps") || !map.isSourceLoaded("apps")) return;
    if (national() || appsHidden()) { clearClusterMarkers(); return; }
    const seen = {};
    for (const f of map.querySourceFeatures("apps")) {
      const p = f.properties;
      if (!p.cluster) continue;
      const id = p.cluster_id;
      let m = markers[id];
      if (!m) {
        const el = donut(p);
        el.addEventListener("click", () => {
          map.getSource("apps").getClusterExpansionZoom(id).then((z) => map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z, 14) }));
        });
        m = markers[id] = new maplibregl.Marker({ element: el }).setLngLat(f.geometry.coordinates);
      }
      seen[id] = m;
      if (!markersOnScreen[id]) m.addTo(map);
    }
    for (const id in markersOnScreen) if (!seen[id]) markersOnScreen[id].remove();
    for (const id in markersOnScreen) if (!seen[id]) delete markersOnScreen[id];
    Object.assign(markersOnScreen, seen);
  }
  function clearClusterMarkers() {
    for (const id in markersOnScreen) markersOnScreen[id].remove();
    for (const id in markersOnScreen) delete markersOnScreen[id];
    for (const id in markers) delete markers[id];
  }

  function highlight(id) {
    if (!mapReady) return;
    map.setFilter("hot", ["==", ["get", "id"], id || ""]);
  }
  function highlightRow(id, scroll) {
    if (hot) hot.classList.remove("is-hot");
    hot = id ? document.querySelector(`.row[data-id="${CSS.escape(id)}"]`) : null;
    if (hot) { hot.classList.add("is-hot"); if (scroll) hot.scrollIntoView({ block: "nearest" }); }
  }

  // ---------- apply ----------
  function apply() {
    Q = parseQuery(S.q || "");
    renderHint();
    filtered = DATA.filter((r) => matches(r));
    $("#count").textContent = `${filtered.length.toLocaleString()} of ${DATA.length.toLocaleString()} applications`;
    renderRail();
    if (mapReady) { clearClusterMarkers(); map.getSource("apps").setData(toGeoJSON(filtered)); renderNational(); renderExpiring(); }
    renderList();
    writeHash();
  }

  // ---------- wiring ----------
  function wire() {
    $("#credit").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      S.credit = b.dataset.v;
      apply();
    });
    statePick = Atlas.statePicker($("#state"), { states: stateOptions(), value: S.state === "all" ? "" : S.state, onChange: (v) => {
      S.state = v || "all";
      apply();
      // move the map to the state picked (or to everything)
      const bb = dataBounds();
      if (mapReady && bb) map.fitBounds(bb, { padding: 30, duration: 600 });
    } });
    const ci = $("#f-county");
    ci.addEventListener("input", () => countyMenu(ci.value));
    ci.addEventListener("focus", () => countyMenu(ci.value));
    ci.addEventListener("blur", () => setTimeout(() => { $("#county-menu").hidden = true; }, 120));
    ci.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { const first = $("#county-menu .menu-item.is-first"); if (first && !$("#county-menu").hidden) { e.preventDefault(); pickCounty(first.dataset.value); } }
      if (e.key === "Escape") { $("#county-menu").hidden = true; ci.blur(); }
      if (e.key === "Backspace" && !ci.value && S.counties.size) { S.counties.delete([...S.counties].sort().pop()); apply(); }
    });
    const ti = $("#f-city");
    ti.addEventListener("input", () => cityMenu(ti.value));
    ti.addEventListener("focus", () => cityMenu(ti.value));
    ti.addEventListener("blur", () => setTimeout(() => { $("#city-menu").hidden = true; }, 120));
    ti.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { const first = $("#city-menu .menu-item.is-first"); if (first && !$("#city-menu").hidden) { e.preventDefault(); pickCity(first.dataset.value); } }
      if (e.key === "Escape") { $("#city-menu").hidden = true; ti.blur(); }
      if (e.key === "Backspace" && !ti.value && S.cities.size) { S.cities.delete([...S.cities].sort().pop()); apply(); }
    });
    const di = $("#f-dev");
    di.addEventListener("input", () => devMenu(di.value));
    di.addEventListener("focus", () => devMenu(di.value));
    di.addEventListener("blur", () => setTimeout(() => { $("#dev-menu").hidden = true; }, 120));
    di.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { const first = $("#dev-menu .menu-item.is-first"); if (first && !$("#dev-menu").hidden) { e.preventDefault(); pickDev(first.dataset.key); } }
      if (e.key === "Escape") { $("#dev-menu").hidden = true; di.blur(); }
    });
    let t;
    $("#q").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => { S.q = e.target.value.trim(); apply(); }, 120); });
    $("#q").addEventListener("blur", () => setTimeout(() => { $("#q-hint").hidden = true; promoteQuery(); }, 150));
    $("#q").addEventListener("focus", renderHint);
    $("#q").addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.target.value = ""; S.q = ""; apply(); }
      if (e.key === "Enter") { e.preventDefault(); clearTimeout(t); S.q = e.target.value.trim(); promoteQuery(); }
    });
    $("#restore").addEventListener("click", restoreFilters);
    $("#clear").addEventListener("click", () => {
      rememberFilters();
      S.state = "all"; S.credit = "all"; S.status.clear(); S.year.clear(); S.tenancy.clear(); S.construction.clear(); S.depth.clear(); S.s8.clear();
      S.counties.clear(); S.cities.clear(); S.developers.clear(); S.q = ""; $("#q").value = ""; $("#f-county").value = ""; $("#f-city").value = ""; $("#f-dev").value = "";
      apply();
    });
    $("#sort").addEventListener("change", (e) => { S.sort = e.target.value; renderList(); writeHash(); });
    $("#dl").addEventListener("click", () => {
      // every application matching the filters (not only those in the map view), in the list's sort order
      Measures.download(`lihtc-applications-${new Date().toISOString().slice(0, 10)}`, sortRows(filtered.slice()));
    });
    $("#btn-filters").addEventListener("click", (e) => {
      const open = $("#filters").classList.toggle("is-open");
      e.currentTarget.setAttribute("aria-expanded", open);
      e.currentTarget.textContent = open ? "Done" : "Filters";
    });
    document.querySelectorAll(".view-switch button").forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll(".view-switch button").forEach((x) => x.classList.toggle("is-on", x === b));
      document.body.classList.toggle("view-map", b.dataset.view === "map");
      if (mapReady) map.resize();
      renderList();
    }));
    let rt;
    window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(renderList, 150); });
  }

  // ---------- boot ----------
  readHash();
  wire();
  if (!Atlas.boot()) return;  // signed out: the sign-in card covers the page
  Atlas.fetchAll(CFG.dataFiles)
    .then((rows) => {
      DATA = rows;
      BYID = new Map(DATA.map((r) => [r.id, r]));
      for (const r of DATA) {
        r._blob = searchBlob(r); r._devkey = Atlas.devKey(Atlas.developerOf(r));
        if (r.county && !CLABEL.has(r.county)) CLABEL.set(r.county, `${Atlas.placeName(r)}, ${r.state}`);
        const city = String(r.city || "").replace(/\s+/g, " ").trim();
        r._city = city ? `${city.toLowerCase()}|${r.state}` : "";
        if (r._city) {
          // label: the agency's spelling, title-cased when it was written in capitals
          const nice = city === city.toUpperCase() ? city.toLowerCase().replace(/\b[a-z]/g, (m) => m.toUpperCase()) : city;
          const had = CITYLABEL.get(r._city);
          if (!had || (had === had.toUpperCase() && nice !== nice.toUpperCase())) CITYLABEL.set(r._city, `${nice}, ${r.state}`);
        }
      }
      DEVS = Atlas.developers(DATA);
      COUNTIES = [...new Set(DATA.map((r) => r.county).filter(Boolean))].sort((a, b) => b.length - a.length);
      apply();
      initMap();
    })
    .catch((err) => {
      if (err.message === "Sign-in required") return;
      $("#list").innerHTML = `<li class="list-empty">Could not load the data (${esc(err.message)}). Reload, or sign out and back in.</li>`;
    });
})();
