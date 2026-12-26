# BayouBio

BayouBio spends a 12-visit survey budget on the squares that look most like places where Houston aquatic invasives have been reported, using 1,100 real GBIF records. It is a planning tool, not a proven predictor. On the quoted held-out setup it scored AUC 0.638 against 0.579 and 0.563 for two simple rules, but across 29 setups a model that only knows distance from downtown did better (0.634 against 0.616), and its top 12 squares held fewer sightings than the simple rules.

Presence-only GBIF records — recorded-presence likelihood, not occupancy. The model's bayou distances use hand-drawn lines; the map draws waterways from the USGS National Hydrography Dataset for orientation only.

![Start page: the 12-visit plan on the map](screenshots/1-mission-1440.png)

![Planner: the model's picks and the near-water picks](screenshots/3-planner-1440.png)

## Run it
Live: https://bayoubio.vercel.app

Or open `index.html` locally. No server, install, network or API key.

```
node --test            # 39 tests: math, planning, data, wording
node src/build.mjs     # rebuild every number from data/snapshot/
node src/fetch.mjs     # refresh the snapshot from GBIF (changes the numbers)
```

## Pages
| Link | Job |
|---|---|
| `#/mission` (Start) | The claim, the map and the current plan |
| `#/map` | 216 cells, records by species, verdicts, why a cell scores as it does |
| `#/plan` | Budget 4 to 24, lock and exclude, expected-visits curve |
| `#/proof` | Held-out blocks, both scoreboards, calibration, tallow control |
| `#/uncertainty` | 60 resamples, three cell states, observer effort, record age |
| `#/method` | Provenance, model, limits, references, AI use |
| `#/export` | Printable field plan, CSV, JSON |

On screen the pages are named Start, Survey Map, Planner, Test results, How sure, Method and Field Plan, and cells are called squares. Keys 1 to 7 change page. Arrow keys move on the map, Enter locks a cell, Space plays resamples or steps folds. **2-minute tour** runs the two-minute demo.

## Architecture
```
GBIF API --src/fetch.mjs--> data/snapshot/*.json
                                   |
                     src/build.mjs + src/lib.js
                                   |
          data.js    boot.js    lib.browser.js    data/results.json    SOURCES.md
              \          |           /
               src/components/  (model, map, dossier)
                          |
  src/store.js <--> src/pages/*.js <--> src/main.js (hash router) <-- src/tour.js
 (shared state,        one module per page
  localStorage)
```
Pages are classic scripts because browsers block ES modules on `file://`. `lib.browser.js` is generated from `src/lib.js`, so the app runs the same functions the tests check.

## Results
| | AUC, spatial-block holdout (3 folds) | Recorded cells in top 12 (out of fold) |
|---|---|---|
| Model | 0.638 (0.669 / 0.617 / 0.629, pooled 0.626) | 7 |
| Distance to water | 0.579 | 9 |
| Record density | 0.563 | 8 |

- 12 visits over 81 unrecorded, non-abstain cells: score total 7.66 against 5.23 for random cells. That is a sum of model scores, not a count of expected finds.
- Verdicts over 216 cells: survey-first 41, monitor 115, lower-priority 12, abstain 48.
- 29 block layouts: ahead of distance to water in 27, ahead of record density in 19.
- The same 29 layouts: ahead of distance from downtown alone in only 9 (average 0.634 for downtown, 0.616 for the model). We cannot show habitat signal beyond where people report.
- AUC is scored over all 216 cells, while the plan picks only unrecorded ones, so the plan itself is untested.
- Distance from downtown alone: 0.604. Model without it: 0.603.
- Chinese tallow control: recorded in 185 of 216 cells; model 0.571, density 0.644.

## Data
1,100 aquatic records: water hyacinth 332, giant salvinia 41, island apple snail 690, channeled apple snail 37, pooled. Fetched 2026-12-22. The snapshot in `data/snapshot/` was fetched again on 2026-12-25 and gave the same count in every cell. Observer names are not stored. Records keep their publishers' licences (712 of the 1,100 are CC BY-NC, so no commercial reuse); datasets are credited in `SOURCES.md`.

## Limits
- Presence-only: no record may mean unsurveyed, inaccessible or not there. The model cannot tell.
- Most records are iNaturalist observations, so they follow where people go.
- No species-specific model. Giant salvinia has 41 records, 37 of them in one cell.
- Records span 1903 to 2026 for hyacinth; old ones may not describe today.
- The model's bayous are ten straight segments drawn by eye; the mapped USGS waterways are display only. No water-quality data.
- The grid is a rectangle. Cell centres were not checked for access.
- The route is a straight-line visiting order, not a road route.
- Abstain thresholds are hand-set, and the bootstrap spread is probably too narrow.

## Earlier work
Ranking places to look for these invaders is not new.

- Byers, J. E., McDowell, W. G., Dodd, S. R., Haynie, R. S., Pintor, L. M., & Wilde, S. B. (2013). Climate and pH predict the potential range of the invasive apple snail (Pomacea insularum) in the southeastern United States. PLOS ONE, 8(2), e56812. https://doi.org/10.1371/journal.pone.0056812
- Roberts, C. P., Grant, W. E., Horton, M. L., LaBrie, L. A. P., Peterson, M. R., Rogosch, J. S., & Wang, H.-H. (2024). Balancing ecology and practicality to rank waterbodies for preventative invasive species management. Ecological Solutions and Evidence, 5(3), e12362. https://doi.org/10.1002/2688-8319.12362

BayouBio is a much smaller visit planner for Houston that shows its own failed tests.

## References
Bibliographic details were checked against Crossref on 2026-12-25.

1. Guillera-Arroita, G., Lahoz-Monfort, J. J., Elith, J., Gordon, A., Kujala, H., Lentini, P. E., McCarthy, M. A., Tingley, R., & Wintle, B. A. (2015). Is my species distribution model fit for purpose? Matching data and models to applications. Global Ecology and Biogeography, 24(3), 276–292. https://doi.org/10.1111/geb.12268
   *Used for:* What presence records can tell depends on who looked where. They cannot say how likely an invader is to be there. Hence recorded-presence likelihood, abstention and the unrecorded-cell pool.
2. Yackulic, C. B., Chandler, R., Zipkin, E. F., Royle, J. A., Nichols, J. D., Campbell Grant, E. H., & Veran, S. (2013). Presence-only modelling using MAXENT: When can we trust the inferences?. Methods in Ecology and Evolution, 4(3), 236–243. https://doi.org/10.1111/2041-210x.12004
   *Used for:* A warning, not our algorithm: presence-only output is easy to misread when sampling bias and detection are ignored. Hence the standing label and the effort feature.
3. Phillips, S. J., Dudík, M., Elith, J., Graham, C. H., Lehmann, A., Leathwick, J., & Ferrier, S. (2009). Sample selection bias and presence-only distribution models: Implications for background and pseudo-absence data. Ecological Applications, 19(1), 181–197. https://doi.org/10.1890/07-2153.1
   *Used for:* What counts as background is a modelling decision. The paper corrects bias with a background drawn from related sightings; we did not do that.
4. Warton, D. I., & Shepherd, L. C. (2010). Poisson point process models solve the “pseudo-absence problem” for presence-only data in ecology. The Annals of Applied Statistics, 4(3), 1383–1402. https://doi.org/10.1214/10-AOAS331
   *Used for:* An interpretive frame: presence-only data describe where records happen, and background cells are not surveyed-empty. We do not fit a point process.
5. Elith, J., Phillips, S. J., Hastie, T., Dudík, M., Chee, Y. E., & Yates, C. J. (2011). A statistical explanation of MaxEnt for ecologists. Diversity and Distributions, 17(1), 43–57. https://doi.org/10.1111/j.1472-4642.2010.00725.x
   *Used for:* Presence is contrasted with background, so the background extent is disclosed. We fit a logistic regression.
6. Beck, J., Böller, M., Erhardt, A., & Schwanghart, W. (2014). Spatial bias in the GBIF database and its effect on modeling species’ geographic distributions. Ecological Informatics, 19, 10–15. https://doi.org/10.1016/j.ecoinf.2013.11.002
   *Used for:* GBIF clusters where observers are. Hence the effort proxy and the observer-effort view.
7. Roberts, D. R., Bahn, V., Ciuti, S., Boyce, M. S., Elith, J., Guillera-Arroita, G., Hauenstein, S., Lahoz-Monfort, J. J., Schröder, B., Thuiller, W., Warton, D. I., Wintle, B. A., Hartig, F., & Dormann, C. F. (2017). Cross-validation strategies for data with temporal, spatial, hierarchical, or phylogenetic structure. Ecography, 40(8), 913–929. https://doi.org/10.1111/ecog.02881
   *Used for:* Block cross-validation when predicting to new places, with their warning that blocking can force extrapolation.
8. Valavi, R., Elith, J., Lahoz-Monfort, J. J., & Guillera-Arroita, G. (2019). blockCV: An R package for generating spatially or environmentally separated folds for k-fold cross-validation of species distribution models. Methods in Ecology and Evolution, 10(2), 225–232. https://doi.org/10.1111/2041-210X.13107
   *Used for:* Separated folds are standard practice. Our blocks are our own few lines of code, not this package.
9. Ploton, P., Mortier, F., Réjou-Méchain, M., Barbier, N., Picard, N., Rossi, V., Dormann, C., Cornu, G., Viennois, G., Bayol, N., Lyapustin, A., Gourlet-Fleury, S., & Pélissier, R. (2020). Spatial validation reveals poor predictive performance of large-scale ecological mapping models. Nature Communications, 11, 4540. https://doi.org/10.1038/s41467-020-18321-y
   *Used for:* Non-spatial validation can make a map look skilful when it is not. So no random-split score is reported.
10. Lobo, J. M., Jiménez-Valverde, A., & Real, R. (2008). AUC: A misleading measure of the performance of predictive distribution models. Global Ecology and Biogeography, 17(2), 145–151. https://doi.org/10.1111/j.1466-8238.2007.00358.x
   *Used for:* AUC hides where errors are and depends on the background. So it sits beside calibration, the top-12 result and the held-out disagreement map.

## AI disclosure
AI tools did much of the work under Aaron Qin's direction. Muse (Meta) researched the brief and wrote the first analysis code and draft. A GPT mock-up suggested the map with route pins. Claude (Anthropic) audited the analysis, added the robustness checks and built the app.

## Team
The BioDiscovery Devpost rules allow entering alone or in teams of up to four.
