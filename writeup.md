# BayouBio — Devpost writeup draft (rubric-mapped)

Team note: packet is ready solo or with a named team; the team-required vs solo
conflict is UNRESOLVED and flagged in README — verify on Devpost before freeze.
AI disclosure: Muse (Anthropic) built and analyzed this under Aaron Qin's
direction; full disclosure in README. Data: GBIF, presence-only (caveats below).

## The problem
Houston's bayous carry water hyacinth, giant salvinia, and apple snails — aquatic
invasives that choke waterways and that agencies treat with biocontrol, herbicide,
and mechanical removal. Field crews can't survey everywhere. The decision that
matters is not "show dots on a map" but "**which 12 sites do we visit first, and
where should we admit we don't know?**"

## What we built
A static web app over a ~5 km grid of Houston/Harris County (216 cells) using
**1,100 real GBIF occurrence records** (fetched 2026-12-22; hyacinth 332 usable,
giant salvinia 41, apple snails 727) pooled as "aquatic invasive recorded
presence" (106/216 cells). A presence/background logistic model (distance to a
hand-digitized bayou proxy, observer-effort proxy, location) produces a
recorded-presence likelihood per cell, bootstrap uncertainty, a three-state
verdict (survey-first / monitor / lower-priority) with an explicit **abstain**
state (48 cells), and a 12-visit *discovery* ranking over the 81 unrecorded,
non-abstain cells with expected-coverage math (7.66 expected recorded-presence
cells vs 5.23 random eligible cells, model-internal; 21.7% of eligible-pool
predicted presence mass). Already-recorded cells are excluded — visiting them
discovers nothing.

## Rubric mapping
- **Scientific Accuracy (30%)** — Presence-only data treated as presence-only:
  no fabricated absences, probabilities labeled recorded-presence likelihood,
  observer-effort bias named and modeled as a disclosed proxy, spatial-block
  holdout instead of leaky random splits, calibration reported, species pooled
  only with justification (salvinia's 41 records can't stand alone), tallow
  saturation recognized instead of modeled anyway.
- **Innovation and Creativity (25%)** — The wedge vs generic biodiversity
  dashboards: a decision under a fixed visit budget + an abstention state +
  validation against naive baselines, including publishing where the model
  *loses* (out-of-fold top-12 capture 7 vs 9 water / 8 density for baselines despite winning
  AUC 0.638 vs 0.579/0.563).
- **Potential Impact (20%)** — A survey-priority hypothesis a Houston crew,
  school, or watershed group could actually field-check; abstain cells tell
  them where new observations are most informative. Houston-local species and
  bayous, not a generic demo.
- **Execution and Quality (15%)** — Working static app (no CDN), reproducible
  pipeline (`node src/build.mjs` from raw GBIF responses), 11 passing unit
  tests covering AUC/holdout/calibration/abstention/ranking math.
- **Presentation (10%)** — One story: grid → ranked 12-visit plan → validation
  table → honesty ledger. Every number in the app traces to `data/results.json`.

## Validation (exact)
Spatial-block holdout (3 folds of ~15 km blocks): model AUC 0.669/0.617/0.629,
mean **0.638**; distance-to-water baseline 0.579; historical-density baseline
0.563. Calibration (out-of-fold): predicted 0.6–0.8 bin observed 0.65 (n=54,
well calibrated); low bins under-predict (0.16 predicted vs 0.56 observed,
n=9) — presence-only data make "low probability" cells often just unsurveyed,
exactly the bias we flag. Chinese tallow negative control: 185/216 cells
already recorded; model 0.571 vs density 0.644 — saturated, don't model.

## Presence-only bias caveats
No trustworthy absences; records are mostly iNaturalist human observations, so
effort (parks, trails, downtown) confounds biology. AUC is
presence-vs-background. Records span decades (hyacinth 1903–2026). Bayou
geometry is a hand-digitized proxy, not authoritative hydrography. No
water-quality layer is claimed — no verified downloadable source was in hand.
Treat the ranking as a survey hypothesis to field-check, strongest where the
model does not abstain.

## What's next
Field-check abstain cells (highest information gain), target-group background
sampling to correct effort bias, real hydrography + TPWD treatment records,
species-specific models where record counts allow.
