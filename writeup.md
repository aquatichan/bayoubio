# Which bayou should we check next? BayouBio

**Status:** working prototype. Nobody has visited a planned square and no group has used it. It works from public sightings only, so it can suggest where to look, not where a species lives.

**Try it:** https://bayoubio.vercel.app
**Code:** https://github.com/aquatichan/bayoubio

## Inspiration
Giant salvinia is a floating fern that can double the size of an infestation in one week ([Texas Parks and Wildlife](https://tpwd.texas.gov/huntwild/wild/species/exotic/index.phtml)). Where it covers the water, oxygen can run out and fish can die ([Texas State University](https://tsusinvasives.org/home/database/salvinia-molesta)). Water hyacinth mats also cut light and oxygen and clog canals and intake pumps ([source](https://tsusinvasives.org/home/database/eichhornia-crassipes)). Invasive apple snails eat plants and can carry rat lungworm, a parasite that can infect people ([source](https://tsusinvasives.org/home/database/pomacea-maculata)).

All of these have been reported around Houston, a city laced with bayous (slow creeks and rivers). Finding a new patch early matters, but checking takes people's time.

So picture one person: a volunteer survey lead with time for 12 visits. Their question is simple. **Which stretch of bayou should we check next?**

Public sightings seem like the answer, but they show where people reported something. They do not show where nobody looked. I wanted a tool that helps spend those 12 visits and is honest about that gap.

## What it does
Open the live link and try these:

1. **Start.** A map with 12 numbered visits. It says 81 squares (about 5 km each) have no sighting yet and could be visited.
2. **Survey Map.** Click visit 6, the model's top square. It scores 0.74 out of 1, and the panel shows what pushed the score up. "No call" highlights 48 squares where the model is too unsteady to say.
3. **Planner.** Drag the budget from 4 to 24 visits and the route redraws. Keep squares in or leave them out. Corner marks show what a simple rule, "go nearest a bayou", would pick. At 12 visits the two share 6 squares.
4. **Test results.** See which blocks of map were hidden, both scoreboards, and the 29 redrawn tests.
5. **How sure.** Play 60 refits of the model and watch which squares flicker.
6. **Method** and **Field Plan.** Sources and limits, then a printable sheet with "visited" and "seen" boxes, reporting contacts, CSV and JSON.

## How we built it
The data is 1,100 public records from GBIF, the Global Biodiversity Information Facility: 332 water hyacinth, 41 giant salvinia and 727 apple snails of two species. Records with location uncertainty above 10 km were dropped.

The area is cut into 216 squares. A square counts as 1 if it has any record and 0 if it has none. A 0 means "no report", not "not there". A small presence/background logistic regression learns from distance to a hand-drawn bayou line, distance from downtown (a stand-in for where people look) and map position. One model covers all the species together.

The app is plain HTML, CSS and JavaScript. It needs no server, account or key, and runs offline from the downloaded folder. 39 tests check the math, the data and the wording.

## Evaluation
The main metric is AUC: how often a square with sightings is ranked above one without. 0.5 is a coin flip and 1.0 is perfect. To test it, we hide whole blocks of map about 15 km wide, train on the rest, and score the hidden part. That is spatial-block holdout, and it stops the model from copying next-door squares.

We compare against three simpler methods: distance to water, records in neighbouring squares, and a model that knows only distance from downtown.

| Method | AUC, main setup | Average AUC, 29 setups | Sightings in its top 12 |
|---|---|---|---|
| BayouBio | **0.638** | 0.616 | 7 |
| Distance from downtown only | 0.604 | **0.634** | not measured |
| Distance to water | 0.579 | 0.580 | 9 |
| Nearby records | 0.563 | 0.599 | 8 |

In plain words:

- In the main setup, BayouBio ranks hidden squares better than the others, but not by much.
- When the hidden blocks are redrawn 29 ways, distance from downtown does better on average. BayouBio beat it in only 9. It beat distance to water in 27 and nearby records in 19.
- In the top 12, which is what a crew would actually use, both simple rules found more squares with sightings.
- So we cannot show the model has learned where these species live, beyond where people report things.

The test scores all 216 squares, while the plan picks only squares with no sighting. The plan itself is still untested.

At 12 visits the plan's scores add up to 7.66, against 5.23 for random eligible squares. This is the model grading itself. It is not a count of expected finds.

As a check on an invasive tree, Chinese tallow is already recorded in 185 of 216 squares. There the model scores 0.571 and counting nearby records scores 0.644, so BayouBio makes no tallow plan.

## Where it fails
- The data is presence-only: no report does not mean the species is not there.
- Most records come from iNaturalist, so they follow where people go.
- The model measures distance to ten straight lines drawn by hand. The map shows real waterways from the USGS National Hydrography Dataset, for orientation only.
- Square centres are not checked for access. One may be open water or private land.
- The route is straight lines, not roads.
- Giant salvinia has 41 records, 37 of them in one square. There is no separate ranking for any one species.
- Low scores are unreliable: 9 hidden squares scored under 0.2, and 56% of them had sightings.
- Some records are decades old.
- The "no call" cut-offs were set by hand, and the spread between refits is probably too narrow.

## Who benefits, and who could be harmed
A volunteer lead or field surveyor gets a plan, a printed sheet and clear places to report a find: the [Texas Invasives form](https://texasinvasives.org/action/report.php) for salvinia and apple snails, invasives@shsu.edu for water hyacinth, or AquaticInvasives@tpwd.texas.gov.

The harm could be real too. Someone might read a dim square as safe and never look. Visits might keep flowing to places that are already watched, leaving quieter neighbourhoods unchecked. A volunteer might go somewhere unsafe or private. The app says no square is confirmed clear, asks people to leave live plants and snails where they are, and does not store observer names.

## Challenges
The data holds sightings only, so every claim had to be about reports. The harder part was the testing. The model looked good against two rules until we compared it with distance from downtown across many setups. We also had been calling a sum of scores "visits expected to find something". It is not that, so we changed the wording.

## What we learned
One good split can flatter a model. A better average ranking can still be worse at the top of the list. And for public sighting data, "where do people look?" is a baseline worth running first.

## What's next
Visit planned squares and record what is found, including nothing. That gives the first real test. Then correct for where people look using other sighting groups, as Phillips et al. (2009) suggest, and replace the hand-drawn bayous with mapped waterways.

## Prior work
Ranking places to search for these invaders is not new. Byers et al. (2013) mapped where the island apple snail could live across the southeastern USA. Roberts et al. (2024) ranked Arkansas waterbodies for early detection of giant salvinia. BayouBio is a much smaller planner for Houston that shows its own failed tests.

## Data and attribution
Records come from [GBIF](https://www.gbif.org), mostly [iNaturalist Research-grade Observations](https://doi.org/10.15468/ab3s5x), with the [USGS Nonindigenous Aquatic Species database](https://doi.org/10.15468/ijccz9), [Pomacea maculata records](https://doi.org/10.15468/sgcyxg) and other publishers. Every dataset and DOI is listed in [SOURCES.md](https://github.com/aquatichan/bayoubio/blob/main/SOURCES.md). Licences are CC0, CC BY or CC BY-NC; 712 of the 1,100 records are CC BY-NC, so the data is for non-commercial use. Font: Bricolage Grotesque, SIL Open Font License.

## AI disclosure
AI tools did much of the work under Aaron Qin's direction. Muse (Meta) researched the brief and wrote the first analysis code and draft. A GPT mock-up suggested the map with route pins. Claude (Anthropic) audited the analysis, added the robustness checks and built the app. The records are real GBIF data; nothing is synthetic.

## References
- Beck, J., Böller, M., Erhardt, A., & Schwanghart, W. (2014). Spatial bias in the GBIF database and its effect on modeling species’ geographic distributions. Ecological Informatics, 19, 10–15. https://doi.org/10.1016/j.ecoinf.2013.11.002
- Byers, J. E., McDowell, W. G., Dodd, S. R., Haynie, R. S., Pintor, L. M., & Wilde, S. B. (2013). Climate and pH predict the potential range of the invasive apple snail (Pomacea insularum) in the southeastern United States. PLOS ONE, 8(2), e56812. https://doi.org/10.1371/journal.pone.0056812
- Elith, J., Phillips, S. J., Hastie, T., Dudík, M., Chee, Y. E., & Yates, C. J. (2011). A statistical explanation of MaxEnt for ecologists. Diversity and Distributions, 17(1), 43–57. https://doi.org/10.1111/j.1472-4642.2010.00725.x
- Guillera-Arroita, G., Lahoz-Monfort, J. J., Elith, J., Gordon, A., Kujala, H., Lentini, P. E., McCarthy, M. A., Tingley, R., & Wintle, B. A. (2015). Is my species distribution model fit for purpose? Matching data and models to applications. Global Ecology and Biogeography, 24(3), 276–292. https://doi.org/10.1111/geb.12268
- Lobo, J. M., Jiménez-Valverde, A., & Real, R. (2008). AUC: A misleading measure of the performance of predictive distribution models. Global Ecology and Biogeography, 17(2), 145–151. https://doi.org/10.1111/j.1466-8238.2007.00358.x
- Phillips, S. J., Dudík, M., Elith, J., Graham, C. H., Lehmann, A., Leathwick, J., & Ferrier, S. (2009). Sample selection bias and presence-only distribution models: Implications for background and pseudo-absence data. Ecological Applications, 19(1), 181–197. https://doi.org/10.1890/07-2153.1
- Ploton, P., Mortier, F., Réjou-Méchain, M., Barbier, N., Picard, N., Rossi, V., Dormann, C., Cornu, G., Viennois, G., Bayol, N., Lyapustin, A., Gourlet-Fleury, S., & Pélissier, R. (2020). Spatial validation reveals poor predictive performance of large-scale ecological mapping models. Nature Communications, 11, 4540. https://doi.org/10.1038/s41467-020-18321-y
- Roberts, C. P., Grant, W. E., Horton, M. L., LaBrie, L. A. P., Peterson, M. R., Rogosch, J. S., & Wang, H.-H. (2024). Balancing ecology and practicality to rank waterbodies for preventative invasive species management. Ecological Solutions and Evidence, 5(3), e12362. https://doi.org/10.1002/2688-8319.12362
- Roberts, D. R., Bahn, V., Ciuti, S., Boyce, M. S., Elith, J., Guillera-Arroita, G., Hauenstein, S., Lahoz-Monfort, J. J., Schröder, B., Thuiller, W., Warton, D. I., Wintle, B. A., Hartig, F., & Dormann, C. F. (2017). Cross-validation strategies for data with temporal, spatial, hierarchical, or phylogenetic structure. Ecography, 40(8), 913–929. https://doi.org/10.1111/ecog.02881
- Valavi, R., Elith, J., Lahoz-Monfort, J. J., & Guillera-Arroita, G. (2019). blockCV: An R package for generating spatially or environmentally separated folds for k-fold cross-validation of species distribution models. Methods in Ecology and Evolution, 10(2), 225–232. https://doi.org/10.1111/2041-210X.13107
- Warton, D. I., & Shepherd, L. C. (2010). Poisson point process models solve the “pseudo-absence problem” for presence-only data in ecology. The Annals of Applied Statistics, 4(3), 1383–1402. https://doi.org/10.1214/10-AOAS331
- Yackulic, C. B., Chandler, R., Zipkin, E. F., Royle, J. A., Nichols, J. D., Campbell Grant, E. H., & Veran, S. (2013). Presence-only modelling using MAXENT: When can we trust the inferences?. Methods in Ecology and Evolution, 4(3), 236–243. https://doi.org/10.1111/2041-210x.12004
