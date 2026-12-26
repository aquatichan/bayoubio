# Sources

## Occurrence data
GBIF occurrence search API, https://api.gbif.org/v1/occurrence/search, snapshot fetched 2026-12-25T18:33Z.
Query per species: `scientificName=<species>&decimalLatitude=29.5,30.1&decimalLongitude=-95.9,-95.0&hasCoordinate=true, paginated limit=300`.
Records keep their publishers' licences (CC0, CC BY or CC BY-NC; counts per species are in `data/results.json`).
712 of the 1100 aquatic records are CC BY-NC, so this is a non-commercial student project and the data must not be reused commercially.
The snapshot in `data/snapshot/` keeps each record's GBIF key and licence but not observer names. The observer and publisher of any record are at `https://www.gbif.org/occurrence/<key>`.
A GBIF derived-dataset DOI has not been registered.

| Aquatic records | Tallow records | Dataset | DOI |
|---:|---:|---|---|
| 794 | 2743 | [iNaturalist Research-grade Observations](https://www.gbif.org/dataset/50c9509d-22c7-4a22-a47d-8c48425ef4a7) | 10.15468/ab3s5x |
| 147 | 0 | [USGS Nonindigenous Aquatic Species database](https://www.gbif.org/dataset/d6cc311c-c5ab-4f23-9a20-10514f9eb9c4) | 10.15468/ijccz9 |
| 134 | 0 | [Native and non-native records of the invasive freshwater apple snail Pomacea maculata Perry, 1810](https://www.gbif.org/dataset/d94f4dcb-ef30-4dea-bace-eb32fbe41f04) | 10.15468/sgcyxg |
| 6 | 1 | [International Barcode of Life project (iBOL)](https://www.gbif.org/dataset/040c5662-da76-4782-a48e-cdea1892d14c) | 10.15468/inygc6 |
| 6 | 0 | [INSDC Sequences](https://www.gbif.org/dataset/d8cd16ba-bb74-4420-821e-083f2bac17c2) | 10.15468/sbmztx |
| 3 | 6 | [Botanical Research Institute of Texas, Philecology Herbarium](https://www.gbif.org/dataset/defb9a47-c1a7-4fb2-9a0b-2da7c5260cad) | 10.15468/7nd66f |
| 2 | 0 | [NMNH Extant Specimen Records (USNM, US)](https://www.gbif.org/dataset/821cc27a-e3bb-4bc5-ac34-89ada245069d) | 10.15468/hnhrg3 |
| 1 | 2 | [The New York Botanical Garden Herbarium (NY)](https://www.gbif.org/dataset/d415c253-4d61-4459-9d25-4015b9084fb0) | 10.15468/6e8nje |
| 1 | 2 | [Texas A&M University, S.M. Tracy Herbarium](https://www.gbif.org/dataset/df5456b6-e51d-4c6b-966a-24beac9f3348) | 10.15468/9uucfs |
| 1 | 2 | [University of Louisiana at Monroe Herbarium, R. Dale Thomas Collection](https://www.gbif.org/dataset/bb0366a9-2a7e-44f8-9c9a-e49c23dae2f8) | 10.15468/sgspw4 |
| 1 | 1 | [Plant Resources Center](https://www.gbif.org/dataset/cd096ec0-a8a0-4c65-92cc-48b00fb934ce) | 10.15468/g85t8z |
| 1 | 0 | [Field Museum of Natural History (Botany) Seed Plant Collection](https://www.gbif.org/dataset/90c853e6-56bd-480b-8e8f-6285c3f8d42b) | 10.15468/nxnqzf |
| 1 | 0 | [Albion R. Hodgdon Herbarium, University of New Hampshire](https://www.gbif.org/dataset/b42c906d-28ef-4456-8fd6-d13d34bd50a7) | 10.15468/5wne5z |
| 1 | 0 | [Illinois Natural History Survey - Mollusk Collection](https://www.gbif.org/dataset/763f9aee-060c-4d71-a538-16c383e53a4d) | 10.15468/cu4scd |
| 1 | 0 | [NCSM Mollusk Collection](https://www.gbif.org/dataset/51c49096-dc31-4077-b35c-4510a8ee1ee8) | 10.36102/dwc.7 |
| 0 | 103 | [Pl@ntNet automatically identified occurrences](https://www.gbif.org/dataset/14d5676a-2c54-4f94-9023-1e8dcd822aa0) | 10.15468/mma2ec |
| 0 | 3 | [NMNH Material Samples (USNM)](https://www.gbif.org/dataset/26098c25-8f7f-4c71-97ac-1d3db181c65e) | 10.15468/jb9tdf |
| 0 | 2 | [Pl@ntNet observations](https://www.gbif.org/dataset/7a3679ef-5582-4aaa-81f0-8c2545cafc81) | 10.15468/gtebaa |
| 0 | 1 | [H.A. Stephens Herbarium](https://www.gbif.org/dataset/5325ba61-44e7-4d92-ac11-868b3294b3bb) | 10.15468/k3m1qc |
| 0 | 1 | [Intermountain Herbarium (Vasc. & Algae)](https://www.gbif.org/dataset/7827f68d-c981-4023-bace-288a03434044) | 10.15468/t43wjj |
| 0 | 1 | [University of Vermont, Pringle Herbarium](https://www.gbif.org/dataset/e42c4be9-dc6d-466b-8df2-60ac8c47fadd) | 10.15468/zsgiog |
| 0 | 1 | [BioDiversity4All Research-Grade Observations](https://www.gbif.org/dataset/2bf7b2c0-34dc-4458-8ee4-4f99fac03b33) | 10.15468/njmmp7 |
| 0 | 1 | [Clemson University Herbarium](https://www.gbif.org/dataset/0fd9d08c-63c4-4b9a-8d0f-15a6202d88e2) | 10.15468/srjd22 |
| 0 | 1 | [Baylor University Herbarium](https://www.gbif.org/dataset/abba37fc-a9c3-4de2-bba2-7f929abc937d) | 10.15468/78jqq4 |
| 0 | 1 | [G. S. Torrey Herbarium at the University of Connecticut (CONN)](https://www.gbif.org/dataset/5288946d-5fcf-4b53-8fd3-74f4cc6b53fc) | 10.15468/w35jmd |
| 0 | 1 | [UTEP Plants (Arctos)](https://www.gbif.org/dataset/1a9d08bb-9e2c-4540-8f7f-3205846b6ddc) | 10.15468/yhb6ky |

## Map drawing
Bayou and river lines: USGS National Hydrography Dataset, flowline layer (public domain), https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/6 , simplified into `bayous.js`. They are drawn for orientation only; the model's distances use the hand-drawn lines in `src/lib.js`.

## Background reading
- Texas Parks and Wildlife, aquatic invasive plants: https://tpwd.texas.gov/landwater/water/aquatic-invasives/aquatic_invasive_plants.phtml

## Font
Bricolage Grotesque, SIL Open Font License 1.1 (`fonts/OFL.txt`).
