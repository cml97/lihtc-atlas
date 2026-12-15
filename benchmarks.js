/* Benchmarks: averages, medians and ranges of application figures for any slice of deals (state, credit, status,
   year, tenancy, construction), optionally side by side by one of those. Figures are as submitted by applicants. */
(function () {
  const CFG = window.ATLAS_CONFIG;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---- per-deal measures --------------------------------------------------------------------------------------
  const n = (v) => (typeof v === "number" && isFinite(v) ? v : v != null && v !== "" && isFinite(+v) ? +v : null);
  const per = (a, b) => (n(a) != null && n(b) ? n(a) / n(b) : null);
  const permDebt = (r) => (r.perm_sources || []).filter((s) => /^perm/.test(s.type || "")).reduce((a, s) => a + (n(s.amount) || 0), 0) || null;
  const fedEquity = (r) => (r.perm_sources || []).filter((s) => s.type === "fed_equity").reduce((a, s) => a + (n(s.amount) || 0), 0) || null;
  const units = (r) => n(r.total_units);
  const fmt = {
    money: (v) => "$" + Math.round(v).toLocaleString(),
    price: (v) => "$" + v.toFixed(3).replace(/0$/, ""),
    pct: (v) => (v * 100).toFixed(1) + "%",
    ratio: (v) => v.toFixed(2),
    int: (v) => Math.round(v).toLocaleString(),
  };
  // [key, label, getter, format, plausible range (values outside are typos or extraction misses and are left out), note]
  const METRICS = [
    ["tdc_unit", "Total development cost per unit", (r) => per(r.tdc, units(r)), "money", [20000, 1500000]],
    ["base_hard_unit", "Base hard costs per unit", (r) => n(r.base_hard_cost_per_unit), "money", [1000, 900000],
      "the buildings only: new or rehab structures, before site work, contingency and contractor fees (Ohio: hard construction, contractor fees included)"],
    ["hard_unit", "Total hard costs per unit", (r) => n(r.hard_cost_per_unit), "money", [2000, 1000000], "construction contract: structures, site work, contractor fees"],
    ["acq_unit", "Acquisition per unit", (r) => per((r.uses || {}).sub_acquisition ?? (r.uses || {}).acquisition, units(r)), "money", [1, 800000], "land and buildings"],
    ["devfee_pct", "Developer fee, share of TDC", (r) => per(r.developer_fee, r.tdc), "pct", [0.01, 0.3]],
    ["ddf_pct", "Deferred developer fee, share of fee", (r) => (r.ddf_detail && n(r.ddf_detail.amount) && n(r.developer_fee) ? n(r.ddf_detail.amount) / n(r.developer_fee) : null), "pct", [0.001, 1.2]],
    ["credits_unit", "Annual credits requested per unit", (r) => per(r.credits_requested, units(r)), "money", [500, 60000]],
    ["price", "Federal credit price", (r) => (r.state === "VA" ? n(r.equity_price) : n(r.equity_price_federal) ?? n(r.equity_price)), "price", [0.5, 1.2], "equity per $1 of federal credit"],
    ["equity_share", "Federal credit equity, share of TDC", (r) => per(fedEquity(r), r.tdc), "pct", [0.05, 0.95]],
    ["debt_share", "Permanent debt, share of TDC", (r) => per(permDebt(r), r.tdc), "pct", [0.001, 0.95]],
    ["rent_unit", "Gross rent per unit per month", (r) => per(r.gross_rent_annual, units(r) ? units(r) * 12 : null), "money", [150, 6000]],
    ["opex_unit", "Operating expenses per unit per year", (r) => per(r.opex_total, units(r)), "money", [2000, 30000], "including replacement reserves"],
    ["noi_unit", "Net operating income per unit per year", (r) => per(r.noi, units(r)), "money", [-5000, 40000]],
    ["dcr", "Debt coverage, year 1", (r) => n(r.dcr), "ratio", [0.5, 5]],
    ["units", "Units per deal", (r) => units(r), "int", [1, 2000]],
  ];

  // ---- state -------------------------------------------------------------------------------------------------
  const S = { state: "", credit: "all", status: new Set(), year: new Set(), tenancy: new Set(), construction: new Set(), compare: "" };
  const OPEN = new Set();  // measures whose deals are shown
  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    S.state = p.get("state") || "";
    S.credit = p.get("credit") || "all";
    for (const k of ["status", "year", "tenancy", "construction"]) S[k] = new Set((p.get(k) || "").split("|").filter(Boolean).map((v) => (k === "year" ? +v : v)));
    S.compare = p.get("compare") || "";
  }
  function hashOf(forMap) {
    const p = new URLSearchParams();
    if (S.state) p.set("state", S.state);
    if (S.credit !== "all") p.set("credit", S.credit);
    for (const k of ["status", "year", "tenancy", "construction"]) {
      if (!S[k].size) continue;
      let vals = [...S[k]];
      if (forMap && k === "status") vals = vals.map((v) => (v === "Pending" ? "Pending / unknown" : v));  // the map's own label
      p.set(k, vals.join("|"));
    }
    if (!forMap && S.compare) p.set("compare", S.compare);
    if (forMap) p.set("depth", "full");
    return p.toString();
  }

  let DATA = [];
  const full = (r) => r.data_depth && r.data_depth.startsWith("Full");
  const statusOf = (r) => (r.status === "Pending / unknown" ? "Pending" : r.status);
  const DIM = {
    state: (r) => r.state, credit: (r) => r.credit, status: statusOf, year: (r) => r.year,
    tenancy: (r) => r.tenancy_norm || "Not stated", construction: (r) => r.construction_norm || "Not stated",
  };
  function matches(r, skip) {
    if (!full(r)) return false;
    if (skip !== "state" && S.state && r.state !== S.state) return false;
    if (skip !== "credit" && S.credit !== "all" && r.credit !== S.credit) return false;
    for (const k of ["status", "year", "tenancy", "construction"]) if (skip !== k && S[k].size && !S[k].has(DIM[k](r))) return false;
    return true;
  }

  // ---- stats -------------------------------------------------------------------------------------------------
  function quantile(sorted, q) {
    if (!sorted.length) return null;
    const i = (sorted.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
  }
  function stats(rows, m) {
    const [, , get, , range] = m;
    const vals = [];
    let dropped = 0;
    for (const r of rows) {
      const v = get(r);
      if (v == null) continue;
      if (v < range[0] || v > range[1]) { dropped++; continue; }
      vals.push(v);
    }
    vals.sort((a, b) => a - b);
    if (!vals.length) return { n: 0, dropped };
    return { n: vals.length, dropped, mean: vals.reduce((a, b) => a + b, 0) / vals.length, median: quantile(vals, 0.5),
             p25: quantile(vals, 0.25), p75: quantile(vals, 0.75), min: vals[0], max: vals[vals.length - 1] };
  }

  // ---- filter bar ----------------------------------------------------------------------------------------------
  function chips(el, key, values, label) {
    el.innerHTML = "";
    for (const v of values) {
      const cnt = DATA.filter((r) => matches(r, key) && DIM[key](r) === v).length;
      const on = S[key].has(v);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (on ? " is-on" : "") + (!cnt && !on ? " is-zero" : "");
      b.setAttribute("aria-pressed", on);
      b.innerHTML = `${esc(label ? label(v) : v)} <span class="n">${cnt.toLocaleString()}</span>`;
      b.addEventListener("click", () => { on ? S[key].delete(v) : S[key].add(v); render(); });
      el.appendChild(b);
    }
  }
  const uniq = (f) => [...new Set(DATA.filter(full).map(f))];
  function renderBar() {
    const st = $("#b-state");
    const states = uniq((r) => r.state).sort();
    st.innerHTML = [["", "All"]].concat(states.map((s) => [s, (CFG.states[s] || {}).name || s]))
      .map(([v, l]) => `<button type="button" data-v="${v}" class="${S.state === v ? "is-on" : ""}">${esc(l)}${v ? ` <span class="n">${DATA.filter((r) => matches(r, "state") && r.state === v).length}</span>` : ""}</button>`).join("");
    $("#b-credit").querySelectorAll("button").forEach((b) => b.classList.toggle("is-on", b.dataset.v === S.credit));
    chips($("#b-status"), "status", ["Awarded", "Not awarded", "Applied", "Pending", "Withdrawn"].filter((v) => uniq(statusOf).includes(v)));
    chips($("#b-year"), "year", uniq((r) => r.year).sort());
    chips($("#b-tenancy"), "tenancy", ["Family", "Senior", "Supportive", "Family (inferred)"].filter((v) => uniq(DIM.tenancy).includes(v)));
    chips($("#b-construction"), "construction", ["New construction", "Rehab / preservation", "Adaptive reuse", "Mixed"].filter((v) => uniq(DIM.construction).includes(v)),
      (v) => (v === "Rehab / preservation" ? "Rehab" : v));
    $("#b-compare").value = S.compare;
    const active = S.state || S.credit !== "all" || S.status.size || S.year.size || S.tenancy.size || S.construction.size || S.compare;
    $("#b-clear").classList.toggle("is-active", !!active);
  }

  // ---- table ---------------------------------------------------------------------------------------------------
  function describe() {
    const bits = [];
    bits.push(S.state ? (CFG.states[S.state] || {}).name || S.state : "All states");
    if (S.credit !== "all") bits.push(S.credit);
    for (const k of ["status", "tenancy", "construction"]) if (S[k].size) bits.push([...S[k]].join(" or ").toLowerCase());
    if (S.year.size) bits.push([...S.year].sort().join(", "));
    return bits.join(", ");
  }
  function strip(s, lo, hi) {
    // one-hue range strip: the middle half as a bar, the median as a tick, on a scale shared by the column
    if (!s.n || hi <= lo) return "";
    const x = (v) => (100 * (v - lo)) / (hi - lo);
    const a = Math.max(0, x(s.p25)), b = Math.min(100, x(s.p75)), m = x(s.median);
    return `<span class="strip" aria-hidden="true"><i class="strip-iqr" style="left:${a.toFixed(1)}%;width:${Math.max(1.5, b - a).toFixed(1)}%"></i><i class="strip-med" style="left:${m.toFixed(1)}%"></i></span>`;
  }
  // The deals behind one measure, highest first, each linking to its property page
  function detail(m, rows, cols, groupLabel) {
    const [, , get, fk, range] = m, f = fmt[fk];
    const items = rows.map((r) => ({ r, v: get(r) })).filter((x) => x.v != null).sort((a, b) => b.v - a.v);
    if (!items.length) return `<tr class="mdetail"><td colspan="${cols}"><p class="muted">No deals report this.</p></td></tr>`;
    const body = items.map(({ r, v }) => {
      const out = v < range[0] || v > range[1];
      const place = [r.city, r.state].filter(Boolean).join(", ");
      return `<tr${out ? ' class="is-out"' : ""}><td><a href="property.html?id=${encodeURIComponent(r.id)}">${esc(r.name)}</a></td><td>${esc(place)}</td>
        <td class="n">${r.year} ${esc(r.credit)}</td><td>${esc(statusOf(r))}</td><td>${esc(r.construction_norm === "Rehab / preservation" ? "Rehab" : r.construction_norm || "")}</td>
        ${groupLabel ? `<td>${esc(groupLabel(r))}</td>` : ""}<td class="n">${f(v)}${out ? ' <small title="Outside the plausible range; left out of the figures above">left out</small>' : ""}</td></tr>`;
    }).join("");
    return `<tr class="mdetail"><td colspan="${cols}"><div class="mdetail-box"><table class="t mdetail-t">
      <thead><tr><th>Property</th><th>Place</th><th class="n">Round</th><th>Status</th><th>Construction</th>${groupLabel ? "<th>Group</th>" : ""}<th class="n">${esc(m[1])}</th></tr></thead>
      <tbody>${body}</tbody></table></div></td></tr>`;
  }
  function render() {
    renderBar();
    history.replaceState(null, "", "#" + hashOf(false));
    const rows = DATA.filter((r) => matches(r));
    $("#count").textContent = `${rows.length.toLocaleString()} applications with full figures`;
    const mapLink = `index.html#${hashOf(true)}`;
    let html = `<div class="bench-head"><div><h1>Benchmarks</h1><p class="bench-sub">${esc(describe())}: <b>${rows.length.toLocaleString()}</b> applications with full figures.
      <a href="${mapLink}">Show them on the map</a></p></div></div>`;
    if (!rows.length) {
      $("#bench").innerHTML = html + `<p class="list-empty">No applications with full figures match these filters.</p>`;
      return;
    }
    if (!S.compare) {
      const body = METRICS.map((m) => {
        const s = stats(rows, m), f = fmt[m[3]];
        const open = OPEN.has(m[0]), tr = `<tr class="mrow${open ? " is-open" : ""}" data-m="${m[0]}" tabindex="0" aria-expanded="${open}" title="Click to see the deals">`;
        if (!s.n) return `${tr}<th scope="row">${esc(m[1])}${m[5] ? `<small>${esc(m[5])}</small>` : ""}</th><td class="n muted" colspan="4">No figures</td></tr>`;
        const tip = `Middle half ${f(s.p25)} to ${f(s.p75)}; full range ${f(s.min)} to ${f(s.max)}`;
        return `${tr}<th scope="row">${esc(m[1])}${m[5] ? `<small>${esc(m[5])}</small>` : ""}</th>
          <td class="n big">${f(s.mean)}</td><td class="n">${f(s.median)}</td>
          <td class="range" title="${esc(tip)}"><span class="range-txt">${f(s.p25)} to ${f(s.p75)}</span>${strip(s, s.min, s.max)}</td>
          <td class="n muted">${s.n}${s.dropped ? `<small title="Left out as implausible (likely a typo or an extraction miss)">${s.dropped} left out</small>` : ""}</td></tr>` + (open ? detail(m, rows, 5) : "");
      }).join("");
      html += `<table class="t bench-t"><thead><tr><th>Measure</th><th class="n">Average</th><th class="n">Median</th><th>Middle half of deals</th><th class="n">Deals</th></tr></thead><tbody>${body}</tbody></table>`;
    } else {
      const key = S.compare, get = DIM[key];
      const order = { credit: ["4%", "9%"], status: ["Awarded", "Not awarded", "Applied", "Pending", "Withdrawn"],
        tenancy: ["Family", "Senior", "Supportive", "Family (inferred)", "Not stated"],
        construction: ["New construction", "Rehab / preservation", "Adaptive reuse", "Mixed", "Not stated"] }[key];
      let groups = [...new Set(rows.map(get))];
      groups.sort((a, b) => (order ? order.indexOf(a) - order.indexOf(b) : String(a).localeCompare(String(b))));
      const by = new Map(groups.map((g) => [g, rows.filter((r) => get(r) === g)]));
      const glabel = (g) => (key === "state" ? (CFG.states[g] || {}).name || g : key === "construction" && g === "Rehab / preservation" ? "Rehab" : g);
      const head = groups.map((g) => `<th class="n">${esc(glabel(g))}<small>${by.get(g).length} deals</small></th>`).join("");
      const body = METRICS.map((m) => {
        const f = fmt[m[3]];
        const cells = groups.map((g) => {
          const s = stats(by.get(g), m);
          return s.n ? `<td class="n" title="${esc(`Median ${f(s.median)}; middle half ${f(s.p25)} to ${f(s.p75)}; ${s.n} deals`)}"><span class="big">${f(s.mean)}</span><small>median ${f(s.median)}, n ${s.n}</small></td>`
            : `<td class="n muted">No figures</td>`;
        }).join("");
        const open = OPEN.has(m[0]);
        return `<tr class="mrow${open ? " is-open" : ""}" data-m="${m[0]}" tabindex="0" aria-expanded="${open}" title="Click to see the deals"><th scope="row">${esc(m[1])}${m[5] ? `<small>${esc(m[5])}</small>` : ""}</th>${cells}</tr>` +
          (open ? detail(m, rows, groups.length + 1, (r) => glabel(get(r))) : "");
      }).join("");
      html += `<div class="bench-scroll"><table class="t bench-t bench-cmp"><thead><tr><th>Measure <small>average, with median and number of deals</small></th>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
    }
    html += `<p class="bench-note">Figures are as submitted in each application to ${S.state ? esc((CFG.states[S.state] || {}).agency || "the state agency") : "the state agency (Georgia DCA, OHFA or Virginia Housing)"}, not underwritten or final.
      Each measure counts only the applications that report it, so the number of deals differs by row; values outside a plausible range
      (usually a typo or a misread scan) are left out and counted. Credit price is the federal price in every state. Ohio's figures come from OHFA's proposal summaries,
      and its base hard costs include the contractor's fees (the summary does not split them out). Medians resist outliers better than averages when a slice has few deals.</p>`;
    $("#bench").innerHTML = html;
  }

  // ---- wiring --------------------------------------------------------------------------------------------------
  $("#b-state").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { S.state = b.dataset.v; render(); } });
  $("#b-credit").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { S.credit = b.dataset.v; render(); } });
  $("#b-compare").addEventListener("change", (e) => { S.compare = e.target.value; render(); });
  // click (or Enter on) a measure to list its deals; click again to close
  const toggle = (tr) => { const k = tr.dataset.m; OPEN.has(k) ? OPEN.delete(k) : OPEN.add(k); render(); const again = document.querySelector(`tr.mrow[data-m="${k}"]`); if (again) again.focus({ preventScroll: true }); };
  $("#bench").addEventListener("click", (e) => { if (e.target.closest("a")) return; const tr = e.target.closest("tr.mrow"); if (tr) toggle(tr); });
  $("#bench").addEventListener("keydown", (e) => { const tr = e.target.closest("tr.mrow"); if (tr && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); toggle(tr); } });
  $("#b-clear").addEventListener("click", () => {
    S.state = ""; S.credit = "all"; S.compare = "";
    for (const k of ["status", "year", "tenancy", "construction"]) S[k].clear();
    render();
  });
  try { const h = sessionStorage.getItem("atlasHash"); if (h) $("#nav-map").href = "index.html" + h; } catch (e) {}  // back to the map as left
  readHash();
  if (!Atlas.boot()) return;
  Atlas.fetchAll(CFG.dataFiles)
    .then((rows) => {
      DATA = rows;
      render();
      addEventListener("hashchange", () => { readHash(); render(); });  // a pasted or edited link applies at once
    })
    .catch((err) => { if (err.message !== "Sign-in required") $("#bench").innerHTML = `<p class="list-empty">Could not load the data (${esc(err.message)}).</p>`; });
})();
