// Where the site reads its data.
//
// Production: the FHA Loan Atlas Worker, which also serves this atlas's private repo (cml97/lihtc-atlas-data)
// under the /lihtc prefix, behind the Greysteel Microsoft sign-in. No trailing slash.
// Local preview (python -m http.server from the data repo root, then open /site/): the pipeline output on disk,
// picked automatically when the page is served from localhost (add ?remote=1 to test the Worker and sign-in locally).
var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !/[?&]remote=1/.test(location.search);
window.ATLAS_CONFIG = {
  dataBase: LOCAL ? "../ga/out" : "https://fha-loan-data.clederberg.workers.dev/lihtc",
  dataFile: "ga_applications.json",
  basemapStyle: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
  georgiaBounds: [[-85.75, 30.25], [-80.7, 35.05]],
};
