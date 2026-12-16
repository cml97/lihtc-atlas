// Where the site reads its data.
//
// Production: the FHA Loan Atlas Worker, which also serves this atlas's private repo (cml97/lihtc-atlas-data)
// under the /lihtc prefix, behind the Greysteel Microsoft sign-in. No trailing slash.
// Local preview (python -m http.server from the data repo root, then open /site/): the pipeline output in data/,
// picked automatically when the page is served from localhost (add ?remote=1 to test the Worker and sign-in locally).
var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !/[?&]remote=1/.test(location.search);
window.ATLAS_CONFIG = {
  dataBase: LOCAL ? "../data" : "https://fha-loan-data.clederberg.workers.dev/lihtc",
  // One file per state, written by tools/merge_<state>.py. A state whose file is missing is skipped.
  // the light index (map, Benchmarks, Market, comps); property and compare pages add data/detail/<st>/<id>.json
  dataFiles: ["index/ga.json", "index/va.json", "index/oh.json", "index/ca.json", "index/tx.json", "index/fl.json"],
  states: { CA: { name: "California", agency: "CTCAC" }, TX: { name: "Texas", agency: "TDHCA" }, FL: { name: "Florida", agency: "Florida Housing" }, GA: { name: "Georgia", agency: "Georgia DCA" }, VA: { name: "Virginia", agency: "Virginia Housing" },
            OH: { name: "Ohio", agency: "OHFA" } },
  basemapStyle: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
  // Aerial imagery: USGS The National Map (USDA NAIP orthoimagery), public domain, no key. US only.
  imageryTiles: "https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}",
  imageryAttribution: "Imagery: USDA, USGS The National Map",
  bounds: [[-124.6, 24.4], [-75.2, 42.1]],  // California and Texas through Florida, Ohio and Virginia; the map fits the data once loaded
};
