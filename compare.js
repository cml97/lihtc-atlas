/* Compare up to four applications side by side: compare.html?ids=GA-2024-565,VA-2026-C-56 */
(function () {
  const CFG = window.ATLAS_CONFIG, M = Measures;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const money = (v) => (v == null || isNaN(v) ? null : "$" + Math.round(v).toLocaleString());
  const int = (v) => (v == null || isNaN(v) ? null : Math.round(v).toLocaleString());
  const MAX = 4;
  let ALL = [], IDS = [];
  const DETAIL = {};  // full records (loans, uses) for the deals on screen
  const dealOf = (id) => DETAIL[id] || ALL.find((r) => r.id === id);
  function load() {
    const need = IDS.filter((id) => !DETAIL[id] && ALL.some((r) => r.id === id));
    return Promise.all(need.map((id) => Atlas.fetchDetail(ALL.find((r) => r.id === id)).then((d) => { DETAIL[id] = d; }, () => {}))).then(render);
  }

  const readIds = () => (new URLSearchParams(location.search).get("ids") || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, MAX);
  const setIds = (ids) => { IDS = ids.slice(0, MAX); history.replaceState(null, "", "compare.html?ids=" + IDS.map(encodeURIComponent).join(",")); load(); };
  const meas = (key) => (r) => { const m = M.byKey[key], v = M.value(m, r); return v == null ? null : M.fmt[m.fmt](v); };
  const loans = (r) => (r.perm_sources || []).filter((s) => /^perm/.test(s.type || "") && s.amount)
    .map((s) => `${s.lender || "Loan"} ${money(s.amount)}${typeof s.rate === "number" ? ` at ${(s.rate * 100).toFixed(2)}%` : ""}`).join("; ") || null;
  const inc = (r) => {
    const lv = r.income_levels || (r.unit_mix ? Object.entries(r.unit_mix).reduce((a, [k, n]) => { const t = k.split("|")[0]; a[t] = (a[t] || 0) + n; return a; }, {}) : null);
    return lv ? Object.entries(lv).sort((a, b) => parseFloat(a[0]) - parseFloat(b[0])).map(([k, n]) => `${k === "Mkt" ? "market" : k + "%"}: ${n}`).join(", ") : null;
  };
  const SECTIONS = [
    ["The deal", [
      ["Place", (r) => [r.city, Atlas.placeName(r), r.state].filter(Boolean).join(", ")],
      ["Round", (r) => `${r.year} ${r.credit}${r.program && r.state === "OH" && r.credit === "4%" ? `, ${r.program.replace(/^4% /, "")}` : ""}`],
      ["Status", (r) => (r.status === "Pending / unknown" ? "Pending" : r.status)],
      ["Developer", (r) => Atlas.developerOf(r)],
      ["Equity investor", (r) => r.equity_investor],
      ["General contractor", (r) => r.general_contractor],
      ["Units", (r) => int(r.total_units)],
      ["Tenancy", (r) => r.tenancy_norm], ["Construction", (r) => r.construction_norm],
      ["Income levels", inc],
      ["HAP contract (PBS8)", (r) => (r.section8 ? `${r.section8.name}, ${r.section8.contract_units} units` : null)],
    ]],
    ["Credits", [
      ["Credits requested (annual)", (r) => money(r.credits_requested)], ["Credits awarded (annual)", (r) => money(r.credits_awarded)],
      ["Credits per unit", meas("credits_unit")], ["Federal credit price", meas("price")],
    ]],
    ["Development cost", [
      ["Total development cost", (r) => money(r.tdc)], ["TDC per unit", meas("tdc_unit")],
      ["Base hard costs per unit", meas("base_hard_unit")], ["Total hard costs per unit", meas("hard_unit")],
      ["Acquisition per unit", meas("acq_unit")], ["Developer fee", (r) => money(r.developer_fee)],
      ["Developer fee, share of TDC", meas("devfee_pct")], ["Deferred share of fee", meas("ddf_pct")],
    ]],
    ["Operations", [
      ["Gross rent per unit per month", meas("rent_unit")], ["Operating expenses per unit", meas("opex_unit")],
      ["NOI per unit", meas("noi_unit")], ["Debt coverage, year 1", meas("dcr")],
    ]],
    ["Financing", [
      ["Federal equity, share of TDC", meas("equity_share")], ["Permanent debt, share of TDC", meas("debt_share")],
      ["Permanent loans", loans],
    ]],
  ];

  function render() {
    const deals = IDS.map(dealOf).filter(Boolean);
    const options = ALL.filter((r) => !IDS.includes(r.id)).sort((a, b) => b.year - a.year || (a.name || "").localeCompare(b.name || ""))
      .map((r) => `<option value="${esc(r.name)} (${r.year} ${r.credit}, ${r.state})" data-id="${esc(r.id)}"></option>`).join("");
    let html = `<div class="bench-head"><div><h1>Compare</h1><p class="bench-sub">Up to ${MAX} applications side by side. Figures as submitted.</p></div>
      ${deals.length ? '<button type="button" class="btn" id="cmp-dl">Download (Excel)</button>' : ""}</div>
      ${deals.length < MAX ? `<div class="cmp-add"><label class="flabel" for="cmp-q">Add a deal</label><input id="cmp-q" list="cmp-list" type="text" placeholder="Type a name" autocomplete="off"><datalist id="cmp-list">${options}</datalist></div>` : ""}`;
    if (!deals.length) {
      $("#cmp").innerHTML = html + `<p class="list-empty">No deals chosen yet. Add one above, or use "Compare selected" in a property's comparable deals.</p>`;
      wire();
      return;
    }
    const head = `<tr><th></th>${deals.map((r) => `<th class="cmp-deal"><a href="property.html?id=${encodeURIComponent(r.id)}">${esc(r.name)}</a>
      <button type="button" class="btn btn-link cmp-rm" data-rm="${esc(r.id)}" aria-label="Remove ${esc(r.name)}">Remove</button></th>`).join("")}</tr>`;
    const body = SECTIONS.map(([title, rows]) => `<tr class="cmp-sec"><th colspan="${deals.length + 1}">${esc(title)}</th></tr>` +
      rows.map(([label, get]) => {
        const vals = deals.map((r) => get(r));
        if (vals.every((v) => v == null || v === "")) return "";
        return `<tr><th scope="row">${esc(label)}</th>${vals.map((v) => `<td>${v == null || v === "" ? '<span class="muted">·</span>' : esc(v)}</td>`).join("")}</tr>`;
      }).join("")).join("");
    html += `<div class="bench-scroll"><table class="t cmp-t"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
    $("#cmp").innerHTML = html;
    wire();
  }
  function wire() {
    const q = $("#cmp-q");
    if (q) q.addEventListener("change", () => {
      const opt = [...document.querySelectorAll("#cmp-list option")].find((o) => o.value === q.value);
      if (opt) setIds(IDS.concat(opt.dataset.id));
    });
    document.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => setIds(IDS.filter((i) => i !== b.dataset.rm))));
    const dl = $("#cmp-dl");
    if (dl) dl.addEventListener("click", () => {
      const deals = IDS.map(dealOf).filter(Boolean);
      // one row per measure, one column per deal, as on screen
      const cols = [["Measure", (row) => row.label]].concat(deals.map((r, i) => [r.name, (row) => row.vals[i]]));
      const rows = [];
      for (const [, list] of SECTIONS) for (const [label, get] of list) rows.push({ label, vals: deals.map((r) => get(r)) });
      M.download("compare-" + deals.map((r) => r.name).join("-vs-"), rows, cols);
    });
  }
  try { const h = sessionStorage.getItem("atlasHash"); if (h) $("#nav-map").href = "index.html" + h; } catch (e) {}
  IDS = readIds();
  if (!Atlas.boot()) return;
  Atlas.fetchAll(CFG.dataFiles)
    .then((rows) => { ALL = rows; return load(); })
    .catch((err) => { if (err.message !== "Sign-in required") $("#cmp").innerHTML = `<p class="list-empty">Could not load the data (${esc(err.message)}).</p>`; });
})();
