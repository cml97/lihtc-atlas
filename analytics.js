/* Developers page (analytics.html) and Leads page (leads.html, body data-page="leads"): who applies and wins (developers), who buys the credits (equity investors) and at what price, and lead
   lists built from the applications, PBS8 and HUD's LIHTC database. Figures are as submitted by applicants. */
(function () {
  const CFG = window.ATLAS_CONFIG, M = Measures;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const int = (v) => (v == null || isNaN(v) ? "" : Math.round(v).toLocaleString());
  const money = (v) => (v == null || isNaN(v) ? "" : "$" + Math.round(v).toLocaleString());
  const pct = (v) => (v == null ? "" : Math.round(v * 100) + "%");
  const median = (a) => { const v = a.filter((x) => x != null).sort((x, y) => x - y); return v.length ? (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : null; };
  const statusOf = (r) => (r.status === "Pending / unknown" ? "Pending" : r.status);
  const competitive = (r) => r.status === "Awarded" || r.status === "Not awarded";  // a result was published
  const S = { tab: "developers", state: "", credit: "all", years: "", sort: "won", dir: "desc", dv: "all", q: "" };
  let ALL = [];

  // Equity investors: one name per firm (applications spell them many ways)
  const INVESTORS = [
    [/ohio capital corp|^occh/i, "Ohio Capital Corporation for Housing"], [/truist|suntrust|bb&t/i, "Truist Community Capital"],
    [/marble cliff/i, "Marble Cliff Capital"], [/virginia community development|vcdc/i, "Virginia Community Development Corporation"],
    [/affordable equity partners/i, "Affordable Equity Partners"], [/hudson housing/i, "Hudson Housing Capital"],
    [/national equity fund|^nef\b/i, "National Equity Fund"], [/synovus/i, "Synovus"], [/raymond james|rjtcf/i, "Raymond James"],
    [/enterprise/i, "Enterprise"], [/cahec|community affordable housing equity/i, "CAHEC"], [/key\s*(community|cdc|bank)/i, "KeyBank / Key CDC"],
    [/u\.?s\.? ?ban(k|corp)/i, "U.S. Bancorp"], [/affordable housing partners/i, "Affordable Housing Partners"], [/red ?stone/i, "Red Stone Equity Partners"],
    [/pnc/i, "PNC"], [/^crea\b/i, "CREA"], [/merchants/i, "Merchants Capital"], [/richman/i, "Richman Group"], [/^ndc\b|national development council/i, "NDC"],
    [/stratford/i, "Stratford Capital Group"], [/rbc/i, "RBC Community Investments"], [/berkadia/i, "Berkadia"], [/boston financial/i, "Boston Financial"],
    [/^r4\b/i, "R4 Capital"], [/hunt capital/i, "Hunt Capital Partners"], [/regions/i, "Regions"], [/walker ?(&|and)? ?dunlop/i, "Walker & Dunlop"],
    [/wells fargo/i, "Wells Fargo"], [/bank of america|bofa/i, "Bank of America"], [/chase|jp ?morgan/i, "JPMorgan Chase"], [/citi/i, "Citi"],
    [/fifth third/i, "Fifth Third"], [/huntington/i, "Huntington"], [/towne ?bank/i, "TowneBank"], [/cinnaire/i, "Cinnaire"], [/monarch/i, "Monarch Private Capital"],
  ];
  function investorOf(r) {
    const raw = (r.equity_investor || "").trim();
    if (!raw || /^(tbd|to[- ]be[- ]determined|n\/?a|none)\b/i.test(raw)) return null;
    for (const [re, name] of INVESTORS) if (re.test(raw)) return name;
    return raw.replace(/,?\s+(llc|inc\.?|corp\.?|corporation|lp|l\.p\.|na|n\.a\.)$/i, "");
  }
  const price = (r) => M.value(M.byKey.price, r);

  function slice() {
    const yrs = S.years ? S.years.split("-").map(Number) : null;
    return ALL.filter((r) => (!S.state || r.state === S.state) && (S.credit === "all" || r.credit === S.credit) && (!yrs || (r.year >= yrs[0] && r.year <= yrs[1])));
  }
  const link = (r) => `<a href="property.html?id=${encodeURIComponent(r.id)}">${esc(r.name)}</a>`;
  const placeOf = (r) => [r.city, r.state].filter(Boolean).join(", ");
  const pill = (r) => `<span class="status-pill ${r.status === "Awarded" ? "awarded" : r.status === "Not awarded" || r.status === "Withdrawn" ? "not" : "pending"}">${esc(statusOf(r))}</span>`;

  // ---- tabs --------------------------------------------------------------------------------------------------
  const TABS = {
    developers: { label: "Developers", render: developers },
    investors: { label: "Equity investors", render: investors },
    pricing: { label: "Credit pricing", render: pricing },

  };
  const LEADS_PAGE = document.body.dataset.page === "leads";
  let DL = null;  // the current tab's download: [filename, rows, cols]

  // Each developer's first application per state, over all the data whatever the filters (FIRST: key -> Map(state -> year)),
  // and each state's first full year of data (START): everyone is "new" in it, so only later firsts count. A year is full
  // when it has at least 60% of the state's median applications a year (Virginia's 2023 holds 20 4% deals, Florida's
  // 2022 a partial 4% list); applications before it still count as a developer's history there.
  let FIRST = new Map(), START = {};
  function firsts() {
    FIRST = new Map(); START = {};
    const per = {};
    for (const r of ALL) { per[r.state] = per[r.state] || {}; per[r.state][r.year] = (per[r.state][r.year] || 0) + 1; }
    for (const [st, ys] of Object.entries(per)) {
      const n = Object.values(ys).sort((a, b) => a - b), med = n[Math.floor(n.length / 2)];
      START[st] = +Object.keys(ys).sort().find((y) => ys[y] >= 0.6 * med);
    }
    for (const r of ALL) {
      const k = Atlas.devKey(Atlas.developerOf(r)); if (!k) continue;
      if (!FIRST.has(k)) FIRST.set(k, new Map());
      const m = FIRST.get(k); if (!m.has(r.state) || r.year < m.get(r.state)) m.set(r.state, r.year);
    }
  }
  const stName = (s) => (CFG.states[s] || {}).name || s;
  const DEV_COLS = [  // [key, heading, value for sorting, numeric]
    ["name", "Developer", (d) => d.name.toLowerCase(), false], ["n", "Applications", (d) => d.n, true], ["n9", "9%", (d) => d.n9, true],
    ["n4", "4%", (d) => d.n4, true], ["won", "Awarded", (d) => d.won, true], ["rate", "Win rate", (d) => d.rate, true],
    ["units", "Units awarded", (d) => d.units, true], ["credits", "Annual credits awarded", (d) => d.credits, true],
    ["new", "New to", (d) => d.newYear, true], ["states", "States", (d) => d.states.size, true], ["inv", "Equity investors named", (d) => d.topInv.toLowerCase() || null, false],
  ];

  function developers(rows) {
    const yrs = S.years ? S.years.split("-").map(Number) : null;
    const by = new Map();
    for (const r of rows) {
      const name = Atlas.developerOf(r), key = Atlas.devKey(name);
      if (!key) continue;
      if (!by.has(key)) by.set(key, { key, name, apps: [], states: new Set(), inv: new Map() });
      const d = by.get(key);
      d.apps.push(r); d.states.add(r.state);
      const i = investorOf(r); if (i) d.inv.set(i, (d.inv.get(i) || 0) + 1);
    }
    let list = [...by.values()].map((d) => {
      const comp = d.apps.filter(competitive), won = d.apps.filter((r) => r.status === "Awarded");
      const fm = FIRST.get(d.key) || new Map();
      // new to a state: first application there falls in the years shown, and after the state's data begins
      const newIn = [...fm].filter(([st, y]) => y > START[st] && (!S.state || st === S.state) && (!yrs || (y >= yrs[0] && y <= yrs[1])))
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
      const newYear = newIn.length ? newIn[0][1] : null;
      const before = newYear ? [...fm].filter(([st, y]) => y < newYear).sort((a, b) => a[1] - b[1]) : [];
      return { ...d, n: d.apps.length, won: won.length, comp: comp.length, rate: comp.length ? comp.filter((r) => r.status === "Awarded").length / comp.length : null,
        units: won.reduce((a, r) => a + (r.total_units || 0), 0), n9: d.apps.filter((r) => r.credit === "9%").length, n4: d.apps.filter((r) => r.credit === "4%").length,
        credits: won.reduce((a, r) => a + (r.credits_awarded || r.credits_requested || 0), 0), topInv: [...d.inv.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => x[0]).join(", "),
        newIn, newYear, before };
    });
    const nNew = list.filter((d) => d.newIn.length).length;
    if (S.dv === "new") list = list.filter((d) => d.newIn.length);
    const q = S.q.trim().toLowerCase();
    if (q) list = list.filter((d) => d.name.toLowerCase().includes(q) || d.key.includes(q));
    const col = DEV_COLS.find((c) => c[0] === S.sort) || DEV_COLS[4];
    const dir = S.dir === "asc" ? 1 : -1;
    list.sort((a, b) => {
      const x = col[2](a), y = col[2](b);
      if (x == null || y == null) return x == null && y == null ? b.won - a.won || b.n - a.n : x == null ? 1 : -1;  // blanks last
      return (x < y ? -1 : x > y ? 1 : 0) * dir || b.won - a.won || b.n - a.n;
    });
    const newText = (d) => d.newIn.map(([st, y]) => `${st} ${y}`).join(", ");
    const beforeText = (d) => (d.before.length ? "before: " + d.before.map(([st, y]) => `${st} ${y}`).join(", ") : "new to the atlas");
    DL = ["developers", list, [["Developer", (d) => d.name], ["Applications", (d) => d.n], ["9%", (d) => d.n9], ["4%", (d) => d.n4], ["Awarded", (d) => d.won],
      ["Win rate (rounds with a published result)", (d) => d.rate], ["Units awarded", (d) => d.units], ["Annual credits awarded", (d) => d.credits],
      ["New to (state, year of first application)", newText], ["Active earlier", (d) => (d.newIn.length ? beforeText(d) : "")],
      ["States", (d) => [...d.states].join(" ")], ["Equity investors", (d) => d.topInv]]];
    const SHOW = 300;
    const body = list.slice(0, SHOW).map((d) => `<tr><td><a href="index.html#dev=${encodeURIComponent(d.key)}">${esc(d.name)}</a></td><td class="n">${d.n}</td><td class="n">${d.n9}</td><td class="n">${d.n4}</td>
      <td class="n">${d.won}</td><td class="n">${d.rate == null ? '<span class="muted">·</span>' : pct(d.rate)}<small class="muted"> ${d.comp ? `of ${d.comp}` : ""}</small></td>
      <td class="n">${int(d.units)}</td><td class="n">${money(d.credits)}</td>
      <td class="nowrap">${d.newIn.length ? `${d.newIn.map(([st, y]) => `<span title="First application in ${esc(stName(st))} in the atlas: ${y} (its data is complete from ${START[st]})">${st} <b>${y}</b></span>`).join(", ")}<br><small class="muted">${esc(beforeText(d))}</small>` : ""}</td>
      <td class="nowrap">${esc([...d.states].sort().join(", "))}</td><td class="muted">${esc(d.topInv)}</td></tr>`).join("");
    const head = DEV_COLS.map(([k, label, , num]) => {
      const on = k === col[0];
      return `<th${num ? ' class="n"' : ""}${on ? ` aria-sort="${dir === 1 ? "ascending" : "descending"}"` : ""}><button type="button" class="th-sort${on ? " is-on" : ""}" data-sort="${k}">${esc(label)}<span class="th-ind" aria-hidden="true">${on ? (dir === 1 ? "▲" : "▼") : ""}</span></button></th>`;
    }).join("");
    // "2022 (Virginia 2023)": the usual first year, then the states that start later
    const yc = {}; Object.values(START).forEach((y) => (yc[y] = (yc[y] || 0) + 1));
    const common = +Object.keys(yc).sort((a, b) => yc[b] - yc[a])[0];
    const odd = Object.entries(START).filter(([, y]) => y !== common).map(([s, y]) => `${stName(s)} ${y}`);
    const starts = common + (odd.length ? ` (${odd.join(", ")})` : "");
    const sub = S.dv === "new"
      ? `Developers whose first application in ${S.state ? esc(stName(S.state)) : "a state"} came in the years shown, with where they had applied before. "First" means first in the atlas's data, which is complete from ${esc(starts)}; nobody counts as new in that first full year, since everyone is. Applications of either credit type count, awarded or not.`
      : `Click a column to sort. Win rate counts only rounds with a published result (9% everywhere, and Ohio's competitive 4%); a developer's name links to their deals on the map. "New to" shows states where their first application in the atlas came in the years shown.`;
    return `<div class="dev-tools"><div class="segmented" role="group" aria-label="Developers shown">
        <button type="button" data-dv="all" class="${S.dv !== "new" ? "is-on" : ""}">All developers</button>
        <button type="button" data-dv="new" class="${S.dv === "new" ? "is-on" : ""}">New to ${S.state ? esc(stName(S.state)) : "a state"} <span class="n">${nNew}</span></button></div>
        <input type="search" id="dev-q" class="dev-q" placeholder="Find a developer" value="${esc(S.q)}" aria-label="Find a developer"></div>
      <p class="bench-sub">${sub}</p>
      ${list.length ? `<div class="bench-scroll"><table class="t mk-t dev-t"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>
      ${list.length > SHOW ? `<p class="muted small">First ${SHOW} of ${list.length.toLocaleString()} shown; the download has all of them.</p>` : ""}` : `<p class="list-empty">No developers for these filters.</p>`}`;
  }

  function investors(rows) {
    const named = rows.filter((r) => investorOf(r));
    const by = new Map();
    for (const r of named) {
      const k = investorOf(r);
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(r);
    }
    const awarded = named.filter((r) => r.status === "Awarded").length;
    const list = [...by.entries()].map(([name, apps]) => {
      const won = apps.filter((r) => r.status === "Awarded");
      return { name, n: apps.length, won: won.length, share: awarded ? won.length / awarded : null, price: median(apps.map(price)), price9: median(apps.filter((r) => r.credit === "9%").map(price)),
        price4: median(apps.filter((r) => r.credit === "4%").map(price)), states: [...new Set(apps.map((r) => r.state))].sort().join(", "),
        devs: new Set(apps.map((r) => Atlas.devKey(Atlas.developerOf(r))).filter(Boolean)).size };
    }).sort((a, b) => b.won - a.won || b.n - a.n).slice(0, 80);
    DL = ["equity-investors", list, [["Equity investor", (d) => d.name], ["Applications naming them", (d) => d.n], ["Awarded", (d) => d.won], ["Share of awarded deals", (d) => d.share],
      ["Median price, 9%", (d) => d.price9], ["Median price, 4%", (d) => d.price4], ["Developers", (d) => d.devs], ["States", (d) => d.states]]];
    const body = list.map((d) => `<tr><td>${esc(d.name)}</td><td class="n">${d.n}</td><td class="n">${d.won}</td><td class="n">${d.share == null ? "" : (d.share * 100).toFixed(1) + "%"}</td>
      <td class="n">${d.price9 ? M.fmt.price(d.price9) : '<span class="muted">·</span>'}</td><td class="n">${d.price4 ? M.fmt.price(d.price4) : '<span class="muted">·</span>'}</td>
      <td class="n">${d.devs}</td><td>${esc(d.states)}</td></tr>`).join("");
    return `<p class="bench-sub">The equity investor each application names (${named.length.toLocaleString()} of ${rows.length.toLocaleString()} name one), spellings merged. Share is of awarded deals that name an investor. Prices are the federal price per credit dollar the applicant projected.</p>
      <div class="bench-scroll"><table class="t mk-t"><thead><tr><th>Equity investor</th><th class="n">Applications</th><th class="n">Awarded</th><th class="n">Share of awards</th>
      <th class="n">Median price, 9%</th><th class="n">Median price, 4%</th><th class="n">Developers</th><th>States</th></tr></thead><tbody>${body}</tbody></table></div>`;
  }

  function pricing(rows) {
    const years = [...new Set(rows.map((r) => r.year))].sort();
    const states = [...new Set(rows.map((r) => r.state))].sort();
    const cell = (sub) => { const p = sub.map(price).filter((v) => v != null); return p.length ? `${M.fmt.price(median(p))}<small class="muted"> (${p.length})</small>` : '<span class="muted">·</span>'; };
    const rowsFor = (label, f) => `<tr><th scope="row">${esc(label)}</th>${years.map((y) => `<td class="n">${cell(rows.filter((r) => r.year === y && f(r)))}</td>`).join("")}<td class="n">${cell(rows.filter(f))}</td></tr>`;
    let body = "";
    for (const c of ["9%", "4%"]) {
      if (S.credit !== "all" && S.credit !== c) continue;
      body += `<tr class="cmp-sec"><th colspan="${years.length + 2}">${c}</th></tr>` + rowsFor(`All states`, (r) => r.credit === c);
      if (states.length > 1) for (const st of states) body += rowsFor((CFG.states[st] || {}).name || st, (r) => r.credit === c && r.state === st);
      body += rowsFor("Awarded deals only", (r) => r.credit === c && r.status === "Awarded");
    }
    const flat = [];
    for (const r of rows) if (price(r) != null) flat.push(r);
    DL = ["credit-pricing", flat, [["ID", (r) => r.id], ["Name", (r) => r.name], ["State", (r) => r.state], ["Year", (r) => r.year], ["Credit", (r) => r.credit], ["Status", (r) => r.status],
      ["Equity investor", (r) => investorOf(r)], ["Federal credit price", price]]];
    return `<p class="bench-sub">Median federal credit price projected in applications, by application year; the number in brackets is how many deals. State credits (Georgia, California) are left out.</p>
      <div class="bench-scroll"><table class="t cmp-t mk-price"><thead><tr><th></th>${years.map((y) => `<th class="n">${y}</th>`).join("")}<th class="n">All years</th></tr></thead><tbody>${body}</tbody></table></div>`;
  }

  function leads(rows) {
    const yearNow = new Date().getFullYear();
    // 1. Awarded, not yet in HUD's placed-in-service file: construction and permanent financing still ahead
    const pipeline = rows.filter((r) => r.status === "Awarded" && !r.placed_in_service).sort((a, b) => a.year - b.year || (b.total_units || 0) - (a.total_units || 0));
    // 2. Section 8 contracts on applied-for properties expiring within five years
    const hap = rows.filter((r) => r.section8 && (r.section8.contracts || []).some((c) => c.expires && +c.expires.slice(0, 4) <= yearNow + 5))
      .map((r) => ({ r, exp: (r.section8.contracts || []).map((c) => c.expires).filter(Boolean).sort()[0] })).sort((a, b) => a.exp.localeCompare(b.exp));
    // 3. Preservation: earlier LIHTC on the site (15-year compliance done, often 30-year use ending), in a recent application
    const resyn = rows.filter((r) => r.earlier_lihtc).map((r) => ({ r, first: Math.min(...(r.hud_lihtc || []).filter((h) => h.relation === "earlier LIHTC").map((h) => h.yr_pis || h.yr_alloc || 9999)) }))
      .sort((a, b) => a.first - b.first);
    // 4. Competitive applications not awarded in the last two rounds: may come back, sell the site, or go 4%
    const last = Math.max(...rows.map((r) => r.year));
    const lost = rows.filter((r) => r.status === "Not awarded" && r.year >= last - 1 && !(r.related_ids || []).some((id) => { const x = ALL.find((y) => y.id === id); return x && x.year > r.year && x.status === "Awarded"; }))
      .sort((a, b) => b.year - a.year || (b.total_units || 0) - (a.total_units || 0));
    const LISTS = {
      pipeline: { title: "Awarded, not yet placed in service", sub: "Awarded deals with no placed-in-service record in HUD's file (which runs through 2024): construction and permanent loans still ahead.",
        rows: pipeline, cols: (r) => [link(r), placeOf(r), `${r.year} ${r.credit}`, int(r.total_units), money(r.tdc), esc(Atlas.developerOf(r) || "")],
        head: ["Property", "Place", "Round", "Units", "TDC", "Developer"] },
      hap: { title: "Section 8 contracts expiring within five years", sub: "Applied-for properties whose HAP contract (PBS8) runs out by " + (yearNow + 5) + ".",
        rows: hap, cols: (x) => [link(x.r), placeOf(x.r), `${x.r.year} ${x.r.credit} ${pill(x.r)}`, int(x.r.section8.contract_units), esc(x.exp), esc(x.r.section8.owner || "")],
        head: ["Property", "Place", "Application", "Contract units", "First expiry", "Owner (HUD)"] },
      resyn: { title: "Resyndications of earlier LIHTC", sub: "Applications on sites HUD lists as earlier LIHTC properties, oldest first.",
        rows: resyn, cols: (x) => [link(x.r), placeOf(x.r), `${x.r.year} ${x.r.credit} ${pill(x.r)}`, int(x.r.total_units), x.first < 9999 ? String(x.first) : "", esc(Atlas.developerOf(x.r) || "")],
        head: ["Property", "Place", "Application", "Units", "First in service", "Developer"] },
      lost: { title: "Not awarded in the last two rounds", sub: "Competitive applications from " + (last - 1) + " and " + last + " that were not funded and have not won since.",
        rows: lost, cols: (r) => [link(r), placeOf(r), `${r.year} ${r.credit}`, int(r.total_units), money(r.tdc), esc(Atlas.developerOf(r) || "")],
        head: ["Property", "Place", "Round", "Units", "TDC", "Developer"] },
    };
    const which = S.lead && LISTS[S.lead] ? S.lead : "pipeline";
    const L = LISTS[which];
    const recOf = (x) => x.r || x;
    DL = ["leads-" + which, L.rows.map(recOf)];
    const nums = [3, 4];  // right-aligned columns; the round (2) stays on one line
    return `<div class="segmented mk-leads" role="group" aria-label="Lead list">${Object.entries(LISTS).map(([k, v]) =>
        `<button type="button" data-lead="${k}" class="${k === which ? "is-on" : ""}">${esc(v.title)} <span class="muted">${v.rows.length}</span></button>`).join("")}</div>
      <p class="bench-sub">${esc(L.sub)}</p>
      ${L.rows.length ? `<div class="bench-scroll"><table class="t mk-t"><thead><tr>${L.head.map((h, i) => `<th${nums.includes(i) ? ' class="n"' : ""}>${esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${L.rows.slice(0, 400).map((x) => `<tr>${L.cols(x).map((c, i) => `<td${nums.includes(i) ? ' class="n"' : i === 2 ? ' class="nowrap"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
      ${L.rows.length > 400 ? `<p class="muted small">First 400 shown; the download has all ${L.rows.length}.</p>` : ""}` : `<p class="list-empty">None for these filters.</p>`}`;
  }

  // ---- page --------------------------------------------------------------------------------------------------
  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    S.tab = LEADS_PAGE ? "leads" : TABS[p.get("tab")] ? p.get("tab") : "developers";
    S.state = p.get("state") || ""; S.credit = p.get("credit") || "all"; S.years = p.get("years") || ""; S.lead = p.get("lead") || "";
    S.dv = p.get("dv") === "new" ? "new" : "all"; S.sort = p.get("sort") || (S.dv === "new" ? "new" : "won"); S.dir = p.get("dir") === "asc" ? "asc" : "desc";
  }
  function writeHash() {
    const p = new URLSearchParams();
    if (!LEADS_PAGE && S.tab !== "developers") p.set("tab", S.tab);
    if (S.state) p.set("state", S.state);
    if (S.credit !== "all") p.set("credit", S.credit);
    if (S.years) p.set("years", S.years);
    if (S.tab === "leads" && S.lead) p.set("lead", S.lead);
    if (S.tab === "developers") {
      if (S.dv === "new") p.set("dv", "new");
      if (S.sort !== (S.dv === "new" ? "new" : "won")) p.set("sort", S.sort);
      if (S.dir === "asc") p.set("dir", "asc");
    }
    history.replaceState(null, "", "#" + p.toString());
  }
  function render() {
    writeHash();
    const rows = slice();
    const states = [...new Set(ALL.map((r) => r.state))].sort();
    const years = [...new Set(ALL.map((r) => r.year))].sort();
    const seg = (key, opts) => opts.map(([v, l]) => `<button type="button" data-k="${key}" data-v="${v}" class="${S[key] === v ? "is-on" : ""}">${esc(l)}</button>`).join("");
    const yearOpts = [["", "All years"]].concat(years.map((y) => [`${y}-${y}`, String(y)]), years.length > 2 ? [[`${years[years.length - 2]}-${years[years.length - 1]}`, "Last two"]] : []);
    $("#mk").innerHTML = `<div class="bench-head"><div><h1>${LEADS_PAGE ? "Leads" : "Developers and investors"}</h1><p class="bench-sub">${rows.length.toLocaleString()} applications. Figures as submitted by applicants.</p></div>
        <button type="button" class="btn" id="mk-dl">Download (Excel)</button></div>
      <div class="bench-bar">
        <div class="fgroup"><span class="flabel">State</span><div id="mk-state"></div></div>
        <div class="fgroup"><span class="flabel">Credit</span><div class="segmented" role="group" aria-label="Credit">${seg("credit", [["all", "Both"], ["9%", "9%"], ["4%", "4%"]])}</div></div>
        <div class="fgroup"><label class="flabel" for="mk-years">Years</label><select id="mk-years">${yearOpts.map(([v, l]) => `<option value="${v}"${S.years === v ? " selected" : ""}>${l}</option>`).join("")}</select></div>
      </div>
      ${LEADS_PAGE ? "" : `<nav class="mk-tabs" role="tablist">${Object.entries(TABS).map(([k, t]) => `<button type="button" role="tab" aria-selected="${S.tab === k}" data-tab="${k}" class="${S.tab === k ? "is-on" : ""}">${esc(t.label)}</button>`).join("")}</nav>`}
      <section class="mk-body">${LEADS_PAGE ? leads(rows) : TABS[S.tab].render(rows)}</section>`;
    const nm = (s) => (CFG.states[s] || {}).name || s;
    Atlas.statePicker($("#mk-state"), { value: S.state, onChange: (v) => { S.state = v; render(); },
      states: states.slice().sort((a, b) => nm(a).localeCompare(nm(b))).map((s) => [s, nm(s), ALL.filter((r) => r.state === s).length]) });
  }
  $("#mk").addEventListener("click", (e) => {
    const t = e.target.closest("[data-tab]"); if (t) { S.tab = t.dataset.tab; render(); return; }
    const k = e.target.closest("[data-k]"); if (k) { S[k.dataset.k] = k.dataset.v; render(); return; }
    const l = e.target.closest("[data-lead]"); if (l) { S.lead = l.dataset.lead; render(); return; }
    const so = e.target.closest("[data-sort]");
    if (so) {  // same column flips the order; a new one starts high to low (names A to Z)
      const k = so.dataset.sort, c = DEV_COLS.find((x) => x[0] === k);
      S.dir = S.sort === k ? (S.dir === "asc" ? "desc" : "asc") : c && c[3] ? "desc" : "asc"; S.sort = k; render(); return;
    }
    const v = e.target.closest("[data-dv]");
    if (v) { S.dv = v.dataset.dv; S.sort = S.dv === "new" ? "new" : "won"; S.dir = "desc"; render(); return; }
    if (e.target.closest("#mk-dl") && DL) M.download(DL[0] + (S.state ? "-" + S.state : ""), DL[1], DL[2]);
  });
  $("#mk").addEventListener("change", (e) => { if (e.target.id === "mk-years") { S.years = e.target.value; render(); } });
  $("#mk").addEventListener("input", (e) => {  // re-render as they type, keeping the box focused
    if (e.target.id !== "dev-q") return;
    S.q = e.target.value; const pos = e.target.selectionStart; render();
    const box = $("#dev-q"); if (box) { box.focus(); box.setSelectionRange(pos, pos); }
  });
  addEventListener("hashchange", () => { readHash(); render(); });
  try { const h = sessionStorage.getItem("atlasHash"); if (h) $("#nav-map").href = "index.html" + h; } catch (e) {}
  readHash();
  if (!Atlas.boot()) return;
  Atlas.fetchAll(CFG.dataFiles)
    .then((rows) => { ALL = rows; firsts(); render(); })
    .catch((err) => { if (err.message !== "Sign-in required") $("#mk").innerHTML = `<p class="list-empty">Could not load the data (${esc(err.message)}).</p>`; });
})();
