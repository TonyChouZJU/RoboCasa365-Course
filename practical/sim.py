"""Pinned RoboCasa scene and closed-loop MuJoCo rollouts, no camera or GPU required."""

import gzip
import json
import os
import sys
from pathlib import Path

for name in ("robocasa", "robosuite"):
    folder = Path(__file__).resolve().parent / "workspace" / name
    if folder.is_dir():
        sys.path.insert(0, str(folder))
os.environ.setdefault(
    "MUJOCO_GL",
    "egl"
    if os.name == "posix" and not os.getenv("DISPLAY") and os.uname().sysname == "Linux"
    else "glfw",
)
import mujoco as mujoco
import numpy as np
import pyarrow.parquet as pq
import robocasa  # noqa: F401 - register the official task with robosuite
import robosuite
from robocasa.utils import object_utils as OU

TASK = "PickPlaceCounterToCabinet"
EPISODE = "episode_000067"
ORDER = (
    "end_effector_position",
    "end_effector_rotation",
    "gripper_close",
    "base_motion",
    "control_mode",
)
STEPS = 179


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def source_actions(ds):
    layout = load(ds / "meta/modality.json")["action"]
    order = [i for k in ORDER for i in range(layout[k]["start"], layout[k]["end"])]
    if sorted(order) != list(range(12)):
        raise ValueError("Expected a 12-channel PandaOmron action")
    rows = pq.read_table(next(ds.glob(f"data/*/{EPISODE}.parquet")), columns=["action"])
    return np.array(rows["action"].to_pylist(), dtype=np.float64)[:, order]


def offset(seed):
    # Same initial conditions for both policies, in world metres.
    return np.r_[np.random.default_rng(seed).uniform(-0.035, 0.035, 2), 0.0]


class Experiment:
    def __init__(self, dataset, teacher=False):
        ds = Path(dataset)
        episode = ds / "extras" / EPISODE
        kw = load(ds / "extras/dataset_meta.json")["env_args"]["env_kwargs"]
        meta = load(episode / "ep_meta.json")
        if (
            kw["env_name"],
            meta["layout_id"],
            meta["style_id"],
            meta["object_cfgs"][0]["info"]["cat"],
        ) != (TASK, 24, 32, "canned_food"):
            raise ValueError(
                "Use the pretrain/human 20250819 LeRobot archive for this task"
            )
        # Start the registered class, then restore the exact recorded MJCF, fixtures and objects.
        kw.update(
            layout_ids=[24],
            style_ids=[32],
            seed=1,
            has_renderer=False,
            has_offscreen_renderer=False,
            use_camera_obs=False,
        )
        e = self.env = robosuite.make(**kw)
        e.set_ep_meta(meta)
        e.reset()
        with gzip.open(episode / "model.xml.gz", "rt") as f:
            e.reset_from_xml_string(e.edit_model_xml(f.read()))
        e.hard_reset = False
        e.deterministic_reset = True
        self.model, self.data = e.sim.model._model, e.sim.data._data
        self.obj_id = e.obj_body_id["obj"]
        self.site = e.robots[0].eef_site_id["right"]
        self.joint = e.objects["obj"].joints[0]
        self.finger = [
            self.model.joint(f"gripper0_right_finger_joint{i}").qposadr[0]
            for i in (1, 2)
        ]
        with np.load(episode / "states.npz") as f:
            states = f["states"]
        if (
            e.action_dim != 12
            or e.control_freq != 20
            or states.shape != (STEPS, 1 + self.model.nq + self.model.nv)
        ):
            raise RuntimeError("Unexpected time base or model size")
        self.initial = states[0].copy()
        if teacher:
            self.demo = source_actions(ds)
            assert self.demo.shape == (STEPS, 12)
            # Only collection has access to the human reference after t=0.
            self.path = []
            for state in states:
                self.restore(state)
                self.path.append(self.eef())
            if not e._check_success():
                raise RuntimeError(
                    "Reference episode fails the official task predicate"
                )
        self.reset(np.zeros(3))

    def restore(self, state):
        self.env.sim.reset()
        self.env.sim.set_state_from_flattened(state)
        self.env.sim.forward()

    def reset(self, delta):
        e = self.env
        e.reset()  # reset the OSC and gripper controller, not just the physics state
        self.restore(self.initial)
        pose = e.sim.data.get_joint_qpos(self.joint).copy()
        pose[:3] += delta
        e.sim.data.set_joint_qpos(self.joint, pose)
        e.sim.forward()
        self.start = self.data.xpos[self.obj_id, :2].copy()
        self.rotation = (
            e.robots[0].composite_controller.part_controllers["right"].origin_ori.copy()
        )

    def eef(self):
        return self.data.site_xpos[self.site].copy()

    def observe(self):
        # 2 privileged initial object coordinates + 3 measured tool coordinates, all in W.
        return np.r_[self.start, self.eef()]

    def expert(self, t, delta):
        # Shift the approach and grasp, then blend back toward the recorded cabinet pose.
        w = min(t / 20, 1.0, max(0.0, (100 - t) / 35))
        error = self.path[t] + w * delta - self.eef()
        action = self.demo[t].copy()
        action[:3] += 0.9 * (self.rotation.T @ error) / 0.05
        return np.clip(action, -1, 1)

    def record(self):
        e, d = self.env, self.data
        obj = d.xpos[self.obj_id].copy()
        inside = bool(OU.obj_inside_of(e, "obj", e.cab))
        far = bool(OU.gripper_obj_far(e))
        success = bool(e._check_success())
        distance = np.linalg.norm(self.eef() - obj)
        assert success == (inside and far) and far == (distance > 0.25)
        return dict(
            state=e.sim.get_state().flatten().copy(),
            eef=self.eef(),
            obj=obj,
            inside=inside,
            far=far,
            success=success,
            distance=distance,
            fingers=d.qpos[self.finger].copy(),
            contact=bool(
                e.check_contact(e.robots[0].gripper["right"], e.objects["obj"])
            ),
        )

    def run(self, mode, seed, out, policy=None):
        delta = offset(seed)
        self.reset(delta)
        rows = [self.record()]
        obs, actions = [], []
        for t in range(STEPS):
            x = self.observe()
            if mode == "teacher":
                u = self.expert(t, delta)
            elif mode == "bc":
                u = policy.act(t, x)
            elif mode == "fixed":
                u = policy.mean_action[t].copy()
            else:
                raise ValueError(mode)
            obs.append(x)
            actions.append(u.copy())
            self.env.step(u)
            self.env.sim.forward()  # synchronize body and site transforms with the new qpos
            rows.append(self.record())
        if not np.isclose(self.data.time - rows[0]["state"][0], STEPS / 20):
            raise RuntimeError("Simulation time drift")
        arrays = {k: np.stack([row[k] for row in rows]) for k in rows[0]}
        if not np.isfinite(arrays["state"]).all():
            raise RuntimeError("Non-finite MuJoCo state")
        target = Path(out) / mode / f"{seed}.npz"
        target.parent.mkdir(exist_ok=True, parents=True)
        np.savez_compressed(
            target, **arrays, obs=obs, action=actions, seed=seed, delta=delta
        )
        return dict(
            seed=seed,
            mode=mode,
            dx_mm=round(delta[0] * 1000, 3),
            dy_mm=round(delta[1] * 1000, 3),
            success=rows[-1]["success"],
            ever=bool(arrays["success"].any()),
            peak_mm=round(
                float(arrays["obj"][:, 2].max() - arrays["obj"][0, 2]) * 1000, 2
            ),
            contact=bool(arrays["contact"].any()),
            inside=rows[-1]["inside"],
            final_distance_mm=round(float(rows[-1]["distance"]) * 1000, 2),
        )

    def close(self):
        self.env.close()
