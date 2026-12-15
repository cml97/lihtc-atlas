# LIHTC Application Atlas

A map of every 4% and 9% LIHTC application from the last five years, with a page per property. Georgia first.

This repo is the website only, served by GitHub Pages at https://cml97.github.io/lihtc-atlas/. The data lives in
the private `cml97/lihtc-atlas-data` repo and reaches the site through the FHA Loan Atlas Cloudflare Worker, which
requires a Greysteel Microsoft sign-in, so nothing here holds application data.

| File | What it is |
| --- | --- |
| `index.html`, `app.js` | filter bar, results list and map |
| `property.html`, `property.js` | one application: figures, unit mix, sources of funds, parties, site facts |
| `auth.js` | sign-in handoff with the Worker and data loading |
| `config.js` | where the data comes from (the Worker URL) |
| `app.css` | styles |

## Preview locally

Clone `lihtc-atlas-data`, put this repo in its `site/` folder (or the other way round: the pipeline writes
`ga/out/ga_applications.json`, which `config.js` reads as `../ga/out` when `dataBase` is not a URL), then from
the data repo root:

```
python -m http.server 8765
```

and open http://localhost:8765/site/ .
