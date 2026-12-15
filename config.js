// Where the site reads its data.
//
// Production: the FHA Loan Atlas Worker, which also serves this atlas's private repo (cml97/lihtc-atlas-data)
// under the /lihtc prefix, behind the Greysteel Microsoft sign-in. No trailing slash.
//   dataBase: "https://fha-loan-data.clederberg.workers.dev/lihtc"
// Local preview (python -m http.server from the data repo root, then open /site/): the pipeline output on disk.
//   dataBase: "../ga/out"
window.ATLAS_CONFIG = {
  dataBase: "../ga/out",
  dataFile: "ga_applications.json",
  basemapStyle: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
  georgiaBounds: [[-85.75, 30.25], [-80.7, 35.05]],
};
