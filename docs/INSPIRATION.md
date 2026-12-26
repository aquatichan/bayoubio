# Inspiration notes (written before the seven-page app, Dec 25)

Taken from web search summaries and two Awwwards case studies. The products were not used hands-on.
Mobbin search needs a paid plan, so no Mobbin patterns are claimed.

| Pattern | Seen in | How it becomes BayouBio |
|---|---|---|
| The caveat lives on the map, not in a footer page: records only, may not reflect the real distribution, counts do not mean abundance. | [USGS Nonindigenous Aquatic Species](https://nas.er.usgs.gov/disclaimer.aspx) map pages | One presence-only line that stays in the top bar on all seven pages, and travels into the export. |
| The map is a thing you take data away from. | [EDDMapS](https://www.eddmaps.org/about/) distribution maps and downloads | A printable field plan with blank "visited" and "seen" boxes, plus CSV and JSON. |
| Effort is mapped separately from results. | [eBird atlas effort maps](https://ebird.org/atlasny/explore) | An observer-effort view on the Uncertainty page: share of cells with records by distance from downtown. |
| Flat, high contrast, and the picture changes with state. No blue tech gradients. | [Inversa case study](https://www.awwwards.com/inversa-case-study.html) | Flat stepped likelihood bands. Route, hatching and held-out blocks redraw as controls change. |
| Restrained interaction: controls rearrange the one main object instead of opening a maze of panels. | [100 Lost Species case study](https://www.awwwards.com/100-lost-species.html) | The same 216-cell map on five pages, doing a different job on each. |

## Direction
- One palette: deep bayou water, egret cream, route pink, proxy-bayou blue, and a five-step green-to-gold ramp that means recorded-presence likelihood and nothing else.
- Type: Bricolage Grotesque for words, IBM Plex Mono for numbers. Both SIL OFL, stored in `fonts/`.
- Symbol: one grid cell, a bayou bend through it, one pin.
- Motion only when state changes: the route draws in, held-out blocks light up, bootstrap replicates step.
