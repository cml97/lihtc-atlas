/* What's new (whatsnew.html): what each data refresh brought in, newest first, from data/digest.json (tools/digest.py,
   run by every state's refresh job). Figures are as submitted by applicants. */
(function () {
  const CFG = window.ATLAS_CONFIG;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const int = (v) => (v == null || isNaN(v) ? "" : Math.round(v).toLocaleString());
  const stName = (s) => (CFG.states[s] || {}).name || s;
  const day = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  const S = { state: "", show: "all" };
  let ENTRIES = [], NEWS = [];
  const open = new Set();  // groups expanded past the first rows: "<entry index>:<kind>"

  // kinds, in the order shown; the filter's choices group them
  const KINDS = [
    ["new_to_state", (st) => `Developers new to ${stName(st)}`, "dev"],
    ["awarded", () => "Awarded", "results"],
    ["new", () => "New applications", "new"],
    ["budget", () => "Full figures added", "new"],
    ["not_awarded", () => "Not awarded", "results"],
    ["withdrawn", () => "Withdrawn", "results"],
  ];
  const SHOW = [["all", "Everything"], ["results", "Results posted"], ["new", "New applications"], ["dev", "New developers"]];
  const FIRST_ROWS = 8;

  function summary(e) {
    if (e.kind === "added") {
      const c = e.counts;
      return `Added to the atlas: ${int(c.applications)} applications, ${c.from}–${c.to} (${int(c["9%"])} 9%, ${int(c["4%"])} 4%), ${int(c.awarded)} awarded` +
        (c.full ? `; full application figures for ${int(c.full)}` : "") + ".";
    }
    const c = e.counts, parts = [];
    for (const [k, label] of KINDS) if (c[k]) parts.push(`${int(c[k])} ${label(e.state).toLowerCase().replace(/^developers new to/, "new to")}${k === "new_to_state" ? "" : ""}`);
    return parts.join(" · ");
  }

  function rows(e, i, kind) {
    const items = e.items.filter((x) => x.k === kind);
    const key = `${i}:${kind}`, all = open.has(key), shown = all ? items : items.slice(0, FIRST_ROWS);
    const body = shown.map((x) => `<tr>
        <td><a href="property.html?id=${encodeURIComponent(x.id)}">${esc(x.name || x.id)}</a></td>
        <td>${esc(x.city || "")}</td>
        <td class="nowrap"><span class="tag ${x.credit === "9%" ? "tag-9" : "tag-4"}">${esc(x.year)} ${esc(x.credit || "")}</span></td>
        <td>${x.dev ? `<a href="index.html#dev=${encodeURIComponent(Atlas.devKey(x.dev))}">${esc(x.dev)}</a>` : '<span class="muted">Not named</span>'}</td>
        <td class="n">${int(x.units)}</td>
        <td class="muted">${esc(x.note || "")}</td></tr>`).join("");
    return `<table class="t mk-t wn-t"><thead><tr><th>Property</th><th>City</th><th>Round</th><th>Developer</th><th class="n">Units</th><th>${kind === "new_to_state" ? "Before" : ""}</th></tr></thead><tbody>${body}</tbody></table>
      ${items.length > FIRST_ROWS ? `<button type="button" class="btn-link wn-more" data-more="${key}">${all ? "Show fewer" : `Show all ${items.length}`}</button>` : ""}`;
  }

  function entry(e, i) {
    const groups = e.kind === "added" ? [] : KINDS.filter(([k, , g]) => (S.show === "all" || S.show === g) && e.items.some((x) => x.k === k));
    if (S.show !== "all" && !groups.length) return "";
    return `<section class="wn-entry">
      <div class="wn-head"><h2>${esc(stName(e.state))}<span class="wn-src">${esc(e.source || "")}${e.kind === "added" ? "" : " refresh"}</span></h2><time datetime="${e.date}">${day(e.date)}</time></div>
      <p class="wn-sum">${esc(summary(e))}</p>
      ${groups.map(([k, label]) => `<h3>${esc(label(e.state))} <span class="wn-n">${int(e.items.filter((x) => x.k === k).length)}</span></h3>${rows(e, i, k)}`).join("")}
      ${e.counts && e.counts.removed ? `<p class="muted small">${int(e.counts.removed)} earlier records were dropped or renumbered by the agency's lists.</p>` : ""}
    </section>`;
  }

  // Agency news (data/news.json): the agency's own announcements, shown after the refresh entries
  function newsBlock() {
    const items = NEWS.filter((n) => !S.state || n.state === S.state);
    if (!items.length || (S.show !== "all" && S.show !== "results")) return "";
    return `<section class="wn-entry"><div class="wn-head"><h2>Agency news<span class="wn-src">announcements and releases</span></h2></div>
      <ul class="news-list">${items.map((n) => `<li><a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.title)}</a>
        <div class="muted small">${esc(stName(n.state))} · ${esc(n.source)} · ${day(n.date)}</div><p>${esc(n.summary)}</p>
        ${(n.ids || []).length ? `<div class="small">${n.ids.slice(0, 6).map((i) => `<a href="property.html?id=${encodeURIComponent(i)}">${esc(i.replace(/^[A-Z]{2}-/, ""))}</a>`).join(" · ")}</div>` : ""}</li>`).join("")}</ul></section>`;
  }

  function render() {
    const list = ENTRIES.map((e, i) => [e, i]).filter(([e]) => !S.state || e.state === S.state);
    const html = list.map(([e, i]) => entry(e, i)).join("") + newsBlock();
    const states = [...new Set(ENTRIES.map((e) => e.state))];
    $("#wn").innerHTML = `<div class="bench-head"><div><h1>What's new</h1>
        <p class="bench-sub">What each data refresh brought in, newest first: results posted, new applications, full figures added and developers new to a state. Each state refreshes twice a month. Figures are as submitted by applicants.</p></div></div>
      <div class="bench-bar">
        <div class="fgroup"><span class="flabel">State</span><div id="wn-state"></div></div>
        <div class="fgroup"><span class="flabel">Show</span><div class="segmented" role="group" aria-label="Show">${SHOW.map(([v, l]) => `<button type="button" data-show="${v}" class="${S.show === v ? "is-on" : ""}">${l}</button>`).join("")}</div></div>
      </div>
      ${html || `<p class="list-empty">Nothing ${S.show === "all" ? "" : "of that kind "}yet${S.state ? ` for ${esc(stName(S.state))}` : ""}.</p>`}`;
    Atlas.statePicker($("#wn-state"), { value: S.state, onChange: (v) => { S.state = v; writeHash(); render(); },
      states: states.sort((a, b) => stName(a).localeCompare(stName(b))).map((s) => [s, stName(s), ENTRIES.filter((e) => e.state === s).length]) });
  }
  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    S.state = p.get("state") || ""; S.show = SHOW.some(([v]) => v === p.get("show")) ? p.get("show") : "all";
  }
  function writeHash() {
    const p = new URLSearchParams();
    if (S.state) p.set("state", S.state);
    if (S.show !== "all") p.set("show", S.show);
    history.replaceState(null, "", "#" + p.toString());
  }
  $("#wn").addEventListener("click", (e) => {
    const s = e.target.closest("[data-show]"); if (s) { S.show = s.dataset.show; writeHash(); render(); return; }
    const m = e.target.closest("[data-more]");
    if (m) { const k = m.dataset.more; open.has(k) ? open.delete(k) : open.add(k); render(); }
  });
  try { const h = sessionStorage.getItem("atlasHash"); if (h) $("#nav-map").href = "index.html" + h; } catch (e) {}
  readHash();
  if (!Atlas.boot()) return;
  const newsP = Atlas.fetchData("news.json").then((d) => (d && d.items) || [], () => []);  // optional file
  Atlas.fetchData("digest.json")
    .then((d) => { ENTRIES = (d && d.entries) || []; return newsP; })
    .then((n) => { NEWS = n; render(); })
    .catch((err) => { if (err.message !== "Sign-in required") $("#wn").innerHTML = `<p class="list-empty">Could not load the digest (${esc(err.message)}).</p>`; });
})();
