"""Check saved data, action predictions, paired starts and RCP playback against NPZs."""

import json
import struct
import sys
from pathlib import Path

import numpy as np

from policy import Policy


def verify(out):
    web = out / "web"
    names = json.loads((web / "scene.json").read_text())["names"]
    report = json.loads((web / "report.json").read_text())
    model = Policy.from_file(out / "policy.npz")
    train, val = map(set, (report["training"][k] for k in ("train", "validation")))
    seeds = {r["seed"] for r in report["evaluate"]}
    assert train.isdisjoint(val) and seeds.isdisjoint(train | val)
    assert len(seeds) * 2 == len(report["evaluate"])
    assert train | val == {r["seed"] for r in report["collect"] if r["success"]}
    for key in ("collect", "training", "evaluate"):
        assert report[key] == json.loads((out / f"{key}.json").read_text())
    for row in report["collect"] + report["evaluate"]:
        mode, seed = row["mode"], row["seed"]
        with np.load(out / mode / f"{seed}.npz") as d:
            rec = dict(d)
        assert rec["seed"] == seed
        assert rec["state"].shape == (180, 256) and rec["obs"].shape == (179, 5)
        assert rec["action"].shape == (179, 12)
        np.testing.assert_allclose(np.diff(rec["state"][:, 0]), 0.05, atol=1e-10)
        np.testing.assert_allclose(rec["obs"][:, 2:], rec["eef"][:-1])
        np.testing.assert_allclose(
            rec["obs"][:, :2], np.tile(rec["obj"][0, :2], (179, 1))
        )
        np.testing.assert_allclose(
            rec["distance"], np.linalg.norm(rec["eef"] - rec["obj"], axis=1)
        )
        np.testing.assert_array_equal(
            rec["success"], rec["inside"] & (rec["distance"] > 0.25)
        )
        assert rec["success"][-1] == row["success"]
        if mode == "teacher":
            continue
        if mode == "bc":
            with np.load(out / "fixed" / f"{seed}.npz") as baseline:
                np.testing.assert_allclose(
                    rec["state"][0], baseline["state"][0], rtol=0, atol=1e-12
                )
            actions = np.stack([model.act(t, x) for t, x in enumerate(rec["obs"])])
        else:
            actions = model.mean_action
        np.testing.assert_allclose(rec["action"], actions, atol=1e-10)
        buf = (web / f"{seed}.rcp").read_bytes()
        assert struct.unpack("<4sI", buf[:8]) == (b"RCP1", seed)
        frames = np.frombuffer(buf, dtype="<f4", offset=8).reshape(
            2, 180, len(names) * 7 + 7
        )[int(mode == "fixed")]
        j = names.index("obj_main") * 7
        np.testing.assert_allclose(frames[:, j : j + 3], rec["obj"], atol=2e-7)
        np.testing.assert_allclose(frames[:, -7:-4], rec["eef"], atol=2e-7)
        for i, k in enumerate(("contact", "inside", "far", "success")):
            np.testing.assert_array_equal(frames[:, i - 4], rec[k])
    print("OK:", len(report["collect"]), "teacher episodes and", len(seeds), "pairs")


if __name__ == "__main__":
    verify(Path(sys.argv[1]) if len(sys.argv) > 1 else Path("runs/cabinet"))
