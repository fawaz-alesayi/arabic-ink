# Where does the pen lift?

Try writing **نكتب**. Do you dot the ن as soon as you lift your pen, or wait until the word is finished? The final word can look the same either way. A font gives us that finished shape, not a recording of the hand.

Arabic Ink makes two separate choices: **how to travel through the letters** and **when to come back for the dots**. You can change either without changing the other.

[Try the controls](https://ink.accelerate.sa/#strokes) · [Choose compiler settings](api.md#make-the-files-from-the-command-line) · [Repeat the measurements](#reproduce-locally)

## Watch the pen in two words

### سلام: follow the join or lift?

Look at the tall ل in Amiri. In the [flowing version](https://ink.accelerate.sa/fonts?font=amiri&sample=lam#inspector), the pen goes up the stem from the preceding letter, comes back down and finishes the lower curve. In the [lifted version](https://ink.accelerate.sa/fonts?font=amiri&sample=lam-lifted#inspector), it leaves the paper at the fork and starts the ل from the top. Both versions draw the alif downward.

This matters even when the last frame looks perfect. In 0.2.1 the alif ran **up** from the crossing at (149, 90) to the tip at (92, 34) in Amiri at 160 pixels per em. Version 0.3 reversed that stroke without changing the finished outlines. [Watch the comparison](https://github.com/fawaz-alesayi/arabic-ink/releases/download/v0.3.0/arabic-ink-0.3.0.mp4).

The compiler looks for ل followed by ا, أ, إ, آ or ٱ, allowing marks in between. It checks that the upper ends belong to the pair and share connected ink. It follows the upper-left branch to a real junction and reserves that branch for the downstroke. Two tall tips alone aren't enough. For [لا on its own](https://ink.accelerate.sa/fonts?font=amiri&sample=lam-isolated#inspector), the pen starts at the right tip when this test succeeds.

Some fonts have no suitable fork. Both styles can then look alike. Changing the player won't change the paths in old files: recompile the phrase.

### نكتب: one joined word, several strokes

[Step through the word](https://ink.accelerate.sa/fonts?font=amiri&sample=joins#inspector). The first stroke continues from ن into the high arm of ك. The pen lifts, returns to the fork and continues through ت and ب. Amiri joins the two dots of ت in a single shape. IBM Plex Sans Arabic keeps them separate. [Compare three fonts](https://github.com/fawaz-alesayi/arabic-ink/releases/download/v0.2.1/arabic-ink-motion.mp4).

A **stroke** is one trip from touching the paper to lifting the pen. A **joined part** is a group of connected letters. A word can have several joined parts, and each part can take several strokes.

| `markTiming`     | When the pen comes back for a mark                                                                                     |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `part` (default) | After finishing the joined part.                                                                                       |
| `stroke`         | At the first lift after reaching the letter. If the compiler can't match it to a stroke, it waits until the part ends. |
| `word`           | After drawing the bodies of all letters in the word.                                                                   |

[Try earlier dots](https://ink.accelerate.sa/fonts?font=amiri&sample=joins-early#inspector). Watch the dot of ن before the pen returns to ك. The choice of `penStyle` also matters: a lift changes which opportunities the pen has to add dots.

## What the compiler decides

1. **Which letters could connect?** Arabic joining rules limit the search. For example, ر can join the preceding letter but doesn't pass the join on. Combining marks don't break the group. Missing or unknown base letters, punctuation, line breaks and the zero-width non-joiner do. Marks identified by the font's glyph definition table (GDEF) stay separate.
2. **Where is there ink?** The compiler lays out the letters together, then reduces each connected shape to thin paths. Tips and junctions divide the paths into segments. The pen has to cover the segments, even if it needs to revisit a junction. It never draws a bridge across a blank gap.
3. **Which way should the pen go?** Start on the first letter, close loops before leaving them and take rising arms before exiting to the left. Retrace short teeth. On a long branch, lift and return to the fork. Looking a few segments ahead helps avoid mistaking small serifs for arms. The length threshold of 0.38 em is a design choice, not a rule of Arabic handwriting.

Retracing takes time but doesn't add another coat of ink. A separate rendering of the original outlines determines the finished opacity. In the debug data, `glyph` and `cluster` identify the start of a stroke. `clusters` lists the groups of characters the pen probably touched, in order of first visit. Their positions refer to the original UTF-16 text. Overlaps and ligatures make these assignments approximate.

## What we learned from actual handwriting

We used sets 1–3 of [ADAB](https://doi.org/10.21227/wpf8-dk19) from [George Kour's research archive](https://github.com/kourgeorge/arabic-icr/tree/2989a6fc1c71baa53ca8b6cebb7ca6af06437272/Data). People wrote Tunisian place names. Pairing each recording with its label and removing duplicate paths left **15,057 recordings from 132 writer IDs**.

The collection doesn't contain نكتب. We examined 44 recordings containing نك and excluded those labels from the original benchmark. Only two writers were marked left-handed, too few to draw conclusions about handedness. The package includes no recordings, writer profiles, dataset fonts or trained models.

### Why offer both pen styles?

In 162 plotted recordings, we saw writers continue up the ل in جلال, تلابت and صلامبو and draw the alif separately. Some writers lifted before the ل in بلاريجيا. In لالة the pen sometimes continued through the crossing. Even in the same word, مثلين, writers varied when they added small marks.

We looked at six recordings each for 16 randomly chosen words and 11 words containing لا. The plots show where the pen touched and lifted, not labeled letter boundaries. They illustrate variation; they don't tell us how often everyone writes each way.

### Why is flowing the default?

The 0.3 comparison used **1,150 recordings**. We compared two errors:

- **Count:** how far off was the number of strokes?
- **Span:** how far off was the width of the widest stroke, as a share of the full word's width? We report this in percentage points (pp).

Each pair below reads **flowing → lifted**. Smaller errors are better. We measured at 160 pixels per em, averaged absolute errors for each writer, then gave each writer equal weight.

| Font                 | Random: count |  Random: span | With لا: count | With لا: span |
| -------------------- | ------------: | ------------: | -------------: | ------------: |
| Amiri                |   1.45 → 1.45 | 11.86 → 11.76 |    1.29 → 1.07 |  8.26 → 11.88 |
| IBM Plex Sans Arabic |   1.56 → 1.56 | 12.48 → 12.51 |    0.81 → 1.16 |   7.02 → 8.82 |
| Reem Kufi            |   2.53 → 2.53 | 12.50 → 12.39 |    1.53 → 2.08 | 10.17 → 11.06 |

For Amiri with لا, lifting improved the count but made the span less accurate. For the other two fonts, flowing was closer on both measures. Neither measure can detect a stroke drawn backward. That's why we also inspected paths and tested direction separately.

**Sample selection.** We stripped combining marks, sorted distinct labels and shuffled with seed 271828. We selected 64 Arabic words of 3–8 letters without لا (979 recordings, 113 writers) and separately checked all 11 single-word labels with لا (171 recordings, 76 writers). The groups can share writers. This was an exploratory comparison on familiar data.

## How long should a dot take?

The following measurements describe the original 0.2 work. They weren't rerun for 0.3.

ADAB records pen contacts, not what each contact drew. We treated a contact as small if the diagonal of its bounding box was less than 0.45 times the average letter width in that sample. A short stroke can pass this test without being a dot, and a long mark can fail it.

Of the samples with small contacts, 2.2% began with one, 71.8% ended with one and 81.5% had one before a later large stroke. Those groups overlap. The percentages give each writer equal weight. These observations support offering a choice of timing.

We estimated the time for a small mark at **about 5%** of the average time spent drawing a letter body. The compiler uses that proportion for compact marks embedded in a letter shape, with a minimum travel distance of two pixels. Separate GDEF marks keep their own timing.

**Calculation.** We normalized labels with NFKC, stripped combining marks and tatweel, and kept single Arabic words of at least three letters. In the sorted list of distinct eligible labels we reserved indices 0, 3, 6 and so on for evaluation. Sets 1–2 supplied the remaining calibration data: 1,897 recordings, 187 labels and 90 writers.

For each recording we divided the median small-contact duration by total larger-contact time per letter. We took the median within each writer, then the median across writers. We kept zero-duration taps, skipped undefined ratios and used the upper middle value for even counts. The result was 0.04946.

## Comparison with glyph-local planning

The older `glyph` mode plans each font shape separately. The `cursive` mode follows joins across shapes. **The biggest improvement was fewer breaks in the word.** The timing improvement was smaller.

These tables read **glyph → cursive**, with smaller errors again better. Both modes used the same font and shaping at 160 pixels per em. Count and span use the definitions above.

**Position** measures how far apart the two pens were horizontally, as a percentage of the sample width. We scaled each sample to its own bounds, divided pen-on-paper time into 64 equal intervals and compared positions at their midpoints. We used each stroke's duration and assumed constant travel speed along its path. This ignores vertical differences and time spent in the air.

### Final comparison

We fixed the planner before scoring 1,109 recordings of 212 previously unused phrases from 35 writers in set 3. None of these writers contributed to calibration, though some were in earlier exploratory checks. Individual words can recur across phrases. Labels with نك were excluded.

| Font                 |    Span (pp) |        Count | Position (pp) |
| -------------------- | -----------: | -----------: | ------------: |
| Amiri                | 15.35 → 7.06 |  6.50 → 1.80 |   7.66 → 7.43 |
| IBM Plex Sans Arabic | 16.29 → 6.93 |  8.99 → 2.20 |   7.76 → 7.39 |
| Reem Kufi            | 13.27 → 6.19 | 13.86 → 5.31 |   8.74 → 7.76 |

### Earlier comparisons

We also scored the final code on 497 single-word recordings (94 labels, 35 writers), including a subset with just one joined part (73 recordings, 14 labels, 27 writers). The exploratory phrase set had 273 recordings, 54 labels and 33 writers. For phrases written with unmarked Arabic letters and spaces, every fifth sorted label starting at index zero went to exploration; the rest went to the final comparison.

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

These numbers don't tell us which style readers prefer. A display face can still produce extra lifts, especially where ornaments touch another letter.

### Reproduce locally

Use a local ADAB v1 tar archive you're allowed to process. It should contain `set_N/upx` and `set_N/inkml` entries. With Bun 1.4+ and uv installed, run these commands from the repository root:

```sh
bun install --frozen-lockfile
mkdir -p .cache
uv run scripts/prepare-adab.py /path/to/adab.tar .cache/adab.json
bun scripts/audit-motion.ts .cache/adab.json
bun scripts/benchmark-adab.ts .cache/adab.json
bun scripts/benchmark-adab.ts .cache/adab.json --phrases
bun scripts/benchmark-adab.ts .cache/adab.json --confirm
```

The converter reads the archive without unpacking it. Keep the resulting JSON private. The pen-style audit uses labels, numeric writer IDs and ordered lists of x/y points for each stroke. The benchmark also uses set IDs and durations. It reports span and position as fractions; multiply by 100 to compare with the tables. For historical results, use the matching version of the planner. [Data attribution](../THIRD_PARTY_NOTICES.md#handwriting-data).
