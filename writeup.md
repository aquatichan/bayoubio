# BayouBio

Try it: https://bayoubio.vercel.app. Code: https://github.com/aquatichan/bayoubio

Where should someone look first for invasive water plants and snails in Houston's bayous (slow creeks and rivers)? BayouBio picks 12 places to check, from 1,100 public sightings on GBIF. It is a lead, not a proven predictor: on parts of the map it never saw, it scored AUC 0.638 (0.5 is a coin flip, 1.0 is perfect) against 0.579 and 0.563 for two simple rules, but across 29 such tests, distance from downtown alone did better (0.634 against 0.616).

## Inspiration
Water hyacinth, giant salvinia and apple snails are in Houston's bayous, and whoever checks for them can only visit so many places. Public sighting data says where people have recorded them. It does not say where nobody has looked. I wanted a tool that spends a small survey budget well and is open about the difference.

## What it is good for
It is a planning and checking tool, not a better predictor: in the top 12 a simple near-water rule did better. The app puts both plans on one map, shows which squares have no reported sighting, marks where the model will not make a call, and prints a sheet with how to report a find. No report on record does not mean nobody has looked there.

## Scientific rigour
The model is a presence/background logistic regression, tested by hiding whole blocks of map. It ranks hidden squares modestly better than two simple rules (AUC 0.638 against 0.579 and 0.563), but its top 12 held 7 squares with sightings against 9 and 8. Over 29 ways of hiding blocks, a model that only knows distance from downtown averaged 0.634 to our 0.616, so we cannot show ours learned habitat beyond where people report. Scores under 0.2 were unreliable. Records show where people reported a species, not everywhere it lives.

## Innovation
The plan is shown next to a simple rival, "go nearest a bayou". At 12 visits they share 6 squares. We tested whether agreement helps: on hidden areas the shared picks had sightings 3 of 5 times, no better than the model alone, and we say so. The model also refuses to call 48 squares.

## Impact
Water hyacinth and giant salvinia form floating mats that block boats and harm water life; giant salvinia can double its coverage in a week (Texas Parks and Wildlife). Apple snails eat water plants and can carry rat lungworm. A volunteer team or field surveyor prints the plan, photographs what they find, and reports it: the TexasInvasives Report It! form for salvinia and apple snails, invasives@shsu.edu for water hyacinth, or AquaticInvasives@tpwd.texas.gov. No group has used it yet.

## Execution
Seven pages in plain HTML, CSS and JavaScript. No server or key, works offline. 39 tests cover the math, the data and the wording.

## Presentation
The first screen says what a bayou is, what to do first and how far to trust the result. A 2-minute tour walks the whole app.

## What it does
- **Survey Map.** 216 map squares (cells) of about 5 km over a hand-drawn bayou proxy. Each cell shows its recorded-presence likelihood, how much resamples disagree, and why it scores that way. On 48 squares the model is too unsure and makes no call (abstains).
- **Planner.** Drag the budget from 4 to 24 visits and the route redraws over cells with no records. Lock cells in or leave them out. At 12 visits the picks have a score total of 7.66 against 5.23 for random eligible cells, out of 81 eligible. It is a sum of model scores, not a count of expected finds.
- **Test results.** Which blocks were held out, the scores against two baselines, calibration, and a negative control.
- **How sure.** Play the 60 resamples and see the difference between recorded, unrecorded and abstained cells.
- **Field Plan.** A printable sheet with blank "visited" and "seen" boxes, plus CSV and JSON.

## How I built it
GBIF records (fetched 2026-12-22, location uncertainty above 10 km dropped) go into a presence/background logistic regression on distance to the bayou proxy, distance to downtown as an observer-effort proxy, and position. It is scored by spatial-block holdout in 3 folds against distance to water and historical record density. The app is plain HTML, CSS and JavaScript: seven pages, shared state, no server, no API key, works offline. 39 tests cover the math, the data and the wording.

## What the numbers say, including the bad ones
| | AUC on hidden blocks | Recorded cells in its top 12 |
|---|---|---|
| BayouBio model | **0.638** | **7** |
| Distance to water | 0.579 | 9 |
| Record density | 0.563 | 8 |

- The model wins on AUC and loses the top-12 test.
- I redrew the holdout blocks 29 ways. The model beat distance to water in 27 and record density in only 19, so the second win is not solid.
- Distance from downtown alone scores 0.604 on the quoted setup, and beats the model in 20 of the 29. Much of what the model learns is where people look.
- Chinese tallow is already recorded in 185 of 216 cells. There the model's AUC is 0.571 against 0.644 for density, so BayouBio makes no tallow plan.

## Challenges
The data only holds sightings. I could not treat an empty cell as a surveyed one, so every number is about where species get recorded. An unrecorded cell may simply be unsurveyed.

## What I learned
A ranking can score better on average and still be worse at the top of the list, and the top of the list is what a survey crew uses. So both scoreboards are on the same page at the same size.

## What is next
Visit the planned cells and record what is found, including nothing. Those would be the first real absences and the first test of whether the ranking finds anything. Then replace the hand-drawn bayou lines with real hydrography.

## Data and references
Occurrence data from GBIF, mostly iNaturalist, credited by dataset in `SOURCES.md`. Earlier work that ranks sites for these species (Byers et al. 2013; Roberts et al. 2024) and method references are on the app's Method page and in the README, including Guillera-Arroita et al. 2015, Roberts et al. 2017, Ploton et al. 2020 and Lobo et al. 2008.

## AI disclosure
I used AI tools heavily. Muse (Meta) researched the brief and wrote the first analysis code and draft. A GPT mock-up suggested the map with route pins. Claude (Anthropic) audited the analysis, added the robustness checks and built the app. The data is real GBIF data; nothing is synthetic. The bayou lines are a hand-drawn proxy, and presence-only limits apply to every result.

Harm and reporting sources: https://tpwd.texas.gov/landwater/water/aquatic-invasives/ , https://tpwd.texas.gov/huntwild/wild/species/exotic/index.phtml , https://texasinvasives.org/action/report.php , https://tsusinvasives.org/home/database/eichhornia-crassipes , https://tsusinvasives.org/home/database/salvinia-molesta , https://tsusinvasives.org/home/database/pomacea-maculata
