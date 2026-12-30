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
  dataFiles: ["index/ga.json", "index/va.json", "index/oh.json", "index/ca.json", "index/tx.json", "index/fl.json",
    "index/mi.json", "index/in.json", "index/sc.json", "index/mo.json", "index/or.json", "index/dc.json",
    "index/pa.json", "index/ny.json", "index/nj.json", "index/il.json", "index/tn.json", "index/co.json", "index/az.json", "index/nc.json", "index/wa.json", "index/md.json", "index/mn.json", "index/wi.json", "index/ky.json", "index/la.json", "index/al.json", "index/ct.json", "index/nv.json", "index/ok.json", "index/ms.json", "index/ar.json", "index/ia.json", "index/ks.json", "index/nm.json", "index/ne.json", "index/wv.json", "index/me.json", "index/nh.json", "index/ri.json", "index/de.json", "index/hi.json", "index/id.json", "index/mt.json", "index/vt.json", "index/sd.json", "index/nd.json", "index/wy.json", "index/ak.json"],
  states: { CA: { name: "California", agency: "CTCAC" }, TX: { name: "Texas", agency: "TDHCA" }, FL: { name: "Florida", agency: "Florida Housing" }, GA: { name: "Georgia", agency: "Georgia DCA" }, VA: { name: "Virginia", agency: "Virginia Housing" },
            OH: { name: "Ohio", agency: "OHFA" }, MI: { name: "Michigan", agency: "MSHDA" }, IN: { name: "Indiana", agency: "IHCDA" },
            SC: { name: "South Carolina", agency: "SC Housing" }, MO: { name: "Missouri", agency: "MHDC" }, OR: { name: "Oregon", agency: "OHCS" },
            DC: { name: "District of Columbia", agency: "DHCD and DCHFA" }, PA: { name: "Pennsylvania", agency: "PHFA" },
            NY: { name: "New York", agency: "HCR" }, NJ: { name: "New Jersey", agency: "NJHMFA" }, IL: { name: "Illinois", agency: "IHDA" },
            TN: { name: "Tennessee", agency: "THDA" }, CO: { name: "Colorado", agency: "CHFA" }, AZ: { name: "Arizona", agency: "ADOH" }, NC: { name: "North Carolina", agency: "NCHFA" }, WA: { name: "Washington", agency: "WSHFC" }, MD: { name: "Maryland", agency: "DHCD" }, MN: { name: "Minnesota", agency: "Minnesota Housing" }, WI: { name: "Wisconsin", agency: "WHEDA" }, KY: { name: "Kentucky", agency: "KHC" }, LA: { name: "Louisiana", agency: "LHC" }, AL: { name: "Alabama", agency: "AHFA" }, CT: { name: "Connecticut", agency: "CHFA (Connecticut)" }, NV: { name: "Nevada", agency: "Nevada Housing Division" }, OK: { name: "Oklahoma", agency: "OHFA (Oklahoma)" }, MS: { name: "Mississippi", agency: "Mississippi Home Corporation" }, AR: { name: "Arkansas", agency: "ADFA" }, IA: { name: "Iowa", agency: "IFA" }, KS: { name: "Kansas", agency: "KHRC" }, NM: { name: "New Mexico", agency: "MFA" }, NE: { name: "Nebraska", agency: "NIFA" }, WV: { name: "West Virginia", agency: "WVHDF" }, ME: { name: "Maine", agency: "MaineHousing" }, NH: { name: "New Hampshire", agency: "NH Housing" }, RI: { name: "Rhode Island", agency: "RIHousing" }, DE: { name: "Delaware", agency: "DSHA" }, HI: { name: "Hawaii", agency: "HHFDC" }, ID: { name: "Idaho", agency: "IHFA" }, MT: { name: "Montana", agency: "Montana Housing" }, VT: { name: "Vermont", agency: "VHFA" }, SD: { name: "South Dakota", agency: "SDHDA" }, ND: { name: "North Dakota", agency: "NDHFA" }, WY: { name: "Wyoming", agency: "WCDA" }, AK: { name: "Alaska", agency: "AHFC" } },
  basemapStyle: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
  // Aerial imagery: USGS The National Map (USDA NAIP orthoimagery), public domain, no key. US only.
  imageryTiles: "https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}",
  imageryAttribution: "Imagery: USDA, USGS The National Map",
  bounds: [[-124.7, 24.4], [-69.5, 50.6]],  // Oregon and California through Florida, Michigan and New York; the map fits the data once loaded
};
