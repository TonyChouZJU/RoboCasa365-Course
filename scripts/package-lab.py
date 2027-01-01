"""Build the practice downloads from a verified run. Requires NumPy."""

import io
import json
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import numpy as np

root = Path(__file__).resolve().parents[1]
source = root / "practical"
target = root / "public/cabinet"
run = Path(sys.argv[1]) if len(sys.argv) > 1 else source / "runs/cabinet"


def add(z, name, data):
    z.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)


with ZipFile(target / "cabinet-lab.zip", "w") as z:
    for ext in ("*.py", "*.txt", "*.md"):
        for file in sorted(source.glob(ext)):
            add(z, "cabinet-lab/" + file.name, file.read_bytes())
with ZipFile(target / "samples.zip", "w") as z:
    summary = (run / "collect.json").read_bytes()
    add(z, "samples/collect.json", summary)
    for row in json.loads(summary):
        name = f"teacher/{row['seed']}.npz"
        data = io.BytesIO()
        with np.load(run / name) as f:
            np.savez(data, **{k: f[k] for k in ("obs", "action", "seed", "success")})
        add(z, "samples/" + name, data.getvalue())
with ZipFile(target / "traces-1001.zip", "w") as z:
    for mode in ("fixed", "bc"):
        add(z, mode + "-1001.npz", (run / mode / "1001.npz").read_bytes())
