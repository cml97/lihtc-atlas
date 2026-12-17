/* Data review: records the refresh check flagged (data/review.json, written by tools/validate.py) */
(function () {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const KINDS = { sources: "Sources do not tie", figure: "Figure out of range", location: "Location", status: "Award result", ocr: "Read from a scan", units: "Unit mix", soft: "Soft funds" };
  const F = { state: "", kind: "" };
  let ROWS = [];

  function render() {
    const rows = ROWS.filter((x) => (!F.state || x.state === F.state) && (!F.kind || x.kind === F.kind));
    const count = (key, val) => ROWS.filter((x) => x[key] === val && (key === "state" ? !F.kind || x.kind === F.kind : !F.state || x.state === F.state)).length;
    const states = [...new Set(ROWS.map((x) => x.state))].sort();
    const seg = (key, opts, label) => `<div class="fgroup"><span class="flabel">${label}</span><div class="segmented" role="group" aria-label="${label}">
      <button type="button" data-k="${key}" data-v="" class="${F[key] ? "" : "is-on"}">All</button>${opts.map(([v, t]) =>
        `<button type="button" data-k="${key}" data-v="${esc(v)}" class="${F[key] === v ? "is-on" : ""}">${esc(t)} <span class="muted">${count(key, v)}</span></button>`).join("")}</div></div>`;
    const body = rows.map((x) => `<tr><td><a href="property.html?id=${encodeURIComponent(x.id)}">${esc(x.name)}</a></td><td>${esc(x.state)}</td>
      <td class="n">${x.year || ""} ${esc(x.credit || "")}</td><td>${esc(x.status === "Pending / unknown" ? "Pending" : x.status || "")}</td>
      <td>${esc(KINDS[x.kind] || x.kind)}</td><td>${esc(x.why)}</td></tr>`).join("");
    $("#rv").innerHTML = `<div class="bench-head"><div><h1>Data review</h1>
      <p class="bench-sub">Records the refresh check flagged for a second look: ${ROWS.length.toLocaleString()} flags on ${new Set(ROWS.map((x) => x.id)).size.toLocaleString()} applications.
      Nothing here blocks a refresh; a broken file does, and the refresh job then stops without publishing.</p></div>
      <button type="button" class="btn" id="rv-dl">Download (Excel)</button></div>
      <div class="bench-bar"><div class="fgroup"><span class="flabel">State</span><div id="rv-state"></div></div>${seg("kind", Object.entries(KINDS), "Issue")}</div>
      ${rows.length ? `<div class="bench-scroll"><table class="t rv-t"><thead><tr><th>Property</th><th>State</th><th class="n">Round</th><th>Status</th><th>Issue</th><th>Detail</th></tr></thead>
      <tbody>${body}</tbody></table></div>` : `<p class="list-empty">Nothing flagged for these filters.</p>`}`;
    const nm = (s) => ((window.ATLAS_CONFIG.states || {})[s] || {}).name || s;
    Atlas.statePicker($("#rv-state"), { value: F.state, onChange: (v) => { F.state = v; render(); },
      states: states.slice().sort((a, b) => nm(a).localeCompare(nm(b))).map((s) => [s, nm(s), count("state", s)]) });
  }
  $("#rv").addEventListener("click", (e) => {
    const b = e.target.closest("[data-k]");
    if (b) { F[b.dataset.k] = b.dataset.v; render(); return; }
    if (e.target.closest("#rv-dl")) {
      const rows = ROWS.filter((x) => (!F.state || x.state === F.state) && (!F.kind || x.kind === F.kind));
      Measures.download("atlas-data-review", rows, [["ID", (x) => x.id], ["Name", (x) => x.name], ["State", (x) => x.state], ["Year", (x) => x.year],
        ["Credit", (x) => x.credit], ["Status", (x) => x.status], ["Issue", (x) => KINDS[x.kind] || x.kind], ["Detail", (x) => x.why]]);
    }
  });
  try { const h = sessionStorage.getItem("atlasHash"); if (h) $("#nav-map").href = "index.html" + h; } catch (e) {}
  if (!Atlas.boot()) return;
  Atlas.fetchData("review.json")
    .then((rows) => { ROWS = rows; render(); })
    .catch((err) => { if (err.message !== "Sign-in required") $("#rv").innerHTML = `<p class="list-empty">Could not load the review list (${esc(err.message)}).</p>`; });
})();
