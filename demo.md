# BayouBio demo, 2 minutes

Before recording: open `index.html`, press **Reset**, set the window to 1440 by 900. **2-minute tour** walks the same path by itself with captions; record it, or click through by hand.

| Time | Do | Say |
|---|---|---|
| 0:00 | Start page | "Houston is laced with bayous, and invasive water plants and snails are in them. A volunteer team can only check so many places. BayouBio picks 12, from 1,100 public sightings. Treat it as a lead: on one hidden test its AUC was 0.638, where a coin flip is 0.5, against 0.579 and 0.563 for two simple rules. A sighting record is not proof of where a species lives." |
| 0:25 | Press 2. Click pin 6, the top-ranked cell | "This cell has no record, but the model ranks it first. The bars show why, from the model's own weights: distance to the bayou proxy pushes it up most." |
| 0:40 | Click "No call" under Highlight a recommendation, then a grey cell | "48 cells we refuse to rank." |
| 0:55 | Press 3. Drag the budget 12, then 6, then 18, then back to 12 | "The route and the curve move together. At 12 visits the picks' scores add up to 7.66 against 5.23 for random cells. That is the model grading itself, not a count of finds." |
| 1:10 | Still on the Planner, point at the blue outlines | "A simple rule, go nearest a bayou, picks 6 of the same 12. That agreement did not test any better, so treat both lists as leads." |
| 1:20 | Press 4. Click Group 1, 2, 3 | "Each block group is hidden and scored blind." |
| 1:35 | Scroll to the two scoreboards | "It wins on AUC. In the top 12 it finds 7 recorded cells and the simple baselines find 9 and 8. AUC wins, top-k loses, we show both. Over 29 block layouts, distance from downtown alone averaged 0.634 to our 0.616. It beat record density in 19 and distance to water in 27." |
| 1:45 | Press 5. Click "No sightings, ranked", then "Play the reshuffles" | "Unrecorded may mean unsurveyed, not clean. Distance from downtown alone scores 0.604." |
| 1:55 | Press 7 | "The plan a surveyor carries, with its caveats. Chinese tallow, already in 185 of 216 cells, gets no plan at all." |

On screen at the end or in the description: AI tools were used (Muse, a GPT mock-up, Claude).
