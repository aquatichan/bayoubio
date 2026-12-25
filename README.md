# BayouBio — BioDiscovery floor entry

**Event:** BioDiscovery: Exploring the Science of Life (Global Innovation League, Devpost).
**Deadline: Sat Dec 26, 2026, 2:00pm CT.** Prize reality: $0 cash, recognition only.
**Status: floor build complete and tested; NOT submitted.** Submission needs Aaron's
explicit yes (batched submit-yes per factory queue).

> **⚠️ TEAM-REQUIRED vs SOLO — UNRESOLVED.** Solo registration succeeded Dec 21, 2026,
> but "Team required" eligibility text was reported, while indexed rules text says
> "Participants may compete individually or in teams of up to four members"
> (https://biodiscovery.devpost.com/rules). This packet is ready solo OR with a named
> team. Before freeze, live-check the Devpost header/team field; if team-required is
> enforced, Aaron decides: add a teammate (real contribution + consent) or organizer
> clarification (show-before-send). Nothing here resolves it by signup or message.

## What it is
Where should Houston survey first for aquatic invasive species, given a fixed budget
of field visits? BayouBio pools real GBIF occurrence records for water hyacinth,
giant salvinia, and apple snails over a Houston/Harris County grid (~5 km cells,
216 cells), fits a presence/background logistic model, validates it with
**spatial-block holdout** against two naive baselines, reports calibration and
bootstrap uncertainty, abstains where it shouldn't be trusted, and ranks a
12-visit survey plan with expected-coverage math.

## Exact state (verified 2026-12-22)
- **Real data, not synthetic.** GBIF occurrence search API, fetched
  **2026-12-22T23:03Z**, no auth. Query per species:
  `https://api.gbif.org/v1/occurrence/search?scientificName=<name>&decimalLatitude=29.5,30.1&decimalLongitude=-95.9,-95.0&hasCoordinate=true`
  paginated `limit=300`. Raw responses in `data/*.json`; derived `data/results.json`.
- Records (GBIF count → usable after dropping coordinate uncertainty >10 km):
  water hyacinth *Pontederia/Eichhornia crassipes* 336 → 332; giant salvinia
  *Salvinia × molesta* 41 → 41; island apple snail *Pomacea maculata* 701 → 690;
  channeled apple snail *Pomacea canaliculata* 38 → 37; Chinese tallow
  *Triadica sebifera* 2,951 → 2,873. (Querying *Eichhornia* and *Pontederia*
  returns the same 336 records — synonym resolved by GBIF; counted once.
  Genus-only *Pomacea* returned 0; species-level names required.)
- Aquatic pool: 1,100 usable records, presence in 106/216 cells.
- **Validation (spatial-block holdout, 3 folds): model AUC 0.669 / 0.617 / 0.629,
  mean 0.638** (pooled out-of-fold 0.626) vs distance-to-water baseline mean 0.579
  and historical-density baseline mean 0.563.
- **Honest negative:** out-of-fold top-12 capture is model 7 vs 9 (water) vs 8
  (density) known-presence cells. Model wins AUC, loses top-k capture — reported,
  not hidden. The 12-visit plan is a *discovery* plan over the 81 unrecorded,
  non-abstain cells only (9 of the old unrestricted top-12 already had records —
  56 records among them — so it discovered nothing; fixed Dec 24 audit, along
  with a fold-0-only density-baseline leakage that had inflated density capture
  8 → 9). Expected detections: 7.66 vs 5.23 random eligible cells
  (model-internal), 21.7% of the eligible pool's predicted presence mass.
- Verdicts: survey-first 41 cells, monitor 115, lower-priority 12, **abstain 48**.
- Chinese tallow negative control: recorded in 185/216 cells (saturated);
  model mean AUC 0.571, density baseline 0.644 — priority modeling is pointless
  where the invader is already everywhere. Included to show the method knows
  when not to apply itself.
- Features: distance to hand-digitized bayou proxy + proximity transform,
  distance-to-downtown (observer-effort proxy) + transform, lat, lon.
  **Bayou lines are an approximate proxy, not authoritative hydrography.**
  No water-quality join is claimed (no verified downloadable source in hand).

## Presence-only bias caveats (read before believing the map)
GBIF occurrence data are **presence-only**: no trustworthy absences. A cell with
no records may be unsurveyed, inaccessible, or genuinely clean — the model cannot
tell. Most records are iNaturalist human observations (e.g. 2,849/2,873 tallow),
so records track observer effort (parks, trails, population) as much as biology.
Probabilities here are *recorded-presence* likelihood. AUC is presence-vs-background,
not presence-vs-true-absence. Spatial-block holdout reduces proximity leakage but
cannot remove effort bias. Records span 1903–2026 (hyacinth); old records may not
reflect current distribution. Pooling four aquatic species assumes shared habitat
signal — reasonable for "survey for aquatic invasives," wrong for species-specific
management. Giant salvinia alone (41 records) is too sparse to model solo.

## Run it
Open `index.html` (static, no CDN, no build). Rebuild results:
`node src/build.mjs`. Tests: `node --test` (11 tests: AUC, logistic, spatial
blocks, calibration, abstention, ranking budget math, provenance/labeling).

## AI disclosure
AI tools were used and are disclosed per event rules ("AI tools are permitted but
must be disclosed"): Muse (Anthropic) researched the evidence pack, wrote the code,
fetched and analyzed the GBIF data, and drafted this README/writeup under Aaron
Qin's direction. Dataset and literature sources are credited below. No Septris
code was reused; civtech ranking-under-capacity lineage (TerraGauge/After Closure)
is method inspiration only, no code or data cloned.

## Sources
- GBIF occurrence API — https://api.gbif.org/ (query + fetch date above)
- Event/rules — https://biodiscovery.devpost.com/ · https://biodiscovery.devpost.com/rules
- Houston/Galveston invasive guide — https://gbep.texas.gov/invasive-species-guide/
- TPWD aquatic invasives — https://tpwd.texas.gov/landwater/water/aquatic-invasives/aquatic_invasive_plants.phtml
- Armand Bayou watershed summary (H-GAC) — hyacinth/tallow dominance, applesnails

## NEEDS AARON
1. Submit yes/no (and solo vs team resolution — see flag above) before Dec 26 ~1pm CT.
2. Optional: 2–4 min demo video walking the grid → ranking → honesty ledger.
3. Nothing else: no API keys, no spend, no signups pending.
