(function () {
'use strict';
const BB = window.BB;
const { h, f3, n, table } = BB.dom;

// Bibliographic details checked against Crossref on 2026-12-25.
const CITATIONS = [
  { authors: 'Guillera-Arroita, G., Lahoz-Monfort, J. J., Elith, J., Gordon, A., Kujala, H., Lentini, P. E., McCarthy, M. A., Tingley, R., & Wintle, B. A.', year: 2015,
    title: 'Is my species distribution model fit for purpose? Matching data and models to applications', where: 'Global Ecology and Biogeography, 24(3), 276–292', doi: '10.1111/geb.12268',
    took: 'What presence records can tell depends on who looked where. They cannot say how likely an invader is to be there. Hence recorded-presence likelihood, abstention and the unrecorded-cell pool.' },
  { authors: 'Yackulic, C. B., Chandler, R., Zipkin, E. F., Royle, J. A., Nichols, J. D., Campbell Grant, E. H., & Veran, S.', year: 2013,
    title: 'Presence-only modelling using MAXENT: When can we trust the inferences?', where: 'Methods in Ecology and Evolution, 4(3), 236–243', doi: '10.1111/2041-210x.12004',
    took: 'A warning, not our algorithm: presence-only output is easy to misread when sampling bias and detection are ignored. Hence the standing label and the effort feature.' },
  { authors: 'Phillips, S. J., Dudík, M., Elith, J., Graham, C. H., Lehmann, A., Leathwick, J., & Ferrier, S.', year: 2009,
    title: 'Sample selection bias and presence-only distribution models: Implications for background and pseudo-absence data', where: 'Ecological Applications, 19(1), 181–197', doi: '10.1890/07-2153.1',
    took: 'What counts as background is a modelling decision. The paper corrects bias with a background drawn from related sightings; we did not do that.' },
  { authors: 'Warton, D. I., & Shepherd, L. C.', year: 2010,
    title: 'Poisson point process models solve the “pseudo-absence problem” for presence-only data in ecology', where: 'The Annals of Applied Statistics, 4(3), 1383–1402', doi: '10.1214/10-AOAS331',
    took: 'An interpretive frame: presence-only data describe where records happen, and background cells are not surveyed-empty. We do not fit a point process.' },
  { authors: 'Elith, J., Phillips, S. J., Hastie, T., Dudík, M., Chee, Y. E., & Yates, C. J.', year: 2011,
    title: 'A statistical explanation of MaxEnt for ecologists', where: 'Diversity and Distributions, 17(1), 43–57', doi: '10.1111/j.1472-4642.2010.00725.x',
    took: 'Presence is contrasted with background, so the background extent is disclosed. We fit a logistic regression.' },
  { authors: 'Beck, J., Böller, M., Erhardt, A., & Schwanghart, W.', year: 2014,
    title: 'Spatial bias in the GBIF database and its effect on modeling species’ geographic distributions', where: 'Ecological Informatics, 19, 10–15', doi: '10.1016/j.ecoinf.2013.11.002',
    took: 'GBIF clusters where observers are. Hence the effort proxy and the observer-effort view.' },
  { authors: 'Roberts, D. R., Bahn, V., Ciuti, S., Boyce, M. S., Elith, J., Guillera-Arroita, G., Hauenstein, S., Lahoz-Monfort, J. J., Schröder, B., Thuiller, W., Warton, D. I., Wintle, B. A., Hartig, F., & Dormann, C. F.', year: 2017,
    title: 'Cross-validation strategies for data with temporal, spatial, hierarchical, or phylogenetic structure', where: 'Ecography, 40(8), 913–929', doi: '10.1111/ecog.02881',
    took: 'Block cross-validation when predicting to new places, with their warning that blocking can force extrapolation.' },
  { authors: 'Valavi, R., Elith, J., Lahoz-Monfort, J. J., & Guillera-Arroita, G.', year: 2019,
    title: 'blockCV: An R package for generating spatially or environmentally separated folds for k-fold cross-validation of species distribution models', where: 'Methods in Ecology and Evolution, 10(2), 225–232', doi: '10.1111/2041-210X.13107',
    took: 'Separated folds are standard practice. Our blocks are our own few lines of code, not this package.' },
  { authors: 'Ploton, P., Mortier, F., Réjou-Méchain, M., Barbier, N., Picard, N., Rossi, V., Dormann, C., Cornu, G., Viennois, G., Bayol, N., Lyapustin, A., Gourlet-Fleury, S., & Pélissier, R.', year: 2020,
    title: 'Spatial validation reveals poor predictive performance of large-scale ecological mapping models', where: 'Nature Communications, 11, 4540', doi: '10.1038/s41467-020-18321-y',
    took: 'Non-spatial validation can make a map look skilful when it is not. So no random-split score is reported.' },
  { authors: 'Lobo, J. M., Jiménez-Valverde, A., & Real, R.', year: 2008,
    title: 'AUC: A misleading measure of the performance of predictive distribution models', where: 'Global Ecology and Biogeography, 17(2), 145–151', doi: '10.1111/j.1466-8238.2007.00358.x',
    took: 'AUC hides where errors are and depends on the background. So it sits beside calibration, the top-12 result and the held-out disagreement map.' },
];
BB.citations = CITATIONS;
const SPECIES_FACTS = [
  ['Water hyacinth', 'Its floating mats cut light and oxygen under the surface, block boats and clog canals and intakes.', 'https://tsusinvasives.org/home/database/eichhornia-crassipes'],
  ['Giant salvinia', 'Its mats shade out underwater plants and can cause fish kills.', 'https://tsusinvasives.org/home/database/salvinia-molesta'],
  ['Giant salvinia, speed', 'An infestation can double its size in one week, so a small patch found early is far easier to deal with.', 'https://tpwd.texas.gov/huntwild/wild/species/exotic/index.phtml'],
  ['Apple snail', 'A heavy plant eater that threatens rice and native vegetation, and can carry rat lungworm, a parasite that can infect people. Bright pink egg masses are often the first sign.', 'https://tsusinvasives.org/home/database/pomacea-maculata'],
];
const TESTS = 39;

(BB.pages = BB.pages || {}).method = {
  title: 'Method',
  render(root) {
    const M = BB.model, A = M.A, R = M.R, P = R.provenance, X = M.X;
    const species = Object.values(R.species);
    const steps = [
      ['Fetch', 'GBIF occurrence search for five species in a box around Houston and Harris County.'],
      ['Filter', 'Drop records with location uncertainty above 10 km. Drop repeated record keys.'],
      ['Grid', '216 cells of 0.05 degrees, about 5 km. Response is 1 if a cell has any record, otherwise 0.'],
      ['Fit', 'Presence/background logistic regression. Every cell without a record is background: not a surveyed absence.'],
      ['Test', 'Spatial-block holdout, 3 block groups of 3 by 3 cells, against two baselines.'],
      ['Doubt', '60 bootstrap refits (seed 42) give each cell a spread. Hand-set rules abstain.'],
      ['Plan', 'Rank unrecorded, non-abstain cells by likelihood times (1 minus spread).'],
    ];
    root.append(h('article', { class: 'prose method' },
      h('h1', { tabindex: -1 }, 'Method'),
      h('p', { class: 'lede' }, 'What the tool cannot tell you comes first. The rest opens on click.'),
      h('h2', null, 'Limits'),
      h('ul', null, [
        'Presence-only: no record may mean unsurveyed, inaccessible or not there.',
        'The score uses rough hand-drawn bayou lines, not the mapped waterways you see.',
        `Records follow people. Distance from downtown alone scores ${f3(X.distanceFromDowntownOnly)}. Without that feature the model scores ${f3(X.withoutDowntown)}.`,
        `Over ${X.blockings.length} block layouts, distance from downtown alone averages ${f3(X.downtownAllLayouts)} against the model’s ${f3(X.modelAllLayouts)}. The model is ahead in only ${X.beatsDowntown}.`,
        'The test scores all 216 squares, but the plan picks only squares with no sighting, so the plan itself is untested.',
        `The model wins AUC and loses the top-12 test (${A.ranking.oofCaptureModel} vs ${A.ranking.oofCaptureWater} and ${A.ranking.oofCaptureDensity}).`,
        `Over ${X.blockings.length} block layouts it beats record density in only ${X.beatsDensity}.`,
        `The density baseline is handicapped: ${X.densityZeroCells} block-centre cells see no neighbouring records.`,
        'The spread treats cells as independent, so it is probably too narrow.',
        'Abstain thresholds were chosen by hand.',
        'The grid is a rectangle, not the county line. Access to cell centres was not checked.',
        'No visit has been made. 7.66 is a sum of model scores, not a count of expected finds.',
      ].map(t => h('li', null, t))),
      BB.dom.more('How it works, step by step',
      h('ol', { class: 'pipeline' }, steps.map(([name, text]) => h('li', null, h('b', null, name), h('span', null, text))))),
      BB.dom.more('Why these species, and why early',
      h('ul', null, SPECIES_FACTS.map(([name, text, url]) => h('li', null, h('b', null, `${name}. `), `${text} `, h('a', { href: url }, 'Source')))),
      h('p', null, 'The sources describe salvinia and apple snails in still or slow water and water hyacinth in many kinds of water, so distance to a bayou is a rough input: it says nothing about current, nutrients or ponds. Distance from downtown and map position are not biology. They mostly capture where people look. One model covers all three.'),
      h('p', null, 'Presence-only GBIF records — recorded-presence likelihood, not occupancy.')),
      BB.dom.more('Data',
      h('p', null, `${n(A.recordsUsed)} usable aquatic records, pooled. First fetched ${P.firstFetch}. The stored snapshot was fetched again on ${P.snapshotFetch} and gave the same count in every cell.`),
      h('p', { class: 'num query' }, R.query),
      table(['Species', 'On GBIF', 'Used', 'Dropped', 'Years'],
        species.map(s => [s.label, n(s.gbifCount), n(s.usable), n(s.droppedUncertaintyGt10km), `${s.yearMin} to ${s.yearMax}`]), 'num-table'),
      h('p', null, 'Chinese tallow is the negative control and is not in the aquatic pool. Records keep their publishers’ licences. All datasets are credited in ', h('a', { href: 'SOURCES.md' }, 'SOURCES.md'), '.')),
      BB.dom.more('Model',
      h('p', null, 'Features: distance to a hand-digitized bayou proxy and a proximity transform of it; distance to downtown as an observer-effort proxy and its transform; latitude; longitude. Features are standardised, with L2 penalty 1.0.'),
      h('p', null, 'The model measures distance to ten straight segments drawn by eye. The map shows mapped waterways from the USGS National Hydrography Dataset for orientation only, so a square can look nearer to or farther from water than the model thinks. No water-quality data is joined.'),
      h('p', null, 'Pooling assumes the aquatic species share habitat signal. That is reasonable for “survey for aquatic invasives” and wrong for managing one species. Giant salvinia has only 41 records, too few to model alone.')),
      BB.dom.more('Earlier work',
      h('p', null, 'Ranking places to look for these invaders is not new. Byers et al. mapped where the island apple snail could live across the southeastern USA from climate and pH. Roberts et al. ranked Arkansas waterbodies for giant salvinia early detection from a species distribution model and how hard removal would be. BayouBio is a much smaller visit planner for Houston that shows its own failed tests.'),
      h('ul', null, [
        ['Byers, J. E., McDowell, W. G., Dodd, S. R., Haynie, R. S., Pintor, L. M., & Wilde, S. B. (2013). Climate and pH predict the potential range of the invasive apple snail (Pomacea insularum) in the southeastern United States. PLOS ONE, 8(2), e56812.', '10.1371/journal.pone.0056812'],
        ['Roberts, C. P., Grant, W. E., Horton, M. L., LaBrie, L. A. P., Peterson, M. R., Rogosch, J. S., & Wang, H.-H. (2024). Balancing ecology and practicality to rank waterbodies for preventative invasive species management. Ecological Solutions and Evidence, 5(3), e12362.', '10.1002/2688-8319.12362'],
      ].map(([text, doi]) => h('li', null, `${text} `, h('a', { href: `https://doi.org/${doi}` }, `https://doi.org/${doi}`))))),
      BB.dom.more('References',
      h('ol', { class: 'refs' }, CITATIONS.map(c => h('li', null,
        h('p', null, `${c.authors} (${c.year}). ${c.title}. ${c.where}. `, h('a', { href: `https://doi.org/${c.doi}` }, `https://doi.org/${c.doi}`)),
        h('p', { class: 'took' }, c.took))))),
      h('h2', null, 'AI use'),
      h('p', null, 'AI tools did much of the work under Aaron Qin’s direction. Muse (Meta) researched the brief and wrote the first analysis code and draft. A GPT mock-up suggested the map with route pins. Claude (Anthropic) audited the analysis, added the robustness checks and built this app.'),
      BB.dom.more('Check it yourself',
      h('p', null, h('code', null, 'node src/build.mjs'), ' rebuilds every number from the stored records. ', h('code', null, 'node --test'), ` runs ${TESTS} tests over the math, the data and this wording.`))));
    return { update() {} };
  },
};
})();
