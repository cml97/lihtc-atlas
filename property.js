/* Property detail page: everything one application says, in the order of the design brief. */
(function () {
  const CFG = window.ATLAS_CONFIG;
  const id = new URLSearchParams(location.search).get("id");
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const money = (n) => (n == null || isNaN(n) ? null : (n < 0 ? "-$" : "$") + Math.abs(Math.round(n)).toLocaleString());
  const int = (n) => (n == null || isNaN(n) ? null : Math.round(n).toLocaleString());
  const pct = (n) => (n == null || isNaN(n) ? null : (n * 100).toFixed(2).replace(/\.?0+$/, "") + "%");
  const dash = (v) => (v == null || v === "" ? '<span class="muted">Not stated</span>' : esc(v));

  // Back returns to the atlas page this one was opened from (map, Benchmarks, Developers, another property...), with its
  // filters: every page notes its address when it is left (auth.js, "atlasPrev"). Kept per property, so a reload still
  // knows where it came from; opened directly (a shared link, a new tab), it goes to the map as last seen.
  try {
    const here = location.pathname + location.search, prev = sessionStorage.getItem("atlasPrev");
    const fromPrev = prev && !prev.startsWith(here) ? prev : null;
    const back = fromPrev || sessionStorage.getItem("atlasBack:" + here);
    if (back) { $("#back").href = back; sessionStorage.setItem("atlasBack:" + here, back); }
    else { const h = sessionStorage.getItem("atlasHash"); if (h) $("#back").href = "index.html" + h; }
  } catch (e) {}

  const SRC_LABEL = {
    perm_a: "Permanent loan A", perm_b: "Permanent loan B", perm_c: "Permanent loan C",
    fed_equity: "Federal credit equity", state_equity: "State credit equity", historic_equity: "Historic credit equity",
    ddf: "Deferred developer fee", fed_grant: "Federal grant", state_local_grant: "State, local or private grant",
    foundation_govt: "Foundation, charity or other government", bond_earnings_te: "Investment earnings (tax-exempt bonds)",
    bond_earnings_taxable: "Investment earnings (taxable bonds)", operating_income: "Income from operations", other: "Other",
    perm: "Permanent loan", grant: "Grant", sponsor_equity: "Other owner equity",
    perm_state: "State soft loan", perm_local: "Local soft loan",
  };
  const SRC_COLOR = {
    perm_a: "#081937", perm_b: "#2b3a57", perm_c: "#51607b",
    fed_equity: "#3b7f83", state_equity: "#6aa5a8", historic_equity: "#a6cdcf",
    ddf: "#c9ced6", fed_grant: "#dde1e6", state_local_grant: "#e4e8ec", foundation_govt: "#ebeef1", other: "#f0f2f4",
    perm: "#6f7d96", grant: "#e4e8ec", sponsor_equity: "#d3d8df",
    perm_state: "#b8893a", perm_local: "#d9bd84",  // soft loans (SAIL, ELI, HOME, local seconds) apart from hard debt
  };
  // Florida names each source in its application ("SAIL Financing", "ELI Financing"): show that name
  // (slot names such as "First Mortgage Financing" say nothing about the money: then the type, with the lender beside it)
  const srcLabel = (s, r) => (r.state === "FL" && s.description && /^(perm_state|perm_local|grant)$/.test(s.type) && !/^(first|second|third|fourth) mortgage financing$/i.test(s.description)
    ? s.description.replace(/^Other:\s*/, "") : SRC_LABEL[s.type] || s.type);

  function statusPill(s) {
    const cls = s === "Awarded" ? "awarded" : s === "Not awarded" || s === "Withdrawn" ? "not" : "pending";
    return `<span class="status-pill ${cls}">${esc(s)}</span>`;
  }

  const STATE = (r) => (CFG.states && CFG.states[r.state]) || { name: r.state, agency: "the state agency" };
  const fullAddr = (r) => [r.street, r.city, r.zip ? `${r.state} ${r.zip}` : r.state].filter(Boolean).join(", ");

  // The application itself, up front: each agency's posted file, and the market study or staff report where there is one
  const AGENCY = (r) => (CFG.states[r.state] || {}).agency || r.state, STNAME = (r) => (CFG.states[r.state] || {}).name || r.state;
  const scoreLabel = (r) => (r.state === "VA" ? "Virginia Housing score" : r.state === "FL" ? "Florida Housing points" : `${AGENCY(r)} score`);
  function docLinks(r) {
    const kind = { GA: ["Open the application", "Excel, DCA"], VA: ["Open the application", "PDF, Virginia Housing"], OH: ["Open the proposal summary", "PDF, OHFA"],
      CA: ["Open the application", "Excel, CTCAC"], TX: ["Open the application", "PDF, TDHCA"], FL: ["Open the application", "PDF, Florida Housing"],
      MO: ["Open the summary", "PDF, MHDC"], OR: ["Open the source", "OHCS"], DC: ["Open the source", "DHCD / DCHFA"], MI: ["Open the source list", "PDF, MSHDA"], WA: ["Open the allocation list", "WSHFC"], MN: ["Open the selection list", "Minnesota Housing"], WI: ["Open the credit lists", "WHEDA"], MD: ["Open the financing report", "DHCD document library"], KY: ["Open the KHC page", "KHC multifamily development"], LA: ["Open the LHC page", "LHC tax credit program"], AL: ["Open the AHFA page", "AHFA allocation and application information"], CT: ["Open the CHFA page", "CHFA LIHTC program"], NV: ["Open the workbook page", "Excel, Nevada Housing Division"], OK: ["Open the award lists", "PDF, OHFA (Oklahoma)"], MS: ["Open the applicant and recipient lists", "PDF, Mississippi Home Corporation"], AR: ["Open the recipient lists", "PDF, ADFA"], IA: ["Open the IFA resources page", "IFA housing tax credit program"], ID: ["Open the allocation list", "PDF, IHFA"], MT: ["Open the Housing Credit lists", "PDF and Excel, Montana Housing"], VT: ["Open the allocations list", "VHFA allocations and reservations"], SD: ["Open the reservation lists", "SDHDA housing tax credit page"], ND: ["Open the project listing", "NDHFA development page"], WY: ["Open the awards by year page", "WCDA"], AK: ["Open the reservation lists", "AHFC tax credit page"] }[r.state]
      || ["Open the application", `PDF, ${AGENCY(r)}`];
    const links = [];
    if (r.source_url) links.push(`<a class="btn btn-primary doc-btn" href="${esc(r.source_url)}" target="_blank" rel="noopener">${kind[0]}<small>${kind[1]}</small></a>`);
    if (r.market_study_url) links.push(`<a class="btn doc-btn" href="${esc(r.market_study_url)}" target="_blank" rel="noopener">Market study<small>PDF</small></a>`);
    if (r.staff_report_url) links.push(`<a class="btn doc-btn" href="${esc(r.staff_report_url)}" target="_blank" rel="noopener">Staff report<small>PDF, CTCAC</small></a>`);
    return links.length ? `<div class="prop-docs">${links.join("")}</div>`
      : `<div class="prop-docs muted small">The agency did not post this application.</div>`;
  }
  function header(r) {
    const addr = fullAddr(r);
    const dev = Atlas.developerOf(r);
    const place = Atlas.placeName(r);
    const gmaps = r.lat ? `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lon}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
    const score = r.dca_score != null ? `<span>DCA score <b>${r.dca_score}</b></span>`
      : r.ranking_score != null ? `<span>${esc(scoreLabel(r))} <b>${r.ranking_score}</b></span>${r.state === "FL" && r.lottery_number != null ? `<span>Lottery number <b>${r.lottery_number}</b></span>` : ""}`
      : r.self_score != null ? `<span>Self score <b>${r.self_score}</b></span>` : "";
    return `<div class="prop-head">
      <div class="prop-title">
        <h1>${esc(r.name)}</h1>
        <div class="prop-addr">${esc(addr)}${place ? ` (${esc(place)})` : ""}${r.coord_approx ? " <span class='muted'>, location approximate</span>" : ""}</div>
        ${dev ? `<div class="prop-dev">Developer ${devLink(dev)}${r.developer_as_submitted ? ` <span class="muted" title="The atlas groups a developer's spellings and single-deal companies under one name">(as submitted: ${esc(r.developer_as_submitted)})</span>` : ""}</div>` : ""}
        <div class="prop-tags">
          ${statusPill(r.status)}
          <span class="tag ${r.credit === "9%" ? "tag-9" : "tag-4"}">${r.year} ${r.credit}</span>${r.twin ? '<span class="tag tag-twin">twin</span>' : ""}
          ${r.app_no ? `<span>Application <b>${esc(r.app_no)}</b></span>` : ""}
          ${score}
          ${r.tenancy ? `<span>${esc(r.tenancy === "HFOP" ? "HFOP (housing for older persons)" : r.tenancy)}</span>` : ""}
          ${r.construction ? `<span>${esc(r.construction)}</span>` : ""}
          ${r.total_units ? `<span><b>${int(r.total_units)}</b> units</span>` : ""}
          ${r.section8 ? `<span class="tag tag-hap">HAP contract</span>` : r.pbra_claimed ? `<span class="tag tag-pbra">PBRA</span>` : ""}
        </div>
        ${docLinks(r)}
      </div>
      <div class="prop-map">
        <div id="minimap"${r.lat ? "" : ' class="no-location"'}>${r.lat ? "" : "No location for this application"}</div>
        <div class="prop-map-links"><a href="${gmaps}" target="_blank" rel="noopener">Google Maps</a>${r.lat && !r.coord_approx ? ` <a href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${r.lat},${r.lon}" target="_blank" rel="noopener">Street View</a>` : ""}</div>
      </div>
    </div>`;
  }
  function depthNote(r) {
    const full = r.data_depth && r.data_depth.startsWith("Full");
    let title, text;
    if (r.state === "OH") {
      title = "Proposal summary";
      text = "OHFA posts a few-page proposal summary for each application, not the full application. Figures are as submitted by the developer in that summary, not OHFA's underwriting." +
        (r.status_source ? ` Status from OHFA's ${esc(r.status_source.split(":")[0].replace(/\.(xlsx|pdf)$/, "").replace(/-/g, " "))}.` : r.credit === "4%" && /only/.test(r.program || "") ? " Non-competitive 4% deals have no OHFA award list, so they show as Applied." : "");
    } else if (r.state === "VA") {
      title = full ? "Full application" : r.data_depth && r.data_depth.startsWith("Scanned") ? "Scanned application" : "Rankings only";
      text = full ? "Figures are as submitted by the applicant in Virginia Housing's Application for Reservation, not underwritten or final. 4% bond applications may have changed before the 42M letter." +
          (/OCR/.test(r.data_depth) ? " Virginia Housing posted this one as a scan; it was read by OCR, so check key figures against the source file." : "")
        : title === "Scanned application" ? "Virginia Housing posted this application as a scan with no text, so its figures were not extracted. Open the source file for the details."
        : "Virginia Housing ranked this application but did not post it; only the rankings fields are available.";
    } else if (r.state === "FL") {
      title = full ? "Full application" : "Florida Housing list only";
      text = full ? "Figures are as submitted by the applicant in Florida Housing's RFA application and development cost pro forma, not the credit underwriting report's numbers. Florida's application has no operating budget; that comes later, in credit underwriting." +
          (r.check_flags && r.check_flags.includes("sources_ne_tdc") ? " The sources submitted do not cover the total development cost." : "")
        : "From Florida Housing's RFA lists (applications received, selected, invited to credit underwriting); the application package has not been read yet. Open it for the details.";
    } else if (r.state === "CA" || r.state === "TX") {
      const ag = r.state === "CA" ? "CTCAC" : "TDHCA";
      title = full ? "Full application" : `${ag} list only`;
      text = full ? (r.state === "CA" ? "Figures are as submitted by the applicant in the CTCAC application workbook, not CTCAC's underwriting or the staff report's final numbers."
            : "Figures are as submitted by the applicant in the TDHCA application (read from its imaged PDF), not TDHCA's underwriting.") +
          (r.check_flags && r.check_flags.includes("sources_ne_tdc") ? " The sources submitted do not cover the total development cost." : "")
        : `${ag} did not post a readable application for this deal; only its list fields are available.`;
    } else if (r.state !== "GA") {
      // states added from the cloud builds (MI, IN, SC, MO, OR, DC): the record says what it came from
      const ag = AGENCY(r);
      const summary = r.data_depth && /summar/i.test(r.data_depth);
      title = full ? "Full application" : r.state === "DC" ? "Awards and pipeline" : summary ? "Application summary" : "List only";
      text = full ? `Figures are as submitted by the applicant in the application ${ag} posted, not ${ag}'s underwriting or final numbers.` +
          (r.check_flags && r.check_flags.includes("sources_ne_tdc") ? " The sources submitted do not cover the total development cost." : "")
        : r.state === "DC" ? "DC posts no tax credit applications. This record is built from DHCD's and DCHFA's published awards, bond closings and pipeline reports; each figure names its source below."
        : `${esc(r.data_depth || `From ${ag}'s published lists`)}.` + (summary ? ` Figures are as ${ag} summarised the application, not the application itself.` : " Open the source for anything else.");
      if (r.additional_credit) text += " This is a request for additional credit on a deal awarded in an earlier round; the credit shown is the extra amount only.";
    } else {
      title = full ? "Full application" : "DCA list only";
      text = full ? "Figures are as submitted by the applicant in DCA's core application, not underwritten or final. DCA blanks the ownership tab in every public file."
        : "DCA did not post a core application for this deal; only the application and award list fields are available.";
    }
    return `<section class="sec depth-note"><b>${title}</b> ${text}</section>`;
  }
  function minimap(r) {
    if (!r.lat || !window.maplibregl) return;
    const m = new maplibregl.Map({ container: "minimap", style: CFG.basemapStyle, center: [r.lon, r.lat], zoom: r.coord_approx ? 11 : 14, attributionControl: { compact: true }, scrollZoom: false });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    m.on("load", () => { Atlas.strongBorders(m); Atlas.addSatellite(m, "atlasSatProperty", true); });  // the site from above by default
    const el = document.createElement("div");
    el.className = "pin pin-" + (r.status === "Awarded" ? "awarded" : r.status === "Not awarded" || r.status === "Withdrawn" ? "not" : "pending");
    new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat([r.lon, r.lat]).addTo(m);
  }

  function figures(r) {
    const items = [
      ["Total units", int(r.total_units), r.li_units != null ? `${int(r.li_units)} low-income` : null],
      ["Credits requested", money(r.credits_requested), "annual"],
      ["Credits awarded", money(r.credits_awarded), r.credits_awarded ? (r.award_note ? `annual, ${r.award_note}` : r.award_partial ? "annual, partial award" : "annual") : null],
      ["Bond amount", money(r.bond_amount), null],
      ["Total development cost", money(r.tdc), null],
      ["TDC per unit", money(r.tdc_per_unit), null],
      ["Base hard costs per unit", money(r.base_hard_cost_per_unit), r.state === "OH" ? "hard construction" : "buildings only"],
      ["Total hard costs per unit", money(r.hard_cost_per_unit), "with site work and contractor fees"],
      ["Operating expenses", money(r.opex_total), r.opex_per_unit ? `${money(r.opex_per_unit)} per unit` : null],
      ["Net operating income", money(r.noi), r.dcr != null ? `${r.dcr.toFixed(2)} DCR` : null],
      ["Developer fee", money(r.developer_fee), r.ddf_detail && r.ddf_detail.amount ? `${money(r.ddf_detail.amount)} deferred` : null],
      // DCA's template quotes the combined federal + state price per $1 of federal credit; show the federal price first.
      // Virginia's quotes the federal price alone (state HOTC credits are priced separately).
      ...(r.state === "VA" || r.state === "OH" || r.state === "CA" || r.state === "TX" || r.state === "FL"
        ? (r.equity_price != null ? [["Federal credit price", "$" + r.equity_price.toFixed(2), r.hotc && r.hotc.price ? `per $1 of credit; HOTC $${r.hotc.price.toFixed(2)}`
            : r.equity_price_state ? `per $1 of credit; state credit $${Number(r.equity_price_state).toFixed(2)}`
            : r.equity_price_derived ? "per $1 of credit, from the summary's equity and credits" : "per $1 of credit"]] : [])
        : r.equity_price_federal != null
        ? [["Federal credit price", "$" + r.equity_price_federal.toFixed(2), r.equity_price != null && r.equity_price > r.equity_price_federal ? `plus state credit $${(r.equity_price - r.equity_price_federal).toFixed(2)}, $${r.equity_price.toFixed(2)} combined` : "per $1 of credit"]]
        : r.equity_price != null ? [["Equity price, combined", "$" + r.equity_price.toFixed(2), "federal and state credits per $1 of federal credit"]] : []),
      ["State credits (HOTC)", r.hotc && r.hotc.credits ? money(r.hotc.credits) : null, r.hotc_status ? `annual, ${r.hotc_status.toLowerCase()}` : "annual"],
      ["Ohio LIHTC requested", r.ohio_credits_10yr ? money(r.ohio_credits_10yr) : null, "10-year total"],
      ["Units with rental subsidy", r.state === "OH" && r.rental_subsidy_units ? int(r.rental_subsidy_units) : null, "as reported"],
      // Florida's state soft loans, as requested on Florida Housing's lists
      ["SAIL requested", r.sail_request ? money(r.sail_request) : null, r.eli_request ? `plus ELI ${money(r.eli_request)}` : "state loan"],
      ["Bonds requested (MMRB)", r.state === "FL" && r.mmrb_request ? money(r.mmrb_request) : null, "Florida Housing bonds"],
      ["Other state soft funds requested", r.state === "FL" ? (money((r.home_arp_request || 0) + (r.rrlp_request || 0) + (r.cdbg_dr_request || 0) + (r.nhtf_request || 0)) === "$0" ? null
        : money((r.home_arp_request || 0) + (r.rrlp_request || 0) + (r.cdbg_dr_request || 0) + (r.nhtf_request || 0))) : null,
        [r.home_arp_request ? "HOME-ARP" : null, r.rrlp_request ? "RRLP" : null, r.cdbg_dr_request ? "CDBG-DR" : null, r.nhtf_request ? "NHTF" : null].filter(Boolean).join(", ")],
      ["Bonds requested", r.bond_request && r.state !== "FL" ? money(r.bond_request) : null, "tax-exempt bonds"],
      ["Bonds approved", money(r.bonds_awarded || r.bond_amount_approved), r.state === "MO" ? "MHDC" : r.state === "IN" ? "IHCDA" : null],
      ["Proposed rents", r.rent_min && r.rent_max ? `${money(r.rent_min)} to ${money(r.rent_max)}` : null, "per month, across unit types"],
      ["Credits per unit", r.credits_per_unit && !r.additional_credit ? money(r.credits_per_unit) : null, "annual, requested"],
      ["Federal equity", r.state === "DC" || r.state === "OR" ? money(r.fed_equity || r.lihtc_equity) : null, r.state === "OR" ? "as approved by OHCS" : "as published"],
      r.avg_income_pct != null ? ["Average income", r.avg_income_pct + "% AMI", r.set_aside_election]
        : ["Income averaging", r.avg_income ? "Yes" : null, "average income test elected"],
    ].filter((x) => x[1] != null);
    if (!items.length) return "";
    return `<section class="sec"><h2>Key figures<small>as submitted</small></h2><dl class="figures">${
      items.map(([k, v, sub]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}${sub ? `<small>${esc(sub)}</small>` : ""}</dd></div>`).join("")
    }</dl></section>`;
  }

  const brLabel = (b) => (b === "0BR" ? "Studio" : b.replace("BR", " BR"));
  // Virginia applications whose Unit Details page was printed as an image: bedrooms and income levels separately
  function unitMixSplit(r) {
    const br = r.unit_mix_by_bedroom, inc = r.income_levels;
    if (!br && !inc) return "";
    const tbl = (head, obj, label) => `<table class="t t-half"><thead><tr><th>${head}</th><th class="n">Units</th></tr></thead><tbody>${
      Object.entries(obj).map(([k, n]) => `<tr><td>${esc(label(k))}</td><td class="n">${int(n)}</td></tr>`).join("")}</tbody></table>`;
    const incLabel = (k) => (k === "Mkt" ? "Market rate" : k === ">60" ? "Above 60% AMI" : k === "30" && r.state === "VA" ? "30% AMI or less" : `${k}% AMI`);
    return `<section class="sec"><h2>Unit mix<small>by bedrooms and by income level; the application's unit grid is an image</small></h2>
      <div class="half-tables">${br ? tbl("Bedrooms", br, brLabel) : ""}${inc ? tbl("Income level", inc, incLabel) : ""}</div></section>`;
  }
  // Virginia's unit grid: one row per unit type with size and proposed rent
  function unitRents(r) {
    const d = r.unit_details;
    if (!d || !d.length) return "";
    const rows = d.map((u) => `<tr><td>${esc(u.type)}</td><td>${esc(u.target)}</td><td class="n">${int(u.units)}</td><td class="n">${u.sf ? int(u.sf) : ""}</td><td class="n">${u.rent ? money(u.rent) : ""}</td><td class="n muted">${u.rent && u.sf ? "$" + (u.rent / u.sf).toFixed(2) : ""}</td></tr>`).join("");
    return `<section class="sec"><h2>Rents<small>proposed monthly rent per unit, as submitted</small></h2>
      <table class="t"><thead><tr><th>Unit type</th><th>Target</th><th class="n">Units</th><th class="n">Sq ft</th><th class="n">Rent</th><th class="n">Per sq ft</th></tr></thead><tbody>${rows}</tbody></table></section>`;
  }
  function unitMix(r) {
    const mix = r.unit_mix;
    if (!mix || !Object.keys(mix).length) return unitMixSplit(r);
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
    const amiLabel = (a) => (isNaN(parseFloat(a)) ? (a === "N/A-CS" ? "Common space" : a === "Mkt" ? "Market" : a) : `${parseFloat(a)}% AMI`);
    let total = 0;
    const colTot = {};
    const rows = B.map((b) => {
      let t = 0;
      const tds = A.map((a) => { const n = cell[`${a}|${b}`] || 0; t += n; colTot[a] = (colTot[a] || 0) + n; return `<td class="n">${n || '<span class="muted">·</span>'}</td>`; }).join("");
      total += t;
      return `<tr><td>${brLabel(b)}</td>${tds}<td class="n">${t}</td></tr>`;
    }).join("");
    // Virginia: when the grid adds up to fewer units than the application, part of it was printed as an image
    const mismatch = (r.check_flags && r.check_flags.includes("unit_mix_ne_total")) || (r.state === "VA" && r.total_units && total && total < r.total_units);
    return `<section class="sec"><h2>Unit mix<small>${total} units in the ${r.state === "VA" ? "unit grid" : "rent schedule"}</small></h2>
      <table class="t"><thead><tr><th>Bedrooms</th>${A.map((a) => `<th class="n">${esc(amiLabel(a))}</th>`).join("")}<th class="n">Total</th></tr></thead>
      <tbody>${rows}<tr class="total"><td>Total</td>${A.map((a) => `<td class="n">${colTot[a] || 0}</td>`).join("")}<td class="n">${total}</td></tr></tbody></table>
      ${r.pbra_units ? `<p>${int(r.pbra_units)} units with project-based rental assistance.</p>` : ""}
      ${mismatch ? (r.state === "VA" && total < r.total_units
        ? `<p class="check-note">Only ${total} of the application's ${int(r.total_units)} units could be read: part of the unit grid was printed as an image. Check the source file for the rest of the mix.</p>`
        : `<p class="check-note">The rent schedule rows the extractor read add up to ${total} units, but the application states ${int(r.total_units)}. Check the source file before relying on the mix.</p>`) : ""}
    </section>`;
  }

  function sources(r) {
    const srcs = (r.perm_sources || []).filter((s) => s.amount || s.lender);
    if (!srcs.length) return "";
    const total = srcs.reduce((a, s) => a + (s.amount || 0), 0);
    const bar = srcs.filter((s) => s.amount > 0).map((s) => `<i style="width:${(100 * s.amount / total).toFixed(2)}%;background:${SRC_COLOR[s.type] || "#eee"}" title="${esc(srcLabel(s, r))}"></i>`).join("");
    const rows = srcs.map((s) => `<tr>
      <td><span class="swatch" style="background:${SRC_COLOR[s.type] || "#eee"}"></span>${esc(srcLabel(s, r))}</td>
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
      ${flagged ? `<p class="check-note">The lines above add to ${money(total)} but the application's own total permanent financing is ${money(r.sources_total_template)}; a line was missed in extraction. Check the source file.</p>`
        : unbalanced && /OCR/.test(r.data_depth || "") ? `<p class="check-note">These sources fall ${money(Math.abs(gap))} ${gap < 0 ? "short of" : "over"} total development cost. This application was read by OCR from a scan, so a line was probably misread or missed; check the source file.</p>`
        : unbalanced && r.state === "VA" ? `<p class="check-note">These sources differ from total development cost by ${money(Math.abs(gap))}. Check the source file; a line may be missing from the extraction.</p>`
        : unbalanced ? `<p class="check-note">As submitted, permanent sources differ from total development cost by ${money(Math.abs(gap))} (the application's own surplus/shortage line).</p>` : ""}
      ${r.sources_note ? `<p class="muted">Permanent loans: ${esc(r.sources_note)}.</p>` : ""}
      ${(r.gov_sources || []).length ? `<p>Government sources checked on the application: ${r.gov_sources.map(esc).join("; ")}.</p>` : ""}
    </section>`;
  }

  // Public funding beyond the housing credits: state soft loans, trust funds, HOME, state credits, bonds; requested
  // and awarded side by side where the agency publishes both
  const MO_AWARD = { federal_9pct_credits: "Federal 9% credits", federal_4pct_credits: "Federal 4% credits", state_9pct_credits: "Missouri state credits (with 9%)",
    state_4pct_credits: "Missouri state credits (with 4%)", housing_trust_fund: "Missouri Housing Trust Fund", home: "HOME", fund_balance: "MHDC Fund Balance",
    htf: "National Housing Trust Fund", mhdc_loan: "MHDC loan" };
  function publicFunding(r) {
    const rows = [];  // [program, requested, awarded, note, source url]
    const add = (p, req, aw, note, url) => { if (req || aw) rows.push([p, req, aw, note, url]); };
    // soft-fund awards matched from the agencies' separate award lists (HOME, trust funds, state gap funds...):
    // soft_funds: [{program, agency, requested, awarded, year, round, status, source, url, note}]
    for (const f of r.soft_funds || []) {
      add(f.program + (f.agency ? ` (${f.agency})` : ""), f.requested, f.awarded,
        [f.round || f.year, f.status, f.note, f.source].filter(Boolean).join(", "), f.url);
    }
    if (r.state === "FL") {
      add("SAIL (State Apartment Incentive Loan)", r.sail_request, null, "Florida Housing");
      add("ELI (extremely low income) loan", r.eli_request, null, "Florida Housing");
      add("Multifamily mortgage revenue bonds", r.mmrb_request, null, "Florida Housing");
      add("HOME-ARP", r.home_arp_request, null); add("RRLP", r.rrlp_request, null); add("CDBG-DR", r.cdbg_dr_request, null); add("National Housing Trust Fund", r.nhtf_request, null);
    }
    if (r.state === "IN") {
      add("IHCDA Development Fund", r.devfund_request, r.devfund_awarded);
      add("HOME", r.home_request, r.home_awarded);
      add("Housing Trust Fund", r.htf_request, r.htf_awarded);
      add("Indiana Affordable and Workforce Housing Tax Credit (state)", r.awhtc_request, r.awhtc_awarded,
        [r.awhtc_annual ? `${money(r.awhtc_annual)} a year` : null, r.awhtc_price ? `price $${Number(r.awhtc_price).toFixed(2)}` : null, r.awhtc_investor ? `investor ${r.awhtc_investor}` : null].filter(Boolean).join(", "));
      add("Tax-exempt bonds", null, r.bonds_awarded);
      if (r.rental_assistance_requested) rows.push(["Rental assistance", "requested", null, typeof r.rental_assistance_requested === "string" ? r.rental_assistance_requested : ""]);
    }
    if (r.state === "MO") {
      for (const l of r.mhdc_loans_requested || []) add(l.program === "HOME" ? "HOME (MHDC)" : `${l.program} (MHDC)`, l.amount, null);
      if (!(r.mhdc_loans_requested || []).length) { add("HOME (MHDC)", r.home_request, null); add("MHDC Fund Balance", r.fund_balance_request, null); add("Other MHDC loan", r.mhdc_other_request, null); }
      for (const [k, v] of Object.entries(r.awards || {})) if (!/credits/.test(k) || /state/.test(k)) add(MO_AWARD[k] || k.replace(/_/g, " "), null, v, "MHDC approval");
      add("Tax-exempt bonds", null, r.bond_amount_approved, "approved");
    }
    if (r.state === "OR") {
      for (const [k, v] of Object.entries(r.ohcs_request || {})) if (!/LIHTC/.test(k)) add(k, v, null, "requested from OHCS");
      for (const f of r.ohcs_funding || []) add(f.program, null, f.amount, "approved, OHCS funding dashboard");
      if (r.oahtc_requested) rows.push(["Oregon Affordable Housing Tax Credit (OAHTC)", "requested", null, "interest rate buy-down"]);
    }
    if (r.state === "DC" && !(r.soft_funds || []).length) {  // with soft_funds, those rows (dated, by closing) replace these
      add("Housing Production Trust Fund loan", null, r.hptf_loan, r.hptf_loan_source ? r.hptf_loan_source.split(";")[0] : "DHCD");
      add("Tax-exempt bonds (DCHFA)", r.bond_request, null, r.bond_request_source || r.bond_amount_source);
      add("DC housing tax credit equity", null, r.dc_lihtc_equity, r.dc_lihtc_equity_source);
    }
    if (r.state === "ME") add("Maine state housing tax credits", null, r.state_credits_awarded, "as listed by MaineHousing, with tax-exempt financing");
    if (r.state === "SC") add("South Carolina state housing credits", r.state_credits_requested_form, null, "annual, as requested");
    if (r.hotc && r.hotc.credits) add("Virginia Housing Opportunity Tax Credit", r.hotc.credits, null, r.hotc_status || "");
    if (r.ohio_credits_10yr) add("Ohio LIHTC (state)", r.ohio_credits_10yr, null, "10-year total");
    for (const [k, v] of Object.entries(r.gov_funds || {})) add(k, v, null, "in the financing plan");
    if (!rows.length) return "";
    const cell = (v) => (typeof v === "number" ? money(v) : v ? esc(v) : '<span class="muted">·</span>');
    const hasReq = rows.some((x) => x[1]), hasAw = rows.some((x) => x[2]);
    return `<section class="sec"><h2>Public funding<small>beyond the federal credits, as published</small></h2>
      <table class="t"><thead><tr><th>Program</th>${hasReq ? '<th class="n">Requested</th>' : ""}${hasAw ? '<th class="n">Awarded or approved</th>' : ""}<th>Note</th></tr></thead><tbody>${
        rows.map(([p, req, aw, note, url]) => `<tr><td>${esc(p)}</td>${hasReq ? `<td class="n">${cell(req)}</td>` : ""}${hasAw ? `<td class="n">${cell(aw)}</td>` : ""}<td class="muted">${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(note || "source")}</a>` : esc(note || "")}</td></tr>`).join("")
      }</tbody></table></section>`;
  }

  // DC: every dated mention of the project in the documents the record was built from
  function timeline(r) {
    const tl = (r.timeline || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    if (!tl.length) return "";
    return `<section class="sec"><h2>Record<small>each published mention, newest first</small></h2>
      <table class="t"><thead><tr><th>Date</th><th>Stage</th><th>Detail</th><th>Source</th></tr></thead><tbody>${
        tl.map((e) => `<tr><td class="nowrap">${esc(e.date || "")}</td><td>${esc(e.stage || "")}</td><td>${esc(e.detail || "")}</td><td>${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.source || "source")}</a>` : esc(e.source || "")}</td></tr>`).join("")
      }</tbody></table></section>`;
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
  // Virginia's budget page groups lines differently; its management fee sits inside Administrative.
  const OPEX_GROUPS_VA = [
    ["Administrative", "sub_admin", ["management_fee", "office_salaries", "mgmt_salaries", "staff_unit", "office_supplies", "office_apartment", "advertising", "legal", "auditing", "bookkeeping", "telephone", "monitoring_fee", "misc_admin"],
      { management_fee: "Management fee", office_salaries: "Office salaries", mgmt_salaries: "Manager salaries", staff_unit: "Staff unit", office_supplies: "Office supplies", office_apartment: "Office or model unit", advertising: "Advertising", legal: "Legal", auditing: "Auditing", bookkeeping: "Bookkeeping", telephone: "Telephone", monitoring_fee: "Tax credit monitoring", misc_admin: "Other" }],
    ["Utilities", "sub_utilities", ["electricity", "gas", "water", "sewer", "fuel_oil"], { electricity: "Electricity", gas: "Gas", water: "Water", sewer: "Sewer", fuel_oil: "Fuel oil" }],
    ["Operating and maintenance", "sub_maintenance", ["repairs_material", "repairs_contract", "janitor_payroll", "janitor_supplies", "janitor_contract", "grounds_payroll", "grounds_supplies", "grounds_contract", "security", "trash", "extermination", "elevator", "hvac", "pool", "snow", "decorating_payroll", "decorating_contract", "decorating_supplies", "misc_maintenance"],
      { repairs_material: "Repairs, materials", repairs_contract: "Repairs, contract", janitor_payroll: "Janitor payroll", janitor_supplies: "Janitor supplies", janitor_contract: "Janitor contract", grounds_payroll: "Grounds payroll", grounds_supplies: "Grounds supplies", grounds_contract: "Grounds contract", security: "Security", trash: "Trash", extermination: "Extermination", elevator: "Elevator", hvac: "Heating and cooling", pool: "Pool", snow: "Snow removal", decorating_payroll: "Decorating payroll", decorating_contract: "Decorating contract", decorating_supplies: "Decorating supplies", misc_maintenance: "Other" }],
    ["Taxes and insurance", "sub_taxes_insurance", ["real_estate_taxes", "insurance", "payroll_taxes", "health_insurance", "workers_comp", "fidelity_bond", "other_insurance", "misc_taxes"],
      { real_estate_taxes: "Real estate taxes", insurance: "Property and liability insurance", payroll_taxes: "Payroll taxes", health_insurance: "Health insurance and benefits", workers_comp: "Workers' compensation", fidelity_bond: "Fidelity bond", other_insurance: "Other insurance", misc_taxes: "Other taxes" }],
  ];
  function operating(r) {
    const ox = r.opex, pf = r.proforma || {};
    const va = r.state === "VA";
    if (!ox && !pf.noi && !r.gross_rent_annual) return "";
    const u = r.total_units || null;
    const per = (v) => (u && v != null ? `<td class="n muted">${money(v / u)}</td>` : "<td></td>");
    const line = (label, v, cls = "") => (v == null ? "" : `<tr class="${cls}"><td>${label}</td><td class="n">${money(v)}</td>${per(v)}</tr>`);
    let rows = "";
    rows += line("Gross rent, all units", r.gross_rent_annual);
    rows += line("Ancillary income", r.ancillary_income);
    if (pf.vacancy != null) rows += line("Vacancy allowance", pf.vacancy);
    if (pf.egi != null) rows += line("Effective gross income", pf.egi, "total");
    if (pf.vacancy == null && pf.egi != null && r.gross_rent_annual && r.state === "OH") {
      // Ohio summaries give gross rent and EGI; the difference is the vacancy allowance (and any other income)
      rows = rows.replace(/<tr class="total"><td>Effective gross income[\s\S]*$/, "");
      rows += line("Vacancy allowance", pf.egi - r.gross_rent_annual) + line("Effective gross income", pf.egi, "total");
    }
    if (ox && r.state === "OH") {
      // Ohio's consolidated operating budget: one line per category, as the summary gives them
      for (const [k, label] of [["admin", "Administrative"], ["management_fee", "Property management fee"], ["utilities", "Owner-paid utilities"],
        ["maintenance", "Maintenance"], ["assisted_living", "Assisted living services"], ["real_estate_taxes", "Real estate taxes"],
        ["insurance", "Property and liability insurance"], ["taxes_insurance", "Taxes and insurance"], ["other_taxes_insurance", "Other insurance and taxes"],
        ["replacement_reserve", "Replacement reserve contributions"], ["reserves_other", "Reserves and other expenses"]]) {
        if (ox[k]) rows += line(label, ox[k]);
      }
      if (ox.operating_subsidy) rows += line("Operating subsidy (offset)", -ox.operating_subsidy);
      rows += line("Total operating expenses", ox.total_annual, "total");
    } else if (ox) {
      for (const [name, subKey, keys, labels] of va ? OPEX_GROUPS_VA : OPEX_GROUPS) {
        const sub = ox[subKey];
        const items = keys.filter((k) => ox[k] != null && (!va || ox[k] !== 0));
        if (sub == null && !items.length) continue;
        const detail = items.map((k) => `${labels[k]} ${money(ox[k])}`).join(", ");
        rows += `<tr><td>${name}${detail ? `<div class="muted small">${esc(detail)}</div>` : ""}</td><td class="n">${money(sub != null ? sub : items.reduce((a, k) => a + ox[k], 0))}</td>${per(sub != null ? sub : items.reduce((a, k) => a + ox[k], 0))}</tr>`;
      }
      if (!va) rows += line("Management fee", ox.management_fee);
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
    // Ohio's proposal summary groups (acquisition and developer fee share Virginia's keys)
    ["predevelopment", "Pre-development"], ["site_development", "Site development"], ["hard_construction", "Hard construction"],
    ["financing", "Financing and interim costs"], ["professional_fees", "Professional fees"], ["agency_fees", "OHFA and other fees"],
    ["reserves", "Capitalized reserves"],
    // Virginia's Development Summary groups
    ["acquisition", "Acquisition"], ["improvements", "Construction (improvements)"],
    ["gc_overhead_profit", "Contractor general requirements, overhead and profit"], ["other_contract", "Other contract costs"],
    ["owner_costs", "Owner costs (soft costs, financing, reserves)"], ["developer_fee", "Developer fee"],
  ];
  const USES_BY_STATE = {
    CA: [["sub_acquisition", "Acquisition"], ["sub_rehab", "Rehabilitation"], ["relocation", "Relocation"], ["sub_new_construction", "New construction"],
      ["sub_architectural", "Architectural"], ["survey_engineering", "Survey and engineering"], ["sub_construction_interest", "Construction interest and fees"],
      ["sub_perm_financing", "Permanent financing"], ["sub_legal", "Legal"], ["sub_reserves", "Reserves"], ["sub_contingency", "Contingency"],
      ["sub_other", "Other project costs"], ["sub_developer", "Developer costs"]],
    TX: [["sub_acquisition", "Acquisition"], ["sub_offsites", "Off-site work"], ["sub_site_work", "Site work"], ["sub_site_amenities", "Site amenities"],
      ["sub_building", "Building costs"], ["contingency", "Hard cost contingency"], ["sub_contractor_fees", "Contractor general requirements, overhead and profit"],
      ["sub_soft", "Soft costs"], ["sub_financing", "Financing"], ["sub_developer_fee", "Developer fee"], ["sub_reserves", "Reserves"]],
    // Florida's development cost pro forma: these add up to total development cost
    FL: [["total_construction", "Construction, with the general contractor's fee"], ["hard_contingency", "Hard cost contingency"],
      ["general_dev_costs", "General development costs"], ["soft_contingency", "Soft cost contingency"], ["financial_costs", "Financing costs"],
      ["existing_buildings", "Acquisition of existing buildings"], ["other_acquisition", "Other acquisition costs"],
      ["developer_fee", "Developer fee"], ["odr", "Operating deficit reserve"], ["land", "Land"]],
  };
  // Indiana's Form A sections a to k; South Carolina's lines carry their group names
  const IN_SECTIONS = { a: "Acquisition", b: "Site work outside the construction contract", c: "Construction contract",
    d: "Design and engineering", e: "Other soft costs and fees", f: "Construction financing", g: "Permanent financing",
    h: "IHCDA fees, studies and soft cost contingency", i: "Syndication and organizational", j: "Developer fee", k: "Reserves" };
  function linesBudget(r) {
    const u = r.uses, tdc = u.tdc || r.tdc, units = r.total_units || null;
    const groups = new Map();
    for (const [sec, label, amt] of u.lines) {
      const name = r.state === "IN" ? IN_SECTIONS[sec] || sec : sec;
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push([String(label).replace(/\*+$/, "").trim(), amt]);
    }
    const rows = [...groups].map(([name, items]) => {
      const sum = items.reduce((a, [, v]) => a + (v || 0), 0);
      if (!sum) return "";
      const detail = items.filter(([, v]) => v).map(([l, v]) => `${l} ${money(v)}`).join(", ");
      return `<tr><td>${esc(name)}${items.filter(([, v]) => v).length > 1 || (items[0] && items[0][0] !== name) ? `<div class="muted small">${esc(detail)}</div>` : ""}</td><td class="n">${money(sum)}</td><td class="n muted">${tdc ? (100 * sum / tdc).toFixed(1) + "%" : ""}</td><td class="n muted">${units ? money(sum / units) : ""}</td></tr>`;
    }).join("");
    const per = (v) => (units ? `, ${money(v / units)} per unit` : "");
    const gc = ["general_requirements", "contractor_overhead", "contractor_profit", "builder_overhead", "builder_profit"].reduce((a, k) => a + (u[k] || 0), 0);
    const base = (u.total_hard_costs || 0) - gc - (u.hard_contingency || 0);
    return `<section class="sec"><h2>Development budget<small>every line of the application's budget, as submitted</small></h2>
      <table class="t"><thead><tr><th>Use</th><th class="n">Amount</th><th class="n">Share</th><th class="n">Per unit</th></tr></thead>
      <tbody>${rows}<tr class="total"><td>Total development cost</td><td class="n">${money(tdc)}</td><td class="n">100%</td><td class="n">${units && tdc ? money(tdc / units) : ""}</td></tr></tbody></table>
      ${u.total_hard_costs ? `<p>Total construction hard costs ${money(u.total_hard_costs)}${per(u.total_hard_costs)}${gc && base > 0 ? `; the contractor's general requirements, overhead and profit ${money(gc)} (${(100 * gc / base).toFixed(1)}% of the work they are charged on)` : ""}.</p>` : ""}
      ${u.eligible_basis ? `<p>Eligible basis ${money(u.eligible_basis)}${u.ineligible_costs ? `; ineligible costs ${money(u.ineligible_costs)}` : ""}.</p>` : ""}</section>`;
  }
  function development(r) {
    const u = r.uses;
    if (!u) return "";
    if (!USES_BY_STATE[r.state] && Array.isArray(u.lines) && u.lines.length) return linesBudget(r);
    const tdc = u.tdc || r.tdc;
    const units = r.total_units || null;
    const rows = (USES_BY_STATE[r.state] || USES_LABELS).filter(([k]) => u[k] != null && u[k] !== 0).map(([k, label]) => {
      let detail = "";
      const pct = (v, base) => (base && v ? ` (${(100 * v / base).toFixed(1)}%)` : "");
      if (r.state === "CA" && (k === "sub_new_construction" || k === "sub_rehab")) {
        const s = k === "sub_new_construction" ? "new" : "rehab", base = (u["structures_" + s] || 0) + (u["site_work_" + s] || 0);
        detail = [u["structures_" + s] ? `structures ${money(u["structures_" + s])}` : null, u["site_work_" + s] ? `site work ${money(u["site_work_" + s])}` : null,
          u["general_requirements_" + s] ? `general requirements ${money(u["general_requirements_" + s])}${pct(u["general_requirements_" + s], base)}` : null,
          u["contractor_overhead_" + s] ? `overhead ${money(u["contractor_overhead_" + s])}${pct(u["contractor_overhead_" + s], base)}` : null,
          u["contractor_profit_" + s] ? `profit ${money(u["contractor_profit_" + s])}${pct(u["contractor_profit_" + s], base)}` : null,
          u["prevailing_wages_" + s] ? `prevailing wages ${money(u["prevailing_wages_" + s])}` : null].filter(Boolean).join(", ");
      }
      if (r.state === "CA" && k === "sub_contingency") detail = [u.hard_contingency ? `hard ${money(u.hard_contingency)}` : null, u.soft_contingency ? `soft ${money(u.soft_contingency)}` : null].filter(Boolean).join(", ");
      if (r.state === "CA" && k === "sub_developer" && u.developer_fee) detail = `developer fee ${money(u.developer_fee)}`;
      if (r.state === "TX" && k === "sub_acquisition") detail = [u.site_acquisition ? `land ${money(u.site_acquisition)}` : null, u.building_acquisition ? `buildings ${money(u.building_acquisition)}` : null].filter(Boolean).join(", ");
      if (r.state === "TX" && k === "sub_contractor_fees") {
        const base = u.building_and_site;
        detail = [u.general_requirements ? `general requirements ${money(u.general_requirements)}${pct(u.general_requirements, base)}` : null,
          u.builder_overhead ? `overhead ${money(u.builder_overhead)}${pct(u.builder_overhead, base)}` : null,
          u.builder_profit ? `profit ${money(u.builder_profit)}${pct(u.builder_profit, base)}` : null].filter(Boolean).join(", ");
      }
      if (r.state === "TX" && k === "sub_financing" && u.construction_interest) detail = `construction interest ${money(u.construction_interest)}`;
      if (r.state === "FL" && k === "total_construction") {
        const gc = u.actual_construction != null ? u.total_construction - u.actual_construction : null;  // GR, overhead and profit in one line
        detail = [u.new_rental_units ? `new units ${money(u.new_rental_units)}` : null, u.rehab_units ? `rehab of units ${money(u.rehab_units)}` : null,
          u.rehab_common ? `rehab of common areas ${money(u.rehab_common)}` : null, u.accessory_buildings ? `accessory buildings ${money(u.accessory_buildings)}` : null,
          u.recreational_amenities ? `amenities ${money(u.recreational_amenities)}` : null, u.commercial ? `commercial ${money(u.commercial)}` : null,
          u.site_work ? `site work ${money(u.site_work)}` : null, u.off_site ? `off-site work ${money(u.off_site)}` : null,
          u.demolition ? `demolition ${money(u.demolition)}` : null, u.other_construction ? `other ${money(u.other_construction)}` : null,
          gc ? `general contractor's fee ${money(gc)}${pct(gc, u.actual_construction)}` : null].filter(Boolean).join(", ");
      }
      if (r.state === "FL" && k === "general_dev_costs") detail = [u.impact_fees ? `impact fees ${money(u.impact_fees)}` : null, u.fhfc_fees ? `Florida Housing fees ${money(u.fhfc_fees)}` : null].filter(Boolean).join(", ");
      if (r.state === "FL" && k === "financial_costs" && u.construction_interest) detail = `construction interest ${money(u.construction_interest)}`;
      if (k === "sub_acquisition") detail = [u.land != null ? `land ${money(u.land)}` : null, u.existing_structures ? `buildings ${money(u.existing_structures)}` : null].filter(Boolean).join(", ");
      if (k === "sub_structures") detail = [u.structures_new ? `new ${money(u.structures_new)}` : null, u.structures_rehab ? `rehab ${money(u.structures_rehab)}` : null].filter(Boolean).join(", ");
      if (k === "sub_contractor_services") detail = [u.builder_profit != null ? `profit ${money(u.builder_profit)}` : null, u.builder_overhead != null ? `overhead ${money(u.builder_overhead)}` : null, u.general_requirements != null ? `general requirements ${money(u.general_requirements)}` : null].filter(Boolean).join(", ");
      if (k === "sub_construction_financing" && u.construction_interest) detail = `interest ${money(u.construction_interest)}`;
      if (k === "sub_developer_fee") detail = [u.developer_profit != null ? `profit ${money(u.developer_profit)}` : null, u.developer_overhead != null ? `overhead ${money(u.developer_overhead)}` : null, u.consultant_fee ? `consultant ${money(u.consultant_fee)}` : null].filter(Boolean).join(", ");
      if (k === "sub_reserves") detail = [u.operating_deficit_reserve ? `operating deficit ${money(u.operating_deficit_reserve)}` : null, u.rent_up_reserve ? `rent-up ${money(u.rent_up_reserve)}` : null, u.replacement_reserve ? `replacement ${money(u.replacement_reserve)}` : null, u.ffe ? `FF&E ${money(u.ffe)}` : null].filter(Boolean).join(", ");
      if (k === "sub_other" && u.relocation) detail = `relocation ${money(u.relocation)}`;
      // Virginia's hard cost sheet: what the construction line is made of, and the contractor's fees as a share of
      // the structures and site work they are charged on (the 6/2/6: general requirements, overhead, profit)
      const h = r.hard_detail || {};
      if (k === "improvements" && r.hard_detail) {
        const site = h.total_land_improvements != null ? h.total_land_improvements - (h.contingency || 0) : null;
        detail = [h.structures_new ? `new structures ${money(h.structures_new)}` : null, h.structures_rehab ? `rehab structures ${money(h.structures_rehab)}` : null,
          h.structures_nonres ? `non-residential ${money(h.structures_nonres)}` : null, h.commercial ? `commercial ${money(h.commercial)}` : null,
          h.parking ? `parking ${money(h.parking)}` : null, site ? `site work ${money(site)}` : null, h.contingency ? `contingency ${money(h.contingency)}` : null].filter(Boolean).join(", ");
      }
      if (k === "gc_overhead_profit" && r.hard_detail) {
        const base = h.total_structure_land, share = (v) => (base && v ? ` (${(100 * v / base).toFixed(1)}%)` : "");
        detail = [h.general_requirements ? `general requirements ${money(h.general_requirements)}${share(h.general_requirements)}` : null,
          h.builder_overhead ? `overhead ${money(h.builder_overhead)}${share(h.builder_overhead)}` : null,
          h.builder_profit ? `profit ${money(h.builder_profit)}${share(h.builder_profit)}` : null].filter(Boolean).join(", ");
      }
      return `<tr><td>${label}${detail ? `<div class="muted small">${esc(detail)}</div>` : ""}</td><td class="n">${money(u[k])}</td><td class="n muted">${tdc ? (100 * u[k] / tdc).toFixed(1) + "%" : ""}</td><td class="n muted">${units ? money(u[k] / units) : ""}</td></tr>`;
    }).join("");
    const per = (v) => (units ? `, ${money(v / units)} per unit` : "");
    const baseNote = r.state === "OH" ? "hard construction, before site development; Ohio's summary includes contractor fees in it"
      : "the buildings, before site work, contingency and the contractor's general requirements, overhead and profit";
    const hard = (r.base_hard_costs ? `<p><b>Base hard costs ${money(r.base_hard_costs)}</b>${per(r.base_hard_costs)}: ${baseNote}.</p>` : "") +
      (u.total_hard_costs != null ? `<p>Total construction hard costs ${money(u.total_hard_costs)}${per(u.total_hard_costs)}${u.tdc_per_sf ? `; TDC ${money(u.tdc_per_sf)} per square foot` : ""}.</p>` : "");
    return `<section class="sec"><h2>Development budget<small>uses of funds, as submitted</small></h2>
      <table class="t"><thead><tr><th>Use</th><th class="n">Amount</th><th class="n">Share</th><th class="n">Per unit</th></tr></thead>
      <tbody>${rows}<tr class="total"><td>Total development cost</td><td class="n">${money(tdc)}</td><td class="n">100%</td><td class="n">${units && tdc ? money(tdc / units) : ""}</td></tr></tbody></table>${hard}</section>`;
  }
  function deferredFee(r) {
    const d = r.ddf_detail, u = r.uses || {}, pf = r.proforma || {};
    const fee = u.sub_developer_fee ?? u.developer_fee ?? r.developer_fee;
    if (!d || (!d.amount && !fee)) return "";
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

  // ---- comparable deals ----
  const COMP_COLS = ["tdc_unit", "base_hard_unit", "hard_unit", "opex_unit", "price", "devfee_pct"];
  let COMP_ALL = [], COMP_SAME = true;
  function compsSection(r, all) {
    COMP_ALL = all;
    return `<section class="sec" id="comps">${compsBody(r)}</section>`;
  }
  function compsBody(r) {
    const M = Measures;
    const found = M.comps(r, COMP_ALL, { sameState: COMP_SAME, limit: 12 });
    const cell = (m, x) => { const v = M.value(m, x); return `<td class="n">${v == null ? '<span class="muted">·</span>' : M.fmt[m.fmt](v)}</td>`; };
    const cols = COMP_COLS.map((k) => M.byKey[k]);
    const head = `<tr><th></th><th>Property</th><th class="n">Round</th><th>Status</th><th class="n">Units</th>${cols.map((m) => `<th class="n">${esc(m.label.replace(/ per unit( per year)?$/, "").replace(", share of TDC", " / TDC"))}${/per unit/.test(m.label) ? "<small>per unit</small>" : ""}</th>`).join("")}</tr>`;
    const row = (x, self, km) => `<tr${self ? ' class="comp-self"' : ""}><td>${self ? "" : `<input type="checkbox" class="comp-pick" value="${esc(x.id)}" aria-label="Compare ${esc(x.name)}">`}</td>
      <td>${self ? `<b>${esc(x.name)}</b> <span class="muted">this deal</span>` : `<a href="property.html?id=${encodeURIComponent(x.id)}">${esc(x.name)}</a>`}<div class="muted small">${esc([x.city, x.state].filter(Boolean).join(", "))}${km != null ? `, ${Math.round(km)} km away` : ""}</div></td>
      <td class="n">${x.year} ${esc(x.credit)}</td><td>${esc(x.status === "Pending / unknown" ? "Pending" : x.status)}</td><td class="n">${int(x.total_units) || ""}</td>${cols.map((m) => cell(m, x)).join("")}</tr>`;
    const median = (m) => { const v = found.map((c) => M.value(m, c.r)).filter((v) => v != null).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
    const medRow = found.length ? `<tr class="total"><td></td><td>Median of these ${found.length}</td><td></td><td></td><td></td>${cols.map((m) => { const v = median(m); return `<td class="n">${v == null ? "" : M.fmt[m.fmt](v)}</td>`; }).join("")}</tr>` : "";
    const why = [r.credit, r.construction_norm === "Rehab / preservation" ? "rehab" : (r.construction_norm || "").toLowerCase(), (r.tenancy_norm || "").replace(/ \(inferred\)/, "").toLowerCase()].filter(Boolean).join(", ");
    return `<h2>Comparable deals<small>${esc(why)}, similar size, within three years</small></h2>
      <div class="comp-bar"><div class="segmented" role="group" aria-label="Where to look">
        <button type="button" data-same="1" class="${COMP_SAME ? "is-on" : ""}">${esc(STATE(r).name)}</button><button type="button" data-same="0" class="${COMP_SAME ? "" : "is-on"}">All states</button></div>
        <span class="comp-actions"><a id="comp-go" class="btn" href="compare.html?ids=${encodeURIComponent(r.id)}">Compare selected</a>
        <button type="button" class="btn btn-link" id="comp-dl">Download (Excel)</button></span></div>
      ${found.length ? `<div class="comp-scroll"><table class="t comp-t"><thead>${head}</thead><tbody>${row(r, true)}${found.map((c) => row(c.r, false, c.km)).join("")}${medRow}</tbody></table></div>
        <p class="muted small">Closest first: years apart, size, distance, then awarded deals ahead of others. Figures as submitted; values outside a plausible range are left blank.</p>`
        : `<p class="muted">No comparable deals ${COMP_SAME ? `in ${esc(STATE(r).name)}` : "in the atlas"} with full figures. ${COMP_SAME ? "Try all states." : ""}</p>`}`;
  }
  function wireComps(r) {
    const box = document.getElementById("comps");
    if (!box) return;
    const go = () => {
      const ids = [r.id].concat([...box.querySelectorAll(".comp-pick:checked")].map((c) => c.value)).slice(0, 4);
      box.querySelector("#comp-go").href = "compare.html?ids=" + ids.map(encodeURIComponent).join(",");
    };
    box.addEventListener("change", (e) => {
      if (!e.target.classList.contains("comp-pick")) return;
      const picked = box.querySelectorAll(".comp-pick:checked");
      if (picked.length > 3) e.target.checked = false;  // this deal plus three
      go();
    });
    box.addEventListener("click", (e) => {
      const s = e.target.closest("[data-same]");
      if (s) { COMP_SAME = s.dataset.same === "1"; box.innerHTML = compsBody(r); return; }
      if (e.target.closest("#comp-dl")) {
        const found = Measures.comps(r, COMP_ALL, { sameState: COMP_SAME, limit: 12 }).map((c) => c.r);
        Measures.download(`comps-${r.name}`, [r].concat(found));
      }
    });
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
      ["Sponsor (rankings)", r.ranking_sponsor && Atlas.devKey(r.ranking_sponsor) !== Atlas.devKey(Atlas.developerOf(r)) ? esc(r.ranking_sponsor) : null],
    ]);
    // Virginia's application names the whole development team
    const roleName = (t) => (t.role.startsWith("Other") ? (t.role_detail || "Other") : t.role === "Management Entity" ? "Management" : t.role);
    const team = (r.team || []).filter((t) => t.firm || t.person).map((t) => [roleName(t),
      `${qLink(t.firm || t.person)}${t.firm && t.person ? ` <span class="muted">(${esc(t.person)})</span>` : ""}${t.related ? ' <span class="muted">related party</span>' : ""}`]);
    const teamHtml = team.length ? `<h3 class="sub">Development team</h3>${kvHtml(team)}` : "";
    return `<section class="sec"><h2>Parties</h2>${body || "<p class='muted'>No party names in the public file.</p>"}${teamHtml}</section>`;
  }
  function developerDeals(r, all) {
    const key = Atlas.devKey(Atlas.developerOf(r));
    if (!key) return "";
    const others = all.filter((x) => x.id !== r.id && Atlas.devKey(Atlas.developerOf(x)) === key).sort((a, b) => b.year - a.year || (a.name || "").localeCompare(b.name || ""));
    const name = Atlas.developerOf(r);
    if (!others.length) return `<section class="sec"><h2>Other applications by ${esc(name)}</h2><p class="muted">None in the atlas.</p></section>`;
    const rows = others.map((x) => `<tr><td><a href="property.html?id=${encodeURIComponent(x.id)}">${esc(x.name)}</a></td><td>${esc([x.city, Atlas.placeName(x), x.state].filter(Boolean).join(", "))}</td><td class="n">${x.year} ${x.credit}</td><td><span class="status-pill ${x.status === "Awarded" ? "awarded" : x.status === "Not awarded" || x.status === "Withdrawn" ? "not" : "pending"}">${esc(x.status === "Pending / unknown" ? "Pending" : x.status)}</span></td><td class="n">${int(x.total_units) || ""}</td></tr>`).join("");
    const states = [...new Set(others.map((x) => STATE(x).name))].join(" and ");
    return `<section class="sec"><h2>Other applications by ${esc(name)}<small>${others.length} in ${esc(states)}</small></h2>
      <table class="t"><thead><tr><th>Property</th><th>Where</th><th class="n">Round</th><th>Status</th><th class="n">Units</th></tr></thead><tbody>${rows}</tbody></table>
      <p><a href="index.html#dev=${encodeURIComponent(key)}">Show all of them on the map</a></p></section>`;
  }

  // The property's other applications (all rounds, both credits) and what HUD's LIHTC database says about it
  // The property's path through the rounds, under its name: "Awarded in 2025 after applying in 2023 and 2024", then
  // each application in order, with the soft funds and HUD's placed-in-service year that date the rest of its story
  function journey(r, all) {
    const byId = new Map(all.map((x) => [x.id, x]));
    const rounds = [r].concat((r.related_ids || []).map((id) => byId.get(id)).filter(Boolean))
      .sort((a, b) => a.year - b.year || a.credit.localeCompare(b.credit));
    const pis = r.placed_in_service || ((r.hud_lihtc || []).find((h) => h.relation === "placed in service") || {}).yr_pis;
    const soft = (r.soft_funds || []).filter((f) => f.year || f.round);
    if (rounds.length < 2 && !pis && !soft.length) return "";
    const yrs = (xs) => { const ys = [...new Set(xs.map((x) => x.year))]; return ys.length < 3 ? ys.join(" and ") : ys.slice(0, -1).join(", ") + " and " + ys[ys.length - 1]; };
    const awarded = rounds.filter((x) => x.status === "Awarded");
    const first = awarded[0];
    let line;
    if (first) {
      const before = rounds.filter((x) => x.year < first.year && x.status !== "Awarded");
      const after = rounds.filter((x) => x.year > first.year || (x.year === first.year && x !== first && x.status !== "Awarded"));
      line = `Awarded ${first.credit} credits in ${first.year}` + (before.length ? ` after applying in ${yrs(before)}` : rounds.length > 1 ? " on its first application" : "") +
        (after.length ? `; applied again in ${yrs(after)}` : "") + ".";
    } else {
      const pend = rounds.filter((x) => !/Not awarded|Withdrawn/.test(x.status));
      line = rounds.length > 1 ? `Applied ${rounds.length} times, in ${yrs(rounds)}; not awarded${pend.length ? " so far" : ""}.` : "";
    }
    if (pis) line += ` HUD lists it as placed in service in ${pis}.`;
    const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
    const cls = (x) => (x.status === "Awarded" ? "awarded" : /Not awarded|Withdrawn/.test(x.status) ? "not" : "pending");
    const steps = rounds.map((x) => {
      const inner = `<b>${x.year} ${esc(x.credit)}</b> ${esc(x.status === "Pending / unknown" ? "Pending" : x.status)}${norm(x.name) !== norm(r.name) ? `<small>${esc(x.name)}</small>` : ""}`;
      return x === r ? `<span class="j-step ${cls(x)} is-self" title="This application">${inner}</span>`
        : `<a class="j-step ${cls(x)}" href="property.html?id=${encodeURIComponent(x.id)}">${inner}</a>`;
    });
    for (const f of soft) steps.push(`<span class="j-step j-fund"><b>${esc(f.round || f.year)}</b> ${esc(f.program)} ${money(f.awarded || f.requested) || ""}</span>`);
    if (pis) steps.push(`<span class="j-step j-pis"><b>${esc(pis)}</b> Placed in service</span>`);
    return `<section class="journey-sec"><p class="journey-line">${esc(line)}</p><div class="journey">${steps.join('<span class="j-arrow" aria-hidden="true">→</span>')}</div></section>`;
  }

  function history(r, all) {
    const rounds = (r.related_ids || []).map((id) => all.find((x) => x.id === id)).filter(Boolean).sort((a, b) => a.year - b.year || a.credit.localeCompare(b.credit));
    const hud = r.hud_lihtc || [];
    if (!rounds.length && !hud.length) return "";
    const pill = (x) => `<span class="status-pill ${x.status === "Awarded" ? "awarded" : x.status === "Not awarded" || x.status === "Withdrawn" ? "not" : "pending"}">${esc(x.status === "Pending / unknown" ? "Pending" : x.status)}</span>`;
    let body = "";
    if (rounds.length) {
      const rows = [r].concat(rounds).sort((a, b) => a.year - b.year || a.credit.localeCompare(b.credit)).map((x) => `<tr${x === r ? ' class="comp-self"' : ""}>
        <td class="n">${x.year} ${esc(x.credit)}</td><td>${x === r ? `<b>${esc(x.name)}</b> <span class="muted">this application</span>` : `<a href="property.html?id=${encodeURIComponent(x.id)}">${esc(x.name)}</a>`}</td>
        <td>${pill(x)}</td><td class="n">${int(x.total_units) || ""}</td><td class="n">${x.credits_requested ? money(x.credits_requested) : ""}</td><td class="n">${x.tdc ? money(x.tdc) : ""}</td></tr>`).join("");
      body += `<h3 class="sub">Applications for this property</h3>
        <table class="t"><thead><tr><th class="n">Round</th><th>Name on the application</th><th>Status</th><th class="n">Units</th><th class="n">Annual credits requested</th><th class="n">TDC</th></tr></thead><tbody>${rows}</tbody></table>
        ${r.twin ? `<p class="muted small">A 9% and a 4% application in the same year, usually a twinned deal split between the two credits.</p>` : ""}`;
    }
    if (hud.length) {
      const REL = { "placed in service": "Placed in service (this allocation)", "earlier LIHTC": "Earlier LIHTC on this site", "nearby LIHTC property": "Nearby LIHTC property", "LIHTC record, year unknown": "LIHTC record" };
      const rows = hud.map((h) => `<tr><td>${esc(REL[h.relation] || h.relation)}</td><td>${esc(h.project)}<div class="muted small">${esc([h.address, h.city].filter(Boolean).join(", "))}</div></td>
        <td class="n">${h.yr_alloc || "·"}</td><td class="n">${h.yr_pis || "·"}</td><td class="n">${int(h.units) || ""}${h.li_units && h.li_units !== h.units ? ` <span class="muted">(${int(h.li_units)} LI)</span>` : ""}</td><td class="muted small">${esc(h.match)}</td></tr>`).join("");
      body += `<h3 class="sub">HUD LIHTC database</h3>
        <table class="t"><thead><tr><th>What it is</th><th>HUD project</th><th class="n">Allocated</th><th class="n">In service</th><th class="n">Units</th><th>Matched by</th></tr></thead><tbody>${rows}</tbody></table>`;
    } else if (r.status === "Awarded" && r.year <= 2022) {
      body += `<p class="muted">Not yet in HUD's LIHTC database, which runs through properties placed in service in 2024.</p>`;
    }
    return `<section class="sec"><h2>Property history<small>other rounds in the atlas, and HUD's national LIHTC database</small></h2>${body}</section>`;
  }

  function site(r) {
    const yes = (v) => (v === true ? "Yes" : v === false ? "No" : v);
    const body = kv([
      ["Set-aside", r.set_aside],
      ["Credit election", r.set_aside_election],
      [r.state === "VA" ? "Credit pool" : "Geographic pool", r.pool],
      ["Bond deal type", r.te_type],
      ["OHFA program", r.state === "OH" ? r.program : null],
      ["Geography", r.geography],
      ["Opportunity index", r.opportunity_index],
      ["HUD participating jurisdiction", r.participating_jurisdiction === true ? "Yes" : r.participating_jurisdiction === false ? "No" : null],
      ["Final rankings pools", r.ranking_pools && r.ranking_pools.length > 1 ? r.ranking_pools.filter(Boolean).join(", then ") : null],
      ["Activity for scoring", r.activity_scoring],
      ["Construction", r.construction],
      ["Building types", r.building_types],
      ["Buildings", r.buildings],
      ["Stories", r.stories],
      ["Floor area", r.floor_area_sf ? int(r.floor_area_sf) + " sq ft" : null],
      ["Historic rehab credits", r.historic ? "Eligible" : null],
      ["Qualified census tract", yes(r.qct)],
      ["Difficult development area", yes(r.dda)],
      ["Revitalization area", r.revitalization_area ? "Yes" : null],
      ["Opportunity zone", r.opportunity_zone ? "Yes" : null],
      ["Census tract", r.census_tract],
      ["USDA rural", r.usda_rural],
      ["Extended use", r.extended_use_years ? `${r.extended_use_years} years` : null],
      ["Site acreage", r.site_acres != null ? Number(r.site_acres).toFixed(2) : null],
      ["MSHDA categories applied in", r.state === "MI" && (r.categories || []).length ? r.categories.join(", ") : null],
      ["MSHDA set-asides applied for", r.state === "MI" && (r.set_asides || []).length ? r.set_asides.join(", ") : null],
      ["Funded in", r.category_funded || r.mshda_funded_in],
      ["PSH units", r.psh_units ? int(r.psh_units) : null],
      ["PSH self score", r.psh_self_score],
      ["Ward", r.ward],
      ["Self score", r.self_score],
      ["Final score", r.final_score ?? r.mshda_final_score],
      ["DCA score", r.dca_score],
      [scoreLabel(r), r.ranking_score],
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
    const addr = [r.street, r.city, r.state, r.zip].filter(Boolean).join(", ");
    const copy = `<br><span class="muted">Paste the address: <span class="addr-copy" title="Click to copy">${esc(addr)}</span></span>`;
    if (r.state === "OH") {
      // Ohio: each county auditor keeps the property records
      const county = Atlas.placeName(r);
      const g = county ? `https://www.google.com/search?q=${encodeURIComponent(county + " Ohio auditor property search")}` : null;
      const who = r.owner_entity || r.gp_parent;
      return `<section class="sec lookup"><h2>Look up ownership<small>county auditor and Secretary of State</small></h2>
        <ul class="links">
          ${g ? `<li><a href="${esc(g)}" target="_blank" rel="noopener">Find the ${esc(county)} auditor's property search</a>${r.street ? copy : ""}</li>` : ""}
          <li><a href="https://businesssearch.ohiosos.gov/" target="_blank" rel="noopener">Ohio Secretary of State business search</a>${who ? `<br><span class="muted">for ${esc(who)}</span>` : ""}</li>
        </ul></section>`;
    }
    if (r.state === "VA") {
      // Virginia's 133 localities each run their own real estate assessment site; search for the right one.
      const place = Atlas.placeName(r);
      const g = place ? `https://www.google.com/search?q=${encodeURIComponent(place + " Virginia real estate assessment property search")}` : null;
      return `<section class="sec lookup"><h2>Look up ownership<small>owner entity is named in the application</small></h2>
        <ul class="links">
          ${g ? `<li><a href="${esc(g)}" target="_blank" rel="noopener">Find the ${esc(place)} real estate assessor</a>${r.street ? copy : ""}</li>` : ""}
          <li><a href="https://cis.scc.virginia.gov/EntitySearch/Index" target="_blank" rel="noopener">Virginia SCC business entity search</a>${r.owner_entity ? `<br><span class="muted">for ${esc(r.owner_entity)}</span>` : ""}</li>
        </ul></section>`;
    }
    if (r.state === "CA" || r.state === "TX" || r.state === "FL") {
      const nm = { CA: "California", TX: "Texas", FL: "Florida" }[r.state], county = r.county ? `${String(r.county).replace(/ County$/i, "")} County` : null;
      const g = county ? `https://www.google.com/search?q=${encodeURIComponent(`${county} ${nm} ${r.state === "FL" ? "property appraiser" : "assessor"} property search`)}` : null;
      const sos = r.state === "CA" ? ["https://bizfileonline.sos.ca.gov/search/business", "California Secretary of State business search"]
        : r.state === "FL" ? ["https://search.sunbiz.org/Inquiry/CorporationSearch/ByName", "Florida Division of Corporations (Sunbiz) search"]
        : ["https://comptroller.texas.gov/taxes/franchise/account-status/search", "Texas Comptroller taxable entity search"];
      const who = r.owner_entity || (r.general_partners && r.general_partners[0]) || null;
      return `<section class="sec lookup"><h2>Look up ownership<small>county assessor and the state's entity search</small></h2>
        <ul class="links">
          ${g ? `<li><a href="${esc(g)}" target="_blank" rel="noopener">Find the ${esc(county)} ${r.state === "FL" ? "property appraiser" : "assessor"}</a>${r.street ? copy : ""}</li>` : ""}
          <li><a href="${sos[0]}" target="_blank" rel="noopener">${sos[1]}</a>${who ? `<br><span class="muted">for ${esc(typeof who === "string" ? who : who.name || "")}</span>` : ""}</li>
        </ul></section>`;
    }
    if (r.state !== "GA") {
      const nm = STNAME(r), county = r.county ? `${String(r.county).replace(/ County$/i, "")}${r.state === "DC" ? "" : " County"}` : null;
      const g = r.state === "DC" ? "https://mytax.dc.gov/_/#2" : county ? `https://www.google.com/search?q=${encodeURIComponent(`${county} ${nm} assessor property search`)}` : null;
      const sos = `https://www.google.com/search?q=${encodeURIComponent(`${nm} ${r.state === "DC" ? "DLCP CorpOnline" : "Secretary of State"} business entity search`)}`;
      const who = r.owner_entity || r.applicant_org || null;
      return `<section class="sec lookup"><h2>Look up ownership<small>county assessor and the state's entity search</small></h2>
        <ul class="links">
          ${g ? `<li><a href="${esc(g)}" target="_blank" rel="noopener">${r.state === "DC" ? "DC Office of Tax and Revenue real property search" : `Find the ${esc(county)} assessor`}</a>${r.street ? copy : ""}</li>` : ""}
          <li><a href="${esc(sos)}" target="_blank" rel="noopener">Find the ${esc(nm)} business entity search</a>${who ? `<br><span class="muted">for ${esc(who)}</span>` : ""}</li>
        </ul></section>`;
    }
    const a = assessorUrl(r.county);
    return `<section class="sec lookup"><h2>Look up ownership<small>blank in DCA's files</small></h2>
      <ul class="links">
        ${a ? `<li><a href="${esc(a)}" target="_blank" rel="noopener">${esc(Atlas.placeName(r))} assessor</a>${copy}</li>` : ""}
        <li><a href="https://ecorp.sos.ga.gov/BusinessSearch" target="_blank" rel="noopener">Georgia Secretary of State business search</a>${r.owner_entity ? `<br><span class="muted">for ${esc(r.owner_entity)}</span>` : ""}</li>
      </ul></section>`;
  }

  // PBS8 link: open the property, and also filter Mason's table to its name and state, so the link still lands on
  // the right row if PBS8 cannot open the property directly.
  const pbs8Link = (x, state) => `https://mrare-cmd.github.io/HAP-Database/#property=${encodeURIComponent(x.property_id)}` +
    (x.name ? `&name=${encodeURIComponent(x.name)}` : "") + (state ? `&state=${encodeURIComponent(state)}` : "");
  function section8(r) {
    const s = r.section8;
    if (s) s.link = pbs8Link(s, r.state);
    if (r.section8_nearby) r.section8_nearby.link = pbs8Link(r.section8_nearby, r.state);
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
    const full = (x) => x.data_depth && x.data_depth.startsWith("Full");
    if (r.state === "FL") {
      return `<section class="sec src"><h2>Source</h2><dl class="kv">
        ${r.source_url ? `<dt>Application</dt><dd><a href="${esc(r.source_url)}" target="_blank" rel="noopener">Application package (PDF)</a>, Florida Housing</dd>` : ""}
        <dt>RFA</dt><dd>${esc(r.program || "")}${r.pool ? `, ${esc(r.pool)}` : ""}</dd>
        <dt>Status</dt><dd>${esc(r.status_source || "")}</dd>
        ${r.address_as_posted && r.address_as_posted !== r.street ? `<dt>Address as posted</dt><dd>${esc(r.address_as_posted)}</dd>` : ""}
        <dt>Coordinates</dt><dd>${esc(r.coord_source || "none")}</dd>
        <dt>Record depth</dt><dd>${esc(r.data_depth || "")}</dd>
      </dl></section>`;
    }
    if (r.state === "CA" || r.state === "TX") {
      const ca = r.state === "CA";
      return `<section class="sec src"><h2>Source</h2><dl class="kv">
        ${r.source_url ? `<dt>Application</dt><dd><a href="${esc(r.source_url)}" target="_blank" rel="noopener">${ca ? "Application workbook (Excel)" : "Application (PDF)"}</a>, ${ca ? "CTCAC" : "TDHCA"}</dd>` : ""}
        ${r.staff_report_url ? `<dt>Staff report</dt><dd><a href="${esc(r.staff_report_url)}" target="_blank" rel="noopener">CTCAC staff report (PDF)</a></dd>` : ""}
        <dt>Round</dt><dd>${esc(r.round || `${r.year} ${r.credit}`)}${r.pool ? `, ${esc(r.pool)}` : ""}</dd>
        <dt>Status</dt><dd>${esc(r.status_source || "No results list for this round yet")}</dd>
        <dt>Coordinates</dt><dd>${esc(r.coord_source || "none")}</dd>
        <dt>Record depth</dt><dd>${esc(r.data_depth || "")}</dd>
      </dl></section>`;
    }
    if (r.state === "OH") {
      return `<section class="sec src"><h2>Source</h2><dl class="kv">
        ${r.source_url ? `<dt>Proposal summary</dt><dd><a href="${esc(r.source_url)}" target="_blank" rel="noopener">${esc(r.year)} ${esc(r.program)} summary (PDF)</a>, OHFA</dd>` : ""}
        <dt>Pool</dt><dd>${esc(r.pool || r.pool_page || "")}</dd>
        <dt>Status</dt><dd>${r.status_source ? esc(r.status_source) : r.credit === "4%" && /only/.test(r.program || "") ? "Non-competitive 4%: OHFA posts no award list" : "No results file for this round yet"}</dd>
        <dt>Coordinates</dt><dd>${esc(r.coord_source || "none")}</dd>
        <dt>Record depth</dt><dd>${esc(r.data_depth)}</dd>
      </dl></section>`;
    }
    if (r.state === "VA") {
      return `<section class="sec src"><h2>Source</h2><dl class="kv">
        ${r.source_url ? `<dt>Application</dt><dd><a href="${esc(r.source_url)}" target="_blank" rel="noopener">Application for Reservation (PDF)</a>, Virginia Housing</dd>` : ""}
        ${r.market_study_url ? `<dt>Market study</dt><dd><a href="${esc(r.market_study_url)}" target="_blank" rel="noopener">Market study (PDF)</a></dd>` : ""}
        ${r.credit === "9%" ? `<dt>Status</dt><dd>${r.ranking_name ? `${r.year} 9% final rankings${r.ranking_name !== r.name ? `, listed as ${esc(r.ranking_name)}` : ""}` : "Not found on the final rankings"}</dd>`
          : `<dt>Status</dt><dd>${r.award_source ? `Awarded: listed in ${esc(r.award_source)}${r.allocation_name && r.allocation_name !== r.name ? `, as ${esc(r.allocation_name)}` : ""}`
              : "Tax-exempt bond application, not found on Virginia Housing's current allocations list (it drops older properties, and recent rounds are still being processed), so shown as Applied"}${r.hotc_status ? `. State HOTC credits: ${esc(r.hotc_status.toLowerCase())} in the ${r.year} HOTC rankings` : ""}</dd>`}
        <dt>Coordinates</dt><dd>${esc(r.coord_source || "none")}</dd>
        <dt>Record depth</dt><dd>${esc(r.data_depth)}</dd>
      </dl></section>`;
    }
    if (r.state !== "GA") {
      const ag = AGENCY(r);
      return `<section class="sec src"><h2>Source</h2><dl class="kv">
        ${r.source_url ? `<dt>Source document</dt><dd><a href="${esc(r.source_url)}" target="_blank" rel="noopener">${full(r) ? "Application" : "Source file"}</a>, ${esc(ag)}</dd>` : ""}
        <dt>Round</dt><dd>${esc(r.program || r.round || `${r.year} ${r.credit}`)}${r.pool ? `, ${esc(r.pool)}` : ""}</dd>
        <dt>Status</dt><dd>${esc(r.status_source || "No results published for this round yet")}${r.status_note ? `. ${esc(r.status_note)}` : ""}</dd>
        <dt>Coordinates</dt><dd>${esc(r.coord_source || "none")}${r.coord_approx ? " (approximate)" : ""}</dd>
        <dt>Record depth</dt><dd>${esc(r.data_depth || "")}</dd>
      </dl></section>`;
    }
    const lists = (r.list_files || []).map((f) => f.replace(/_/g, " ").replace(/\.xlsx$/, "")).join("; ");
    return `<section class="sec src"><h2>Source</h2><dl class="kv">
      ${r.source_url ? `<dt>Core application</dt><dd><a href="${esc(r.source_url)}">${esc(r.source_file)}.xlsx</a> (DCA)</dd>` : ""}
      ${(r.source_files || []).length > 1 ? `<dt>Also filed as</dt><dd>${r.source_files.slice(1).map(esc).join(", ")}</dd>` : ""}
      ${lists ? `<dt>DCA lists</dt><dd>${esc(lists)}</dd>` : ""}
      <dt>Coordinates</dt><dd>${esc(r.coord_source || "none")}</dd>
      <dt>Record depth</dt><dd>${esc(r.data_depth)}</dd>
    </dl></section>`;
  }

  // Agency news that names this application (data/news.json, tools/news.py): the agency's own releases and announcements.
  function newsSection(r, items) {
    const mine = (items || []).filter((n) => (n.ids || []).includes(r.id)).sort((a, b) => (a.date < b.date ? 1 : -1));
    if (!mine.length) return "";
    const day = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    return `<section class="sec news"><h2>In the news<small>agency announcements</small></h2><ul class="news-list">` +
      mine.map((n) => `<li><a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.title)}</a><div class="muted small">${esc(n.source)}, ${day(n.date)}</div><p>${esc(n.summary)}</p></li>`).join("") +
      `</ul></section>`;
  }

  if (!Atlas.boot()) return;
  const newsP = Atlas.fetchData("news.json").then((d) => (d && d.items) || [], () => []);  // optional file
  Atlas.fetchAll(CFG.dataFiles)
    .then((all) => {
      const hit = all.find((x) => x.id === id);
      if (!hit) return [all, null];
      return Atlas.fetchDetail(hit).then((full) => [all, full], () => [all, hit]);  // the full record; the index row if that fails
    })
    .then(([all, r]) => newsP.then((news) => [all, r, news]))
    .then(([all, r, news]) => {
      if (!r) { $("#prop").innerHTML = `<p class="list-empty">No application with id ${esc(id)}.</p>`; return; }
      document.title = `${r.name} | LIHTC Application Atlas`;
      $("#prop").innerHTML = header(r) + journey(r, all) +
        `<div class="prop-grid"><div class="prop-main">` +
        figures(r) + (Measures.full(r) ? compsSection(r, all) : "") + unitMix(r) + unitRents(r) + sources(r) + publicFunding(r) + operating(r) + development(r) + deferredFee(r) + timeline(r) + history(r, all) + developerDeals(r, all) +
        (r.narrative ? `<section class="sec"><h2>Narrative<small>from the application</small></h2><p class="narrative">${esc(r.narrative)}</p></section>` : "") +
        rounds(r, all) + newsSection(r, news) +
        `</div><aside class="prop-side">` + depthNote(r) + parties(r) + section8(r) + lookup(r) + site(r) + source(r) + `</aside></div>`;
      minimap(r);
      wireComps(r);
      const ac = document.querySelector(".addr-copy");
      if (ac) ac.addEventListener("click", () => { navigator.clipboard && navigator.clipboard.writeText(ac.textContent).then(() => { ac.classList.add("copied"); setTimeout(() => ac.classList.remove("copied"), 1200); }); });
    })
    .catch((err) => { if (err.message !== "Sign-in required") $("#prop").innerHTML = `<p class="list-empty">Could not load the data (${esc(err.message)}).</p>`; });
})();
