"""Time-varying ridge regression with an unpenalized intercept."""

import json
from dataclasses import dataclass

import numpy as np


@dataclass
class Policy:
    mean_obs: np.ndarray
    mean_action: np.ndarray
    weights: np.ndarray

    @classmethod
    def from_file(cls, path):
        with np.load(path, allow_pickle=False) as f:
            return cls(**dict(f))

    def act(self, t, x):
        return np.clip(
            self.mean_action[t] + ((x - self.mean_obs[t]) * 100) @ self.weights[t],
            -1,
            1,
        )


def fit(X, Y, penalty):
    # X: episodes × time × 5, Y: episodes × time × 12
    xbar, ybar = X.mean(axis=0), Y.mean(axis=0)
    x = (X - xbar) * 100  # metres to centimetres
    xt = x.transpose(1, 2, 0)
    W = np.linalg.solve(
        xt @ x.transpose(1, 0, 2) + penalty * np.eye(5),
        xt @ (Y - ybar).transpose(1, 0, 2),
    )
    return Policy(xbar, ybar, W)


def train(out):
    rows = json.loads((out / "collect.json").read_text())
    train_ids = [r["seed"] for r in rows if r["success"] and r["seed"] % 5 != 0]
    val_ids = [r["seed"] for r in rows if r["success"] and r["seed"] % 5 == 0]
    if len(train_ids) < 3 or not val_ids:
        raise ValueError(
            "Need at least three successful train and one validation episode. Increase --samples."
        )

    def batch(ids):
        rows = []
        for seed in ids:
            with np.load(out / "teacher" / f"{seed}.npz") as f:
                assert seed == f["seed"] and f["success"][-1] and seed < 1000
                rows.append((f["obs"], f["action"]))
        return [np.stack(a) for a in zip(*rows)]

    X, Y = batch(train_ids)
    vx, vy = batch(val_ids)
    scores = []
    for penalty in [0.001, 0.01, 0.1, 1.0, 10.0]:
        p = fit(X, Y, penalty)
        pred = np.stack([p.act(t, vx[:, t]) for t in range(vx.shape[1])], axis=1)
        scores.append(dict(penalty=penalty, mse=float(np.mean((pred - vy) ** 2))))
    best = min(scores, key=lambda row: row["mse"])["penalty"]
    p = fit(X, Y, best)
    np.savez(out / "policy.npz", **vars(p))
    return dict(
        train=train_ids,
        validation=val_ids,
        grid=scores,
        penalty=best,
        fixed_mse=float(np.mean((vy - p.mean_action) ** 2)),
    )
