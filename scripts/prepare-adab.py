# /// script
# requires-python = ">=3.10"
# dependencies = ["defusedxml==0.7.1"]
# ///
"""Convert a local ADAB v1 sets 1–3 tar to private benchmark input."""
import json
import sys
import tarfile
from pathlib import Path
from defusedxml import ElementTree

if len(sys.argv) != 3:
    raise SystemExit("Usage: uv run scripts/prepare-adab.py adab.tar .cache/adab.json")

pairs = {}
invalid = 0
with tarfile.open(sys.argv[1]) as archive:
    for entry in archive:
        path = Path(entry.name)
        if not entry.isfile() or path.suffix not in (".upx", ".inkml"):
            continue
        split = path.parts[-3]
        if split not in ("set_1", "set_2", "set_3"):
            continue
        if entry.size > 2_000_000:
            raise ValueError("Unexpectedly large sample")
        sample = pairs.setdefault((split, path.stem), {"split": split})
        try:
            doc = ElementTree.fromstring(archive.extractfile(entry).read())
            if path.suffix == ".upx":
                if doc.find(".//{*}traceView").get("traceRef") != path.stem + ".inkml":
                    continue
                sample["writer"] = doc.find(".//{*}writer").attrib["id"]
                sample["label"] = doc.find(".//{*}alternate").attrib["value"]
            else:
                traces = doc.findall(".//{*}trace[@type='penDown']")
                points = [
                    [list(map(int, point.split())) for point in stroke.text.split(",")]
                    for stroke in traces
                ]
                if not points or any(len(p) != 2 for s in points for p in s):
                    continue
                sample["dur"] = [int(t.attrib["duration"]) for t in traces]
                sample["points"] = points
        except (KeyError, AttributeError, ValueError, ElementTree.ParseError):
            invalid += 1

seen, writers, rows = set(), {}, []
for sample in pairs.values():
    if not all(sample.get(key) for key in ("writer", "label", "points")):
        continue
    key = json.dumps(sample["points"])
    if key in seen:
        continue
    seen.add(key)
    sample["writer"] = writers.setdefault(sample["writer"], len(writers))
    rows.append(sample)

print(len(rows), "unique recordings,", len(writers), "writers,", invalid, "parse failures")
with open(sys.argv[2], "x", encoding="utf-8") as out:
    json.dump(rows, out, ensure_ascii=False, separators=(",", ":"))
