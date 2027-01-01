"""CLI for the RoboCasa365 counter-to-cabinet practical."""

import argparse
import json
import os
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")

from policy import Policy, train


def dump(path, obj):
    path.write_text(json.dumps(obj, indent=2, allow_nan=False) + "\n", encoding="utf-8")


def worker(args):
    cfg, stage, tasks = args
    from sim import Experiment

    experiment = Experiment(cfg.data, teacher=stage == "collect")
    try:
        model = (
            Policy.from_file(cfg.out / "policy.npz") if stage == "evaluate" else None
        )
        results = []
        for mode, seed in tasks:
            row = experiment.run(mode, seed, cfg.out, model)
            print(row, flush=True)
            results.append(row)
        return results
    finally:
        experiment.close()


def simulate(cfg, stage):
    if stage == "collect":
        tasks = [("teacher", seed) for seed in range(100, 100 + cfg.samples)]
    else:
        tasks = [
            (mode, seed)
            for seed in range(1000, 1000 + cfg.trials)
            for mode in ["bc", "fixed"]
        ]
    jobs = min(cfg.jobs, len(tasks))
    params = [(cfg, stage, tasks[i::jobs]) for i in range(jobs)]
    if jobs == 1:
        rows = worker(params[0])
    else:
        with ProcessPoolExecutor(jobs) as pool:
            rows = [r for batch in pool.map(worker, params) for r in batch]
    rows.sort(key=lambda row: (row["seed"], row["mode"]))
    dump(cfg.out / (stage + ".json"), rows)
    for mode in sorted({k for k, _ in tasks}):
        sub = [row for row in rows if row["mode"] == mode]
        print(f"{mode}: {sum(r['success'] for r in sub)}/{len(sub)}")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "stage", choices=["check", "collect", "train", "evaluate", "export", "all"]
    )
    p.add_argument("--data", type=Path, default=Path("workspace/lerobot"))
    p.add_argument("--out", type=Path, default=Path("runs/cabinet"))
    p.add_argument(
        "--samples",
        type=int,
        default=24,
        help="attempted teacher episodes, seeds from 100",
    )
    p.add_argument("--trials", type=int, default=50, help="paired test seeds from 1000")
    p.add_argument(
        "--jobs", type=int, default=1, help="independent simulator processes"
    )
    args = p.parse_args()
    if not (1 <= args.jobs and 1 <= args.trials and 6 <= args.samples <= 900):
        p.error("jobs/trials must be positive, samples must be between 6 and 900")
    args.out.mkdir(parents=True, exist_ok=True)
    if args.stage == "check":
        from sim import Experiment, mujoco

        e = Experiment(args.data, teacher=True)
        print(
            type(e.env).__name__,
            "MuJoCo",
            mujoco.__version__,
            "action",
            e.demo.shape,
            "state",
            e.initial.shape,
            "initial success",
            e.env._check_success(),
        )
        e.close()
    if args.stage in ("collect", "all"):
        simulate(args, "collect")
    if args.stage in ("train", "all"):
        report = train(args.out)
        dump(args.out / "training.json", report)
        print(report)
    if args.stage in ("evaluate", "all"):
        simulate(args, "evaluate")
    if args.stage in ("export", "all"):
        from playback import export

        export(args.data, args.out)


if __name__ == "__main__":
    main()
