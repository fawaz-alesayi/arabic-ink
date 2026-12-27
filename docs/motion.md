# Arabic handwriting motion

## 0.3: How should the pen enter لا?

[Watch the before-and-after comparison](https://github.com/fawaz-alesayi/arabic-ink/releases/download/v0.3.0/arabic-ink-0.3.0.mp4). In Amiri at 160 px/em, 0.2.1 traced the second upright in سلام **upward**, from the crossing at (149, 90) to the tip at (92, 34). The new planner draws this edge in the other direction. The final outlines are identical.

The compiler looks for a lām followed by an alif (including أ إ آ ٱ, allowing intervening marks). In the same connected component, look for two high endpoints belonging to that pair. Follow the upper-left branch to the first real junction and reserve it for a separate downstroke. Don't cut through the crossing, join disconnected ink, or assume that two endpoints alone prove there's a fork. [Standalone لا](https://ink.accelerate.sa/?font=amiri&sample=lam-isolated#inspector) starts at the right tip when this test succeeds.

- [Flowing](https://ink.accelerate.sa/?font=amiri&sample=lam#inspector) carries the preceding stroke up the lām, retraces that stem and completes the lower part before returning for the alif.
- [Lifted](https://ink.accelerate.sa/?font=amiri&sample=lam-lifted#inspector) stops at the junction and restarts at the top of the lām. It can also reverse entry to long, simple terminal branches such as the kāf arm in نكتب.

These choices affect **path planning**, so they belong in the compiler. No extra geometry or random selection is needed during playback. They are independent of the three mark schedules below. They are not handwriting recognition, and a font with different topology may give the same result for both. Older assets keep their original motion until recompiled.

### Checking variation in ADAB

For a visual check we plotted stroke boundaries and starting points in 162 recordings: six examples each for 16 randomly selected words and 11 single-word labels containing لا. In جلال, تلابت and صلامبو we saw writers continue up the lām, with a separate downstroke for the alif. In بلاريجيا some lifted before starting the lām. In لالة the crossing could also be continuous. The timing of small detached strokes varied even within a word such as مثلين. These are observations, not labeled letter boundaries or estimates of how often each style occurs. The presets don't cover every variant.

We also measured both plans against 1,150 recordings from the same ADAB snapshot described below. Using the paired, deduplicated records, strip combining marks, sort unique labels and shuffle with seed 271828. Take 64 Arabic words of 3–8 letters without لا (979 recordings, 113 writers), then separately check all 11 single-word labels containing لا (171 recordings, 76 writers). These groups can share writers. This is an **exploratory check**, not a new held-out evaluation.

Mean absolute errors at 160 px/em, averaged within each writer and then across writers. Count is the number of pen-downs; span is the widest pen-down's share of total horizontal extent, in percentage points. Lower is closer. Each cell shows **flowing → lifted**.

| Font                 | Random: count |  Random: span | With لا: count | With لا: span |
| -------------------- | ------------: | ------------: | -------------: | ------------: |
| Amiri                |   1.45 → 1.45 | 11.86 → 11.76 |    1.29 → 1.07 |  8.26 → 11.88 |
| IBM Plex Sans Arabic |   1.56 → 1.56 | 12.48 → 12.51 |    0.81 → 1.16 |   7.02 → 8.82 |
| Reem Kufi            |   2.53 → 2.53 | 12.50 → 12.39 |    1.53 → 2.08 | 10.17 → 11.06 |

For Amiri with لا, lifting brought the stroke count closer but worsened span. Flowing was closer on both measures for the other two fonts. **Neither measure detects reversing a stroke.** We checked direction separately with the plotted traces and regression tests. Neither proxy proves a word looks natural, or tells us how an individual writer would write it. We kept flowing as the default.

To repeat the aggregate check from a source checkout, run `bun scripts/audit-motion.ts /path/to/paired.json`. Supply a JSON array of records with a string `label`, numeric `writer` ID and `points` (an array of pen-downs, each an ordered array of [x, y] pairs). The script prints span as a fraction; multiply by 100 for the table. No ADAB traces are distributed.

## 0.2 baseline: joining and mark timing

The following describes the original planner and its historical calibration and evaluation, not a rerun with 0.3.

[Step through نكتب](https://ink.accelerate.sa/?font=amiri&sample=joins#inspector) or [watch three fonts side by side](https://github.com/fawaz-alesayi/arabic-ink/releases/download/v0.2.1/arabic-ink-motion.mp4). In Amiri, the first pen-down draws ن into the high arm of ك. The second starts back at the fork and continues through ت and ب. The remaining strokes add the dots. The font joins the two dots of ت into one shape. IBM Plex Sans Arabic separates them.

## What the compiler decides

A **joined part** bounds the search. It need not be a single stroke. There are three different questions:

1. Which letters could share ink? Use logical UTF-16 clusters, common Arabic joining classes and explicit breaks. A ر can receive a join but doesn't pass it on. Combining marks don't break a run. Unknown bases, missing letters, ZWNJ, punctuation and line breaks are conservative barriers. Keep separate GDEF marks out of the body mask.
2. Which paths actually exist? Rasterize the positioned outlines of the part together, then thin each connected component. Pixels in different components never share a pen-down. Endpoints and junctions become vertices; skeleton chains become edges. The job is to cover edges, not visit each vertex exactly once. A single Euler trail isn't always possible, and minimizing lifts alone can give implausible travel.
3. Where should the pen lift? Prefer an entry on the initial letter, including a loop junction if there's no free tip. Close loops before leaving them. On a right-to-left run, take rising terminal arms before the exit to the left. Retrace a short tooth along the same pixels. For a long arm, lift and resume at the saved junction. A bounded lookahead sees past small serifs. The 0.38 em cutoff and other geometry thresholds are heuristics, not measured Arabic handwriting laws. Returning over ink takes time without painting it twice.

The final alpha still comes from a separate raster of the shaped SVG. The ordered paths affect only reveal times. Debug `clusters` list estimated glyph-cluster ownership in first-visit order, not Unicode letters decoded from a ligature. The old `glyph` and `cluster` fields identify the start. Ownership is approximate where outlines overlap.

`markTiming: "part"` (default) releases detached marks at the end of a joined part. `"stroke"` releases them after the first body stroke visiting their cluster, or at part end if no match is found. `"word"` waits for word bodies. These are deterministic styles, not writer identities. They do not insert an arbitrary lift inside an otherwise continuous stroke. A dot drawn before any body ink, or a writer who leaves the whole kāf arm for later, need not match any preset.

## What ADAB contributes

We used only [ADAB](https://doi.org/10.21227/wpf8-dk19), sets 1–3 from the [older research archive](https://github.com/kourgeorge/arabic-icr/tree/2989a6fc1c71baa53ca8b6cebb7ca6af06437272/Data). This snapshot contains 15,057 unique trajectories from 132 writer IDs after pairing metadata and removing duplicate XY sequences. Prompts are Tunisian place names. There is no exact نكتب. We inspected 44 related recordings containing نك and excluded such labels from the benchmark. Only two writer IDs in the full snapshot were labeled left-handed. We make no handedness-specific inference.

For calibration, normalize labels with NFKC, drop combining marks and tatweel, keep single Arabic words of at least three letters, sort distinct normalized labels and reserve indices 0, 3, 6, … for evaluation. Use the remaining labels in sets 1–2: **1,897 samples, 187 labels, 90 writers**.

A compact contact is a pen-down whose bounding-box diagonal is less than 0.45 times the sample's average horizontal width per letter. This proxy includes some short non-dots and misses some long marks. Among samples with compact contacts, 2.2% began with one, 71.8% ended with one and 81.5% had one before a later large stroke (writer-balanced; categories overlap). This supports allowing both delayed and intermediate marks, not a universal dot order.

For each sample compare median compact-contact duration to total noncompact pen-down time divided by letter count. Take the median within writer and then across writers (upper middle for even counts), retaining zero-duration taps and omitting undefined ratios. Result: **0.04946**. The compiler gives a compact embedded mark about 5% of average body travel time per represented cluster within its part, subject to a two-pixel minimum. Separate GDEF marks keep their own path timing. No traces, fonts from the dataset, writer profiles or models are shipped.

## Comparison with glyph-local planning

Both modes use the same shaping and font at 160 px/em. For each recording we measure absolute error, then average within writer and across writers equally. Lower is better:

- **Span**: widest individual pen-down's horizontal extent / overall horizontal extent, in percentage points.
- **Count**: number of pen-downs, in strokes.
- **Position**: mean horizontal distance in percentage points of sample width, after normalizing each sample to its own bounds. Sample at the midpoints of 64 equal pen-down-time bins, using each stroke's duration and constant arc speed within it. Excludes flight time and vertical error. This measures some ordering and pacing, not exact correspondence.

Each cell shows **glyph → cursive**. The final confirmation split was scored after the planner was fixed: **1,109 recordings, 212 previously unused multiword labels, 35 set-3 writers**. These writers are disjoint from calibration, not from exploratory evaluation. Words within a phrase may recur. No labels with نك were included.

| Font                 |    Span (pp) |        Count | Position (pp) |
| -------------------- | -----------: | -----------: | ------------: |
| Amiri                | 15.35 → 7.06 |  6.50 → 1.80 |   7.66 → 7.43 |
| IBM Plex Sans Arabic | 16.29 → 6.93 |  8.99 → 2.20 |   7.76 → 7.39 |
| Reem Kufi            | 13.27 → 6.19 | 13.86 → 5.31 |   8.74 → 7.76 |

Earlier development comparisons (final code, same metrics) used other set-3 labels. Single words: 497 recordings, 94 labels, 35 writers. The single-part subset: 73 recordings, 14 labels, 27 writers. Exploratory phrases: 273 recordings, 54 labels, 33 writers. Phrase labels use unmarked Arabic letters and spaces; every fifth sorted label starting at zero went to exploration, the rest to confirmation.

| Sample              | Font      |     Span (pp) |        Count | Position (pp) |
| ------------------- | --------- | ------------: | -----------: | ------------: |
| Single words        | Amiri     | 26.25 → 11.31 |  3.60 → 1.23 | 11.06 → 10.47 |
| Single words        | IBM Plex  | 29.44 → 11.10 |  5.45 → 1.56 | 10.91 → 10.11 |
| Single words        | Reem Kufi | 25.02 → 10.52 |  7.71 → 3.00 | 13.23 → 11.36 |
| Single part         | Amiri     | 55.34 → 15.36 |  5.43 → 1.45 | 10.91 → 10.71 |
| Single part         | IBM Plex  | 59.68 → 14.09 |  6.97 → 1.36 | 10.72 → 10.08 |
| Single part         | Reem Kufi | 54.69 → 11.85 |  8.56 → 2.21 | 12.52 → 12.03 |
| Exploratory phrases | Amiri     |  17.10 → 8.49 |  6.15 → 1.78 |   7.28 → 6.93 |
| Exploratory phrases | IBM Plex  |  17.71 → 8.16 |  8.54 → 2.11 |   7.32 → 7.03 |
| Exploratory phrases | Reem Kufi |  14.75 → 6.94 | 12.75 → 4.71 |   8.48 → 7.54 |

The clearest gains are fewer artificial breaks and more realistic spans. The timing gains are considerably smaller. None of these scores establishes a unique correct stroke order, aesthetic preference, or performance on every font. Display faces can still produce extra strokes and ornate or touching contours can mislead the graph.

### Reproduce locally

Use a permitted local ADAB v1 tar with set_N/upx and set_N/inkml entries. The converter reads members without extracting them. It writes private intermediate data, not a release asset. From a source checkout with dependencies installed:

```sh
mkdir -p .cache
uv run scripts/prepare-adab.py /path/to/adab.tar .cache/adab.json
bun scripts/benchmark-adab.ts .cache/adab.json
bun scripts/benchmark-adab.ts .cache/adab.json --phrases
bun scripts/benchmark-adab.ts .cache/adab.json --confirm
```

The script prints fractions for span and position; multiply by 100 for the tables. Acquisition terms depend on your source. See the [attribution](../THIRD_PARTY_NOTICES.md).
