/* Shared per-deal measures, formats and spreadsheet export, used by Benchmarks, comps, the compare page and the
   downloads, so every page computes a figure the same way. Figures are as submitted by applicants. */
window.Measures = (function () {
  const n = (v) => (typeof v === "number" && isFinite(v) ? v : v != null && v !== "" && isFinite(+v) ? +v : null);
  const per = (a, b) => (n(a) != null && n(b) ? n(a) / n(b) : null);
  // index records (data/index/) carry these totals precomputed (m_*); full records compute them from their parts
  const permDebt = (r) => (r.perm_sources ? r.perm_sources.filter((s) => /^perm/.test(s.type || "") && s.type !== "perm_state" && s.type !== "perm_local").reduce((a, s) => a + (n(s.amount) || 0), 0) || null : n(r.m_perm_debt));
  const fedEquity = (r) => (r.perm_sources ? r.perm_sources.filter((s) => s.type === "fed_equity").reduce((a, s) => a + (n(s.amount) || 0), 0) || null : n(r.m_fed_equity));
  const acq = (r) => (r.uses ? n(r.uses.sub_acquisition ?? r.uses.acquisition) : n(r.m_acq));
  const ddf = (r) => (r.ddf_detail ? n(r.ddf_detail.amount) : n(r.m_ddf));
  const units = (r) => n(r.total_units);
  // state and local soft loans (Florida's SAIL, ELI, HOME, RRLP, local seconds), typed perm_state / perm_local
  const softLoans = (r) => (r.perm_sources ? r.perm_sources.filter((x) => x.type === "perm_state" || x.type === "perm_local").reduce((a, x) => a + (n(x.amount) || 0), 0) || null : n(r.m_soft));
  const fmt = {
    money: (v) => "$" + Math.round(v).toLocaleString(),
    price: (v) => "$" + v.toFixed(3).replace(/0$/, ""),
    pct: (v) => (v * 100).toFixed(1) + "%",
    ratio: (v) => v.toFixed(2),
    int: (v) => Math.round(v).toLocaleString(),
  };
  /* key, label, getter, format, plausible range (values outside are typos or extraction misses), note,
     states where the measure is defined differently (flagged when states are mixed) */
  const list = [
    { key: "tdc_unit", label: "Total development cost per unit", get: (r) => per(r.tdc, units(r)), fmt: "money", range: [20000, 1500000] },
    { key: "base_hard_unit", label: "Base hard costs per unit", get: (r) => n(r.base_hard_cost_per_unit), fmt: "money", range: [1000, 900000],
      note: "the buildings only: new or rehab structures, before site work, contingency and contractor fees",
      differs: { OH: "Ohio's summary gives hard construction with contractor fees included" } },
    { key: "hard_unit", label: "Total hard costs per unit", get: (r) => n(r.hard_cost_per_unit), fmt: "money", range: [2000, 1000000],
      note: "construction contract: structures, site work, contractor fees",
      differs: { OH: "Ohio: hard construction plus site development; contingency sits elsewhere in the summary" } },
    { key: "acq_unit", label: "Acquisition per unit", get: (r) => per(acq(r), units(r)), fmt: "money", range: [1, 800000], note: "land and buildings" },
    { key: "devfee_pct", label: "Developer fee, share of TDC", get: (r) => per(r.developer_fee, r.tdc), fmt: "pct", range: [0.01, 0.3] },
    { key: "ddf_pct", label: "Deferred developer fee, share of fee", get: (r) => (ddf(r) && n(r.developer_fee) ? ddf(r) / n(r.developer_fee) : null), fmt: "pct", range: [0.001, 1.2] },
    { key: "credits_unit", label: "Annual credits requested per unit", get: (r) => (r.additional_credit ? null : per(r.credits_requested, units(r))), fmt: "money", range: [500, 60000] },  // Michigan's 2022 top-up rounds ask only for the extra credit
    { key: "price", label: "Federal credit price", get: (r) => (r.state === "GA" ? n(r.equity_price_federal) ?? n(r.equity_price) : n(r.equity_price)), fmt: "price", range: [0.5, 1.2], note: "equity per $1 of federal credit" },
    { key: "equity_share", label: "Federal credit equity, share of TDC", get: (r) => per(fedEquity(r), r.tdc), fmt: "pct", range: [0.05, 0.95] },
    { key: "debt_share", label: "Permanent debt, share of TDC", get: (r) => per(permDebt(r), r.tdc), fmt: "pct", range: [0.001, 0.95] ,
      differs: { FL: "Florida: mortgages and bonds only; its state and local soft loans (SAIL, ELI) are a separate measure" } },
    { key: "soft_share", label: "State and local soft loans, share of TDC", get: (r) => per(softLoans(r), r.tdc), fmt: "pct", range: [0.001, 0.95],
      note: "SAIL, ELI, HOME, RRLP and local loans, where the application sorts them out (Florida); elsewhere they sit in permanent debt" },
    { key: "sail_unit", label: "SAIL and ELI requested per unit", get: (r) => per((n(r.sail_request) || 0) + (n(r.eli_request) || 0) || null, units(r)), fmt: "money", range: [500, 500000],
      note: "Florida's state loans, as requested on Florida Housing's lists" },
    { key: "rent_unit", label: "Gross rent per unit per month", get: (r) => per(r.gross_rent_annual, units(r) ? units(r) * 12 : null), fmt: "money", range: [150, 6000] },
    { key: "opex_unit", label: "Operating expenses per unit per year", get: (r) => per(r.opex_total, units(r)), fmt: "money", range: [2000, 30000], note: "including replacement reserves" },
    { key: "noi_unit", label: "Net operating income per unit per year", get: (r) => per(r.noi, units(r)), fmt: "money", range: [-5000, 40000] },
    { key: "dcr", label: "Debt coverage, year 1", get: (r) => n(r.dcr), fmt: "ratio", range: [0.5, 5] },
    { key: "units", label: "Units per deal", get: (r) => units(r), fmt: "int", range: [1, 2000] },
  ];
  const byKey = Object.fromEntries(list.map((m) => [m.key, m]));
  /** The measure's value for a deal, or null when it is missing or outside the plausible range */
  function value(m, r) {
    const v = m.get(r);
    return v == null || v < m.range[0] || v > m.range[1] ? null : v;
  }
  const full = (r) => !!(r.data_depth && (r.data_depth.startsWith("Full") || /proposal summary/i.test(r.data_depth)));

  /* ---- spreadsheet export: CSV with a byte-order mark so Excel opens it as UTF-8 ---- */
  const BASE_COLS = [
    ["ID", (r) => r.id], ["Name", (r) => r.name], ["State", (r) => r.state], ["County", (r) => r.county], ["City", (r) => r.city],
    ["Street", (r) => r.street], ["Year", (r) => r.year], ["Credit", (r) => r.credit], ["Program or pool", (r) => r.program || r.pool],
    ["Status", (r) => r.status], ["Tenancy", (r) => r.tenancy_norm], ["Construction", (r) => r.construction_norm],
    ["Developer", (r) => r.developer || r.applicant_org], ["Equity investor", (r) => r.equity_investor],
    ["Total units", (r) => r.total_units], ["Credits requested", (r) => r.credits_requested], ["Credits awarded", (r) => r.credits_awarded],
    ["Total development cost", (r) => r.tdc], ["Developer fee", (r) => r.developer_fee], ["Base hard costs", (r) => r.base_hard_costs],
    ["Total hard costs", (r) => r.hard_costs], ["Operating expenses", (r) => r.opex_total], ["NOI", (r) => r.noi],
  ];
  const MEASURE_COLS = list.filter((m) => m.key !== "units").map((m) => [m.label, (r) => value(m, r)]);
  const TAIL_COLS = [["HAP contract (PBS8)", (r) => (r.section8 ? r.section8.name : "")], ["Latitude", (r) => r.lat], ["Longitude", (r) => r.lon],
    ["Record depth", (r) => r.data_depth], ["Source", (r) => r.source_url || ""],
    ["Atlas page", (r) => new URL("property.html?id=" + encodeURIComponent(r.id), location.href).href]];
  const DEFAULT_COLS = BASE_COLS.concat(MEASURE_COLS, TAIL_COLS);
  function csvCell(v) {
    if (v == null) return "";
    if (typeof v === "number") return String(Math.round(v * 10000) / 10000);
    const s = String(v);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  /** Download rows as a spreadsheet. cols: [[header, getter], ...] (defaults to the standard deal columns). */
  function download(filename, rows, cols) {
    cols = cols || DEFAULT_COLS;
    const lines = [cols.map((c) => csvCell(c[0])).join(",")].concat(rows.map((r) => cols.map((c) => csvCell(c[1](r))).join(",")));
    const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename.replace(/[^a-z0-9._-]+/gi, "-") + ".csv";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---- comparable deals: same credit, construction and tenancy, similar size, recent years ---- */
  const km = (a, b) => {
    const p = Math.PI / 180, x = 0.5 - Math.cos((b.lat - a.lat) * p) / 2 + Math.cos(a.lat * p) * Math.cos(b.lat * p) * (1 - Math.cos((b.lon - a.lon) * p)) / 2;
    return 12742 * Math.asin(Math.sqrt(x));
  };
  /** Up to `limit` deals most like `r`, each with a short reason. opts.sameState (default true). */
  function comps(r, all, opts = {}) {
    const sameState = opts.sameState !== false, limit = opts.limit || 12;
    const u = units(r) || 0;
    const out = [];
    for (const x of all) {
      if (x.id === r.id || !full(x) || (r.related_ids || []).includes(x.id)) continue;
      if (sameState && x.state !== r.state) continue;
      if (x.credit !== r.credit) continue;
      if (r.construction_norm && x.construction_norm && x.construction_norm !== r.construction_norm) continue;
      if (r.tenancy_norm && x.tenancy_norm && x.tenancy_norm.replace(/ \(inferred\)/, "") !== r.tenancy_norm.replace(/ \(inferred\)/, "")) continue;
      const xu = units(x) || 0;
      if (u && xu && (xu < u * 0.5 || xu > u * 2)) continue;
      const dy = Math.abs((x.year || 0) - (r.year || 0));
      if (dy > 3) continue;
      const d = r.lat && x.lat && !r.coord_approx && !x.coord_approx ? km(r, x) : null;
      // smaller is closer: years apart, size difference, distance (in-state), and a nudge toward awarded deals
      const score = dy * 1.0 + (u && xu ? Math.abs(Math.log(xu / u)) * 2 : 1) + (d != null ? Math.min(d, 400) / 200 : 1) + (x.status === "Awarded" ? 0 : 0.3);
      out.push({ r: x, score, km: d });
    }
    return out.sort((a, b) => a.score - b.score).slice(0, limit);
  }
  return { list, byKey, value, fmt, full, download, comps, n };
})();
