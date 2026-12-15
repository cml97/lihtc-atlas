/* Property detail page: everything one application says, in the order of the design brief. */
(function () {
  const CFG = window.ATLAS_CONFIG;
  const id = new URLSearchParams(location.search).get("id");
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const money = (n) => (n == null || isNaN(n) ? null : "$" + Math.round(n).toLocaleString());
  const int = (n) => (n == null || isNaN(n) ? null : Math.round(n).toLocaleString());
  const pct = (n) => (n == null || isNaN(n) ? null : (n * 100).toFixed(2).replace(/\.?0+$/, "") + "%");
  const dash = (v) => (v == null || v === "" ? '<span class="muted">Not stated</span>' : esc(v));

  try { const h = sessionStorage.getItem("atlasHash"); if (h) $("#back").href = "index.html" + h; } catch (e) {}

  const SRC_LABEL = {
    perm_a: "Permanent loan A", perm_b: "Permanent loan B", perm_c: "Permanent loan C",
    fed_equity: "Federal credit equity", state_equity: "State credit equity", historic_equity: "Historic credit equity",
    ddf: "Deferred developer fee", fed_grant: "Federal grant", state_local_grant: "State, local or private grant",
    foundation_govt: "Foundation, charity or other government", bond_earnings_te: "Investment earnings (tax-exempt bonds)",
    bond_earnings_taxable: "Investment earnings (taxable bonds)", operating_income: "Income from operations", other: "Other",
  };
  const SRC_COLOR = {
    perm_a: "#081937", perm_b: "#2b3a57", perm_c: "#51607b",
    fed_equity: "#3b7f83", state_equity: "#6aa5a8", historic_equity: "#a6cdcf",
    ddf: "#c9ced6", fed_grant: "#dde1e6", state_local_grant: "#e4e8ec", foundation_govt: "#ebeef1", other: "#f0f2f4",
  };

  function statusPill(s) {
    const cls = s === "Awarded" ? "awarded" : s === "Not awarded" || s === "Withdrawn" ? "not" : "pending";
    return `<span class="status-pill ${cls}">${esc(s)}</span>`;
  }

  function header(r) {
    const addr = [r.street, r.city, r.zip ? "GA " + r.zip : "GA"].filter(Boolean).join(", ");
    const dev = Atlas.developerOf(r);
    const gmaps = r.lat ? `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lon}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
    return `<div class="prop-head">
      <div class="prop-title">
        <h1>${esc(r.name)}</h1>
        <div class="prop-addr">${esc(addr)}${r.county ? ` (${esc(r.county)} County)` : ""}${r.coord_approx ? " <span class='muted'>, location approximate</span>" : ""}</div>
        ${dev ? `<div class="prop-dev">Developer ${devLink(dev)}</div>` : ""}
        <div class="prop-tags">
          ${statusPill(r.status)}
          <span class="tag ${r.credit === "9%" ? "tag-9" : "tag-4"}">${r.year} ${r.credit}</span>${r.twin ? '<span class="tag tag-twin">twin</span>' : ""}
          <span>Application <b>${esc(r.app_no)}</b></span>
          ${r.dca_score != null ? `<span>DCA score <b>${r.dca_score}</b></span>` : r.self_score != null ? `<span>Self score <b>${r.self_score}</b></span>` : ""}
          ${r.tenancy ? `<span>${esc(r.tenancy === "HFOP" ? "HFOP (housing for older persons)" : r.tenancy)}</span>` : ""}
          ${r.construction ? `<span>${esc(r.construction)}</span>` : ""}
          ${r.total_units ? `<span><b>${int(r.total_units)}</b> units</span>` : ""}
          ${r.section8 ? `<span class="tag tag-hap">HAP contract</span>` : r.pbra_claimed ? `<span class="tag tag-pbra">PBRA</span>` : ""}
        </div>
      </div>
      <div class="prop-map">
        <div id="minimap"${r.lat ? "" : ' class="no-location"'}>${r.lat ? "" : "No location for this application"}</div>
        <div class="prop-map-links"><a href="${gmaps}" target="_blank" rel="noopener">Google Maps</a>${r.lat && !r.coord_approx ? ` <a href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${r.lat},${r.lon}" target="_blank" rel="noopener">Street View</a>` : ""}</div>
      </div>
    </div>`;
  }
  function depthNote(r) {
    const depthFull = r.data_depth && r.data_depth.startsWith("Full");
    return `<section class="sec depth-note"><b>${depthFull ? "Full application" : "DCA list only"}</b>
      ${depthFull ? "Figures are as submitted by the applicant in DCA's core application, not underwritten or final. DCA blanks the ownership tab in every public file." : "DCA did not post a core application for this deal; only the application and award list fields are available."}</section>`;
  }
  function minimap(r) {
    if (!r.lat || !window.maplibregl) return;
    const m = new maplibregl.Map({ container: "minimap", style: CFG.basemapStyle, center: [r.lon, r.lat], zoom: r.coord_approx ? 11 : 14, attributionControl: { compact: true }, scrollZoom: false });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    const el = document.createElement("div");
    el.className = "pin pin-" + (r.status === "Awarded" ? "awarded" : r.status === "Not awarded" || r.status === "Withdrawn" ? "not" : "pending");
    new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat([r.lon, r.lat]).addTo(m);
  }

  function figures(r) {
    const items = [
      ["Total units", int(r.total_units), r.li_units != null ? `${int(r.li_units)} low-income` : null],
      ["Credits requested", money(r.credits_requested), "annual"],
      ["Credits awarded", money(r.credits_awarded), r.credits_awarded ? "annual" : null],
      ["Bond amount", money(r.bond_amount), null],
      ["Total development cost", money(r.tdc), null],
      ["TDC per unit", money(r.tdc_per_unit), null],
      ["Hard costs per unit", money(r.hard_cost_per_unit), null],
      ["Operating expenses", money(r.opex_total), r.opex_per_unit ? `${money(r.opex_per_unit)} per unit` : null],
      ["Net operating income", money(r.noi), r.dcr != null ? `${r.dcr.toFixed(2)} DCR` : null],
      ["Developer fee", money(r.developer_fee), r.ddf_detail && r.ddf_detail.amount ? `${money(r.ddf_detail.amount)} deferred` : null],
      // DCA's template quotes the combined federal + state price per $1 of federal credit; show the federal price first.
      ...(r.equity_price_federal != null
        ? [["Federal credit price", "$" + r.equity_price_federal.toFixed(2), r.equity_price != null && r.equity_price > r.equity_price_federal ? `plus state credit $${(r.equity_price - r.equity_price_federal).toFixed(2)}, $${r.equity_price.toFixed(2)} combined` : "per $1 of credit"]]
        : r.equity_price != null ? [["Equity price, combined", "$" + r.equity_price.toFixed(2), "federal and state credits per $1 of federal credit"]] : []),
      ["Average income", r.avg_income_pct != null ? r.avg_income_pct + "% AMI" : null, r.set_aside_election],
    ].filter((x) => x[1] != null);
    if (!items.length) return "";
    return `<section class="sec"><h2>Key figures<small>as submitted</small></h2><dl class="figures">${
      items.map(([k, v, sub]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}${sub ? `<small>${esc(sub)}</small>` : ""}</dd></div>`).join("")
    }</dl></section>`;
  }

  function unitMix(r) {
    const mix = r.unit_mix;
    if (!mix || !Object.keys(mix).length) return "";
    const amis = new Set(), brs = new Set();
    const cell = {};
    for (const [k, n] of Object.entries(mix)) {
      const [ami, br] = k.split("|");
      amis.add(ami); brs.add(br);
      cell[k] = n;
    }
    const amiOrder = (a) => (isNaN(parseFloat(a)) ? 1000 + a.length : parseFloat(a));
    const A = [...amis].sort((x, y) => amiOrder(x) - amiOrder(y));
    const B = [...brs].sort((x, y) => parseInt(x) - parseInt(y));
    const amiLabel = (a) => (isNaN(parseFloat(a)) ? (a === "N/A-CS" ? "Common space" : a) : `${parseFloat(a)}% AMI`);
    const brLabel = (b) => (b === "0BR" ? "Studio" : b.replace("BR", " BR"));
    let total = 0;
    const colTot = {};
    const rows = B.map((b) => {
      let t = 0;
      const tds = A.map((a) => { const n = cell[`${a}|${b}`] || 0; t += n; colTot[a] = (colTot[a] || 0) + n; return `<td class="n">${n || '<span class="muted">·</span>'}</td>`; }).join("");
      total += t;
      return `<tr><td>${brLabel(b)}</td>${tds}<td class="n">${t}</td></tr>`;
    }).join("");
    const mismatch = r.check_flags && r.check_flags.includes("unit_mix_ne_total");
    return `<section class="sec"><h2>Unit mix<small>${total} units in the rent schedule</small></h2>
      <table class="t"><thead><tr><th>Bedrooms</th>${A.map((a) => `<th class="n">${esc(amiLabel(a))}</th>`).join("")}<th class="n">Total</th></tr></thead>
      <tbody>${rows}<tr class="total"><td>Total</td>${A.map((a) => `<td class="n">${colTot[a] || 0}</td>`).join("")}<td class="n">${total}</td></tr></tbody></table>
      ${r.pbra_units ? `<p>${int(r.pbra_units)} units with project-based rental assistance.</p>` : ""}
      ${mismatch ? `<p class="check-note">The rent schedule rows the extractor read add up to ${total} units, but the application states ${int(r.total_units)}. Check the source file before relying on the mix.</p>` : ""}
    </section>`;
  }

  function sources(r) {
    const srcs = (r.perm_sources || []).filter((s) => s.amount || s.lender);
    if (!srcs.length) return "";
    const total = srcs.reduce((a, s) => a + (s.amount || 0), 0);
    const bar = srcs.filter((s) => s.amount > 0).map((s) => `<i style="width:${(100 * s.amount / total).toFixed(2)}%;background:${SRC_COLOR[s.type] || "#eee"}" title="${esc(SRC_LABEL[s.type] || s.type)}"></i>`).join("");
    const rows = srcs.map((s) => `<tr>
      <td><span class="swatch" style="background:${SRC_COLOR[s.type] || "#eee"}"></span>${esc(SRC_LABEL[s.type] || s.type)}</td>
      <td>${dash(s.lender)}</td>
      <td class="n">${money(s.amount) || ""}</td>
      <td class="n">${s.amount > 0 ? (100 * s.amount / total).toFixed(1) + "%" : ""}</td>
      <td class="n">${typeof s.rate === "number" ? pct(s.rate) : ""}</td>
      <td class="n">${typeof s.term_yrs === "number" ? s.term_yrs : ""}</td>
      <td class="n">${typeof s.amort_yrs === "number" ? s.amort_yrs : ""}</td>
      <td>${s.loan_type && s.loan_type !== "+ / -" ? esc(s.loan_type) : ""}</td>
    </tr>`).join("");
    const gap = r.checks && r.checks.sources_minus_tdc;
    const flagged = r.check_flags && r.check_flags.includes("sources_ne_template");
    const unbalanced = r.check_flags && r.check_flags.includes("sources_ne_tdc");
    return `<section class="sec"><h2>Sources of funds<small>permanent</small></h2>
      <div class="bar">${bar}</div>
      <table class="t"><thead><tr><th>Source</th><th>Lender or investor</th><th class="n">Amount</th><th class="n">Share</th><th class="n">Rate</th><th class="n">Term</th><th class="n">Amort.</th><th>Type</th></tr></thead>
      <tbody>${rows}<tr class="total"><td>Total sources</td><td></td><td class="n">${money(total)}</td><td class="n">100%</td><td colspan="4"></td></tr>
      ${r.tdc ? `<tr><td>Total development cost</td><td></td><td class="n">${money(r.tdc)}</td><td colspan="5" class="muted">${gap != null && Math.abs(gap) >= 1 ? (gap > 0 ? "surplus " : "shortage ") + money(Math.abs(gap)) : "balances"}</td></tr>` : ""}</tbody></table>
      ${flagged ? `<p class="check-note">The lines above add to ${money(total)} but the application's own total permanent financing is ${money(r.sources_total_template)}; a line was missed in extraction. Check the source file.</p>` : unbalanced ? `<p class="check-note">As submitted, permanent sources differ from total development cost by ${money(Math.abs(gap))} (the application's own surplus/shortage line).</p>` : ""}
      ${(r.gov_sources || []).length ? `<p>Government sources checked on the application: ${r.gov_sources.map(esc).join("; ")}.</p>` : ""}
    </section>`;
  }

  // ---- budgets, as submitted ----
  const OPEX_GROUPS = [
    ["Payroll", "sub_staff", ["mgmt_salaries", "maint_salaries", "support_salaries"], { mgmt_salaries: "Management salaries", maint_salaries: "Maintenance salaries", support_salaries: "Support services" }],
    ["Office", "sub_office", ["office_supplies", "telephone", "travel", "leased_equipment", "activities"], { office_supplies: "Supplies and postage", telephone: "Telephone", travel: "Travel", leased_equipment: "Leased equipment", activities: "Activities and overhead" }],
    ["Maintenance", "sub_maintenance", ["contracted_repairs", "general_repairs", "grounds", "extermination", "maint_supplies", "elevator", "redecorating"], { contracted_repairs: "Contracted repairs", general_repairs: "General repairs", grounds: "Grounds", extermination: "Extermination", maint_supplies: "Supplies", elevator: "Elevator", redecorating: "Redecorating" }],
    ["Security", "sub_security", ["security_guard", "alarm"], { security_guard: "Contracted guard", alarm: "Alarm system" }],
    ["Administrative", "sub_admin", ["legal", "accounting", "advertising", "misc_admin"], { legal: "Legal", accounting: "Accounting", advertising: "Advertising", misc_admin: "Other renting and admin" }],
    ["Utilities", "sub_utilities", ["electricity", "gas", "water_sewer", "trash", "internet"], { electricity: "Electricity", gas: "Gas", water_sewer: "Water and sewer", trash: "Trash", internet: "Internet" }],
    ["Taxes and insurance", "sub_taxes_insurance", ["real_estate_taxes", "insurance", "payroll_taxes_benefits"], { real_estate_taxes: "Real estate taxes", insurance: "Insurance", payroll_taxes_benefits: "Payroll taxes and benefits" }],
  ];
  function operating(r) {
    const ox = r.opex, pf = r.proforma || {};
    if (!ox && !pf.noi && !r.gross_rent_annual) return "";
    const u = r.total_units || null;
    const per = (v) => (u && v != null ? `<td class="n muted">${money(v / u)}</td>` : "<td></td>");
    const line = (label, v, cls = "") => (v == null ? "" : `<tr class="${cls}"><td>${label}</td><td class="n">${money(v)}</td>${per(v)}</tr>`);
    let rows = "";
    rows += line("Gross rent, all units", r.gross_rent_annual);
    rows += line("Ancillary income", r.ancillary_income);
    if (pf.vacancy != null) rows += line("Vacancy allowance", pf.vacancy);
    if (pf.egi != null) rows += line("Effective gross income", pf.egi, "total");
    if (ox) {
      for (const [name, subKey, keys, labels] of OPEX_GROUPS) {
        const sub = ox[subKey];
        const items = keys.filter((k) => ox[k] != null);
        if (sub == null && !items.length) continue;
        const detail = items.map((k) => `${labels[k]} ${money(ox[k])}`).join(", ");
        rows += `<tr><td>${name}${detail ? `<div class="muted small">${esc(detail)}</div>` : ""}</td><td class="n">${money(sub != null ? sub : items.reduce((a, k) => a + ox[k], 0))}</td>${per(sub != null ? sub : items.reduce((a, k) => a + ox[k], 0))}</tr>`;
      }
      rows += line("Management fee", ox.management_fee);
      rows += line("Total operating expenses", ox.total_operating, "total");
      rows += line("Replacement reserve", ox.replacement_reserve);
      rows += line("Total annual expenses", ox.total_annual, "total");
    }
    if (pf.noi != null) rows += line("Net operating income", pf.noi, "total");
    const ds = ["debt_service_a", "debt_service_b", "debt_service_c"].reduce((a, k) => a + (pf[k] || 0), 0);
    if (ds) rows += line("Debt service", ds);
    if (pf.asset_mgmt) rows += line("Asset management fee", pf.asset_mgmt);
    if (pf.noi != null && pf.cash_flow != null) {
      const ddfPay = pf.noi + ds + (pf.asset_mgmt || 0) - pf.cash_flow;
      if (Math.abs(ddfPay) > 1) rows += line("Deferred fee payment", -ddfPay);
      rows += line("Cash flow", pf.cash_flow, "total");
    }
    const dcr = pf.dcr != null ? `<p>Debt coverage ${pf.dcr.toFixed(2)} in year 1${pf.dcr_y10 != null ? `, ${pf.dcr_y10.toFixed(2)} in year 10` : ""}.${pf.noi_y10 != null ? ` NOI ${money(pf.noi_y10)} in year 10.` : ""}</p>` : "";
    return `<section class="sec"><h2>Operating budget<small>year 1, as submitted</small></h2>
      <table class="t"><thead><tr><th>Line</th><th class="n">Annual</th><th class="n">Per unit</th></tr></thead><tbody>${rows}</tbody></table>${dcr}</section>`;
  }
  const USES_LABELS = [
    ["sub_predevelopment", "Pre-development"], ["sub_acquisition", "Acquisition"], ["sub_land_improvements", "Site work"],
    ["sub_structures", "Structures"], ["sub_contractor_services", "Contractor profit, overhead, general requirements"],
    ["sub_other_hard_costs", "Other hard costs"], ["contingency", "Construction contingency"],
    ["sub_construction_financing", "Construction period financing"], ["sub_professional_services", "Professional services"],
    ["sub_local_fees", "Local government fees"], ["sub_permanent_financing", "Permanent financing fees"],
    ["sub_dca_fees", "DCA fees"], ["sub_equity_costs", "Equity costs"], ["sub_developer_fee", "Developer fee"],
    ["sub_reserves", "Start-up and reserves"], ["sub_other", "Other costs"],
  ];
  function development(r) {
    const u = r.uses;
    if (!u) return "";
    const tdc = u.tdc || r.tdc;
    const units = r.total_units || null;
    const rows = USES_LABELS.filter(([k]) => u[k] != null && u[k] !== 0).map(([k, label]) => {
      let detail = "";
      if (k === "sub_acquisition") detail = [u.land != null ? `land ${money(u.land)}` : null, u.existing_structures ? `buildings ${money(u.existing_structures)}` : null].filter(Boolean).join(", ");
      if (k === "sub_structures") detail = [u.structures_new ? `new ${money(u.structures_new)}` : null, u.structures_rehab ? `rehab ${money(u.structures_rehab)}` : null].filter(Boolean).join(", ");
      if (k === "sub_contractor_services") detail = [u.builder_profit != null ? `profit ${money(u.builder_profit)}` : null, u.builder_overhead != null ? `overhead ${money(u.builder_overhead)}` : null, u.general_requirements != null ? `general requirements ${money(u.general_requirements)}` : null].filter(Boolean).join(", ");
      if (k === "sub_construction_financing" && u.construction_interest) detail = `interest ${money(u.construction_interest)}`;
      if (k === "sub_developer_fee") detail = [u.developer_profit != null ? `profit ${money(u.developer_profit)}` : null, u.developer_overhead != null ? `overhead ${money(u.developer_overhead)}` : null, u.consultant_fee ? `consultant ${money(u.consultant_fee)}` : null].filter(Boolean).join(", ");
      if (k === "sub_reserves") detail = [u.operating_deficit_reserve ? `operating deficit ${money(u.operating_deficit_reserve)}` : null, u.rent_up_reserve ? `rent-up ${money(u.rent_up_reserve)}` : null, u.replacement_reserve ? `replacement ${money(u.replacement_reserve)}` : null, u.ffe ? `FF&E ${money(u.ffe)}` : null].filter(Boolean).join(", ");
      if (k === "sub_other" && u.relocation) detail = `relocation ${money(u.relocation)}`;
      return `<tr><td>${label}${detail ? `<div class="muted small">${esc(detail)}</div>` : ""}</td><td class="n">${money(u[k])}</td><td class="n muted">${tdc ? (100 * u[k] / tdc).toFixed(1) + "%" : ""}</td><td class="n muted">${units ? money(u[k] / units) : ""}</td></tr>`;
    }).join("");
    const hard = u.total_hard_costs != null ? `<p>Total construction hard costs ${money(u.total_hard_costs)}${units ? `, ${money(u.total_hard_costs / units)} per unit` : ""}${u.tdc_per_sf ? `; TDC ${money(u.tdc_per_sf)} per square foot` : ""}.</p>` : "";
    return `<section class="sec"><h2>Development budget<small>uses of funds, as submitted</small></h2>
      <table class="t"><thead><tr><th>Use</th><th class="n">Amount</th><th class="n">Share</th><th class="n">Per unit</th></tr></thead>
      <tbody>${rows}<tr class="total"><td>Total development cost</td><td class="n">${money(tdc)}</td><td class="n">100%</td><td class="n">${units && tdc ? money(tdc / units) : ""}</td></tr></tbody></table>${hard}</section>`;
  }
  function deferredFee(r) {
    const d = r.ddf_detail, u = r.uses || {}, pf = r.proforma || {};
    if (!d || (!d.amount && !u.sub_developer_fee)) return "";
    const fee = u.sub_developer_fee;
    const rows = [
      ["Total developer fee", fee != null ? money(fee) : null],
      ["Deferred", d.amount != null ? `${money(d.amount)}${fee ? ` (${(100 * d.amount / fee).toFixed(0)}% of the fee)` : d.pct_of_fee != null ? ` (${(100 * d.pct_of_fee).toFixed(0)}% of the fee)` : ""}` : null],
      ["Payee", d.payee ? esc(r.ddf_payee || d.payee) : null],
      ["Terms", d.term_yrs || d.rate != null ? [typeof d.rate === "number" ? pct(d.rate) + " interest" : null, d.term_yrs ? `${d.term_yrs}-year term` : null, d.loan_type && d.loan_type !== "+ / -" ? d.loan_type : null].filter(Boolean).join(", ") : null],
      ["Paid from cash flow over the term", d.paid_over_term != null ? `${money(d.paid_over_term)}${d.paid_pct != null ? ` (${(100 * d.paid_pct).toFixed(0)}% of the deferred amount)` : ""}` : null],
      ["Unpaid after the term", d.additional_need ? money(d.additional_need) : null],
      ["Balance at year 10", pf.ddf_balance_y10 != null ? money(pf.ddf_balance_y10) : null],
    ].filter((p) => p[1] != null);
    if (!rows.length) return "";
    return `<section class="sec"><h2>Developer fee<small>as submitted</small></h2><dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl></section>`;
  }

  function kv(pairs) {
    const items = pairs.filter((p) => p[1] != null && p[1] !== "" && !(Array.isArray(p[1]) && !p[1].length));
    if (!items.length) return "";
    return `<dl class="kv">${items.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${Array.isArray(v) ? v.map(esc).join(", ") : esc(v)}</dd>`).join("")}</dl>`;
  }

  // Party names link to the map filtered to that party: developers by normalised name, others by text search.
  const devLink = (name) => (name ? `<a href="index.html#dev=${encodeURIComponent(Atlas.devKey(name))}" title="All applications by this developer">${esc(name)}</a>` : null);
  const qLink = (name) => (name ? `<a href="index.html#q=${encodeURIComponent(name)}" title="Search the map for this name">${esc(name)}</a>` : null);
  function kvHtml(pairs) {
    const items = pairs.filter((p) => p[1] != null && p[1] !== "" && p[1] !== "null");
    return items.length ? `<dl class="kv">${items.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>` : "";
  }
  function parties(r) {
    const body = kvHtml([
      ["Developer", devLink(Atlas.developerOf(r))],
      ["Applicant entity", r.applicant_org && Atlas.devKey(r.applicant_org) !== Atlas.devKey(Atlas.developerOf(r)) ? esc(r.applicant_org) : null],
      ["Team (DCA list)", r.developer_list ? esc(r.developer_list) : null],
      ["Ownership entity", qLink(r.owner_entity)],
      ["Owner principal", qLink(r.owner_principal)],
      ["Equity investor", r.equity_investor ? qLink(r.equity_investor) + (r.equity_investor_tbd ? ' <span class="muted">(not final)</span>' : "") : (r.equity_investor_tbd ? '<span class="muted">Not yet chosen</span>' : null)],
      ["Deferred fee payee", r.ddf_payee ? esc(r.ddf_payee) : null],
      ["Bond issuer", r.bond_issuer ? esc(r.bond_issuer) : null],
      ["Non-profit", r.nonprofit ? esc(r.nonprofit) : null],
    ]);
    return `<section class="sec"><h2>Parties</h2>${body || "<p class='muted'>No party names in the public file.</p>"}</section>`;
  }
  function developerDeals(r, all) {
    const key = Atlas.devKey(Atlas.developerOf(r));
    if (!key) return "";
    const others = all.filter((x) => x.id !== r.id && Atlas.devKey(Atlas.developerOf(x)) === key).sort((a, b) => b.year - a.year || (a.name || "").localeCompare(b.name || ""));
    const name = Atlas.developerOf(r);
    if (!others.length) return `<section class="sec"><h2>Other applications by ${esc(name)}</h2><p class="muted">None in Georgia since 2022.</p></section>`;
    const rows = others.map((x) => `<tr><td><a href="property.html?id=${encodeURIComponent(x.id)}">${esc(x.name)}</a></td><td>${esc(x.city || "")}${x.county ? `, ${esc(x.county)}` : ""}</td><td class="n">${x.year} ${x.credit}</td><td><span class="status-pill ${x.status === "Awarded" ? "awarded" : x.status === "Not awarded" || x.status === "Withdrawn" ? "not" : "pending"}">${esc(x.status === "Pending / unknown" ? "Pending" : x.status)}</span></td><td class="n">${int(x.total_units) || ""}</td></tr>`).join("");
    return `<section class="sec"><h2>Other applications by ${esc(name)}<small>${others.length} in Georgia since 2022</small></h2>
      <table class="t"><thead><tr><th>Property</th><th>Where</th><th class="n">Round</th><th>Status</th><th class="n">Units</th></tr></thead><tbody>${rows}</tbody></table>
      <p><a href="index.html#dev=${encodeURIComponent(key)}">Show all of them on the map</a></p></section>`;
  }

  function site(r) {
    const body = kv([
      ["Set-aside", r.set_aside],
      ["Credit election", r.set_aside_election],
      ["Geographic pool", r.pool],
      ["Activity for scoring", r.activity_scoring],
      ["Construction", r.construction],
      ["Building types", r.building_types],
      ["Qualified census tract", r.qct],
      ["Difficult development area", r.dda],
      ["USDA rural", r.usda_rural],
      ["Site acreage", r.site_acres != null ? Number(r.site_acres).toFixed(2) : null],
      ["Self score", r.self_score],
      ["DCA score", r.dca_score],
    ]);
    return body ? `<section class="sec"><h2>Set-asides and site</h2>${body}</section>` : "";
  }

  function rounds(r, all) {
    const ids = r.related_ids || [];
    if (!ids.length) return "";
    const links = ids.map((i) => all.find((x) => x.id === i)).filter(Boolean)
      .sort((a, b) => a.year - b.year)
      .map((x) => `<a href="property.html?id=${encodeURIComponent(x.id)}">${x.year} ${x.credit}, ${esc(x.status)}${x.total_units ? `, ${int(x.total_units)} units` : ""}</a>`).join("");
    return `<section class="sec rounds"><h2>Other rounds for this property<small>matched by name and county</small></h2>${links}</section>`;
  }

  // Where to look up the parcel and its owner. Most Georgia counties run on qPublic (Schneider Geospatial), whose
  // search page follows one pattern; the metro counties run their own sites. No county exposes a stable per-parcel
  // link from an address alone, so these open the county's search with the address shown here to paste in.
  const ASSESSOR = {
    Fulton: "https://www.fultonassessor.org/",
    DeKalb: "https://dekalbcountyga.gov/departments/property-appraisal/property-search-and-values",
    Gwinnett: "https://www.gwinnettcounty.gov/government/departments/county-administrator/assessor",
    Chatham: "https://boa.chathamcountyga.gov/",
    Clayton: "https://publicaccess.claytoncountyga.gov/search/commonsearch.aspx?mode=address",
  };
  function assessorUrl(county) {
    if (!county) return null;
    if (ASSESSOR[county]) return ASSESSOR[county];
    // qpublic.net/ga/<county>/ forwards to the county's qPublic search (most Georgia counties use it)
    return `https://qpublic.net/ga/${county.toLowerCase().replace(/[^a-z]/g, "")}/`;
  }
  function lookup(r) {
    const addr = [r.street, r.city, "GA", r.zip].filter(Boolean).join(", ");
    const a = assessorUrl(r.county);
    const q = encodeURIComponent(addr);
    return `<section class="sec lookup"><h2>Look up ownership<small>blank in DCA's files</small></h2>
      <ul class="links">
        ${a ? `<li><a href="${esc(a)}" target="_blank" rel="noopener">${esc(r.county)} County assessor</a><br><span class="muted">Paste the address: <span class="addr-copy" title="Click to copy">${esc(addr)}</span></span></li>` : ""}
        <li><a href="https://ecorp.sos.ga.gov/BusinessSearch" target="_blank" rel="noopener">Georgia Secretary of State business search</a>${r.owner_entity ? `<br><span class="muted">for ${esc(r.owner_entity)}</span>` : ""}</li>
      </ul></section>`;
  }

  function section8(r) {
    const s = r.section8;
    if (!s && !r.pbra_claimed && !r.section8_nearby) return "";
    let body = "";
    if (s) {
      const rows = s.contracts.map((c) => `<tr><td>${esc(c.contract_number)}</td><td class="n">${int(c.units) || ""}</td><td>${esc(c.expires || "")}</td><td>${esc(c.program || "")}</td></tr>`).join("");
      body += `<p>Matched to <a href="${esc(s.link)}" target="_blank" rel="noopener">${esc(s.name)}</a> in PBS8 by ${esc(s.match)}${s.distance_m != null && s.match !== "address" ? `, ${s.distance_m} m away` : ""}${s.street ? ` (${esc(s.street)}, ${esc(s.city)})` : ""}.</p>
        <table class="t"><thead><tr><th>Contract</th><th class="n">Units</th><th>Expires</th><th>Program</th></tr></thead><tbody>${rows}</tbody></table>
        <dl class="kv">${s.owner ? `<dt>Owner (HUD)</dt><dd>${esc(s.owner)}</dd>` : ""}${s.manager ? `<dt>Management</dt><dd>${esc(s.manager)}</dd>` : ""}
        ${s.reac != null ? `<dt>Last REAC</dt><dd>${esc(s.reac)}</dd>` : ""}${s.rent_to_safmr != null ? `<dt>Rent to SAFMR</dt><dd>${Math.round(s.rent_to_safmr * 100)}%</dd>` : ""}</dl>`;
    }
    if (r.pbra_claimed) body += `<p>The application claims ${int(r.pbra_units)} units with project-based rental assistance${(r.pbra_providers || []).length ? ` (${esc(r.pbra_providers.join(", "))})` : ""}.</p>`;
    if (!s && r.section8_nearby) body += `<p class="muted">No HAP contract matched to this site. The nearest in PBS8 is <a href="${esc(r.section8_nearby.link)}" target="_blank" rel="noopener">${esc(r.section8_nearby.name)}</a>, ${esc(r.section8_nearby.distance_m)} m away (${int(r.section8_nearby.contract_units)} units).</p>`;
    else if (!s && r.pbra_claimed) body += `<p class="muted">No HAP contract at this address in PBS8; the assistance may be new, a RAD conversion, RD rental assistance, or vouchers.</p>`;
    return `<section class="sec"><h2>Section 8<small>from PBS8</small></h2>${body}</section>`;
  }

  function source(r) {
    const lists = (r.list_files || []).map((f) => f.replace(/_/g, " ").replace(/\.xlsx$/, "")).join("; ");
    return `<section class="sec src"><h2>Source</h2><dl class="kv">
      ${r.source_url ? `<dt>Core application</dt><dd><a href="${esc(r.source_url)}">${esc(r.source_file)}.xlsx</a> (DCA)</dd>` : ""}
      ${(r.source_files || []).length > 1 ? `<dt>Also filed as</dt><dd>${r.source_files.slice(1).map(esc).join(", ")}</dd>` : ""}
      ${lists ? `<dt>DCA lists</dt><dd>${esc(lists)}</dd>` : ""}
      <dt>Coordinates</dt><dd>${esc(r.coord_source || "none")}</dd>
      <dt>Record depth</dt><dd>${esc(r.data_depth)}</dd>
    </dl></section>`;
  }

  if (!Atlas.boot()) return;
  Atlas.fetchData(CFG.dataFile)
    .then((all) => {
      const r = all.find((x) => x.id === id);
      if (!r) { $("#prop").innerHTML = `<p class="list-empty">No application with id ${esc(id)}.</p>`; return; }
      document.title = `${r.name} | LIHTC Applicant Atlas`;
      $("#prop").innerHTML = header(r) +
        `<div class="prop-grid"><div class="prop-main">` +
        figures(r) + unitMix(r) + sources(r) + operating(r) + development(r) + deferredFee(r) + developerDeals(r, all) +
        (r.narrative ? `<section class="sec"><h2>Narrative<small>from the application</small></h2><p class="narrative">${esc(r.narrative)}</p></section>` : "") +
        rounds(r, all) +
        `</div><aside class="prop-side">` + depthNote(r) + parties(r) + section8(r) + lookup(r) + site(r) + source(r) + `</aside></div>`;
      minimap(r);
      const ac = document.querySelector(".addr-copy");
      if (ac) ac.addEventListener("click", () => { navigator.clipboard && navigator.clipboard.writeText(ac.textContent).then(() => { ac.classList.add("copied"); setTimeout(() => ac.classList.remove("copied"), 1200); }); });
    })
    .catch((err) => { if (err.message !== "Sign-in required") $("#prop").innerHTML = `<p class="list-empty">Could not load the data (${esc(err.message)}).</p>`; });
})();
