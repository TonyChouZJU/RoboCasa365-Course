"""Export paired trajectories in world coordinates. See README for the binary layout."""

import json
import struct

import numpy as np

from sim import STEPS, Experiment, load, mujoco


def robot(model, web):
    names = []
    meshes = []
    with (web / "panda.bin").open("wb") as file:
        for index in range(model.ngeom):
            geom = model.geom(index)
            name = model.body(geom.bodyid[0]).name
            if geom.group[0] != 1 or not name.startswith(
                ("mobilebase0_", "robot0_link", "gripper0_right_")
            ):
                continue
            if name not in names:
                names.append(name)
            part = dict(body=names.index(name))
            if geom.type[0] == mujoco.mjtGeom.mjGEOM_CYLINDER:
                part.update(
                    cylinder=geom.size[:2].tolist(), pose=[*geom.pos, *geom.quat]
                )
            elif geom.type[0] == mujoco.mjtGeom.mjGEOM_MESH:
                mid = geom.dataid[0]
                a, b = model.mesh_vertadr[mid], model.mesh_faceadr[mid]
                vertices = model.mesh_vert[a : a + model.mesh_vertnum[mid]]
                faces = model.mesh_face[b : b + model.mesh_facenum[mid]]
                mat = np.empty(9)
                mujoco.mju_quat2Mat(mat, geom.quat)
                points = vertices @ mat.reshape(3, 3).T + geom.pos
                color = (
                    geom.rgba if geom.matid[0] < 0 else model.mat_rgba[geom.matid[0]]
                )
                part.update(
                    offset=file.tell(),
                    vertices=points.size,
                    indices=faces.size,
                    color=color[:3].tolist(),
                )
                file.write(points.astype("<f4").tobytes())
                file.write(faces.astype("<u4").tobytes())
            else:
                raise ValueError(f"Unknown robot geom {index}")
            meshes.append(part)
    names.extend(
        [
            "obj_main",
            "distr_counter_main",
            "distr_cab_main",
            "cab_3_main_group_door_main",
            "cab_3_main_group_door_handle_main",
        ]
    )
    (web / "scene.json").write_text(json.dumps(dict(names=names, meshes=meshes)))
    return np.array([model.body(n).id for n in names])


def trace(experiment, ids, path):
    d = experiment.data
    with np.load(path) as z:
        pose = []
        eef, obj, success = z["eef"], z["obj"], z["success"]
        for i, state in enumerate(z["state"]):
            experiment.restore(state)
            if (
                not np.allclose(d.xpos[experiment.obj_id], obj[i], atol=1e-8, rtol=0)
                or not np.allclose(experiment.eef(), eef[i], atol=1e-8, rtol=0)
                or experiment.env._check_success() != success[i]
            ):
                raise ValueError(f"State mismatch at {path}:{i}")
            pose.append(np.c_[d.xpos[ids], d.xquat[ids]].flatten())
        result = np.c_[pose, eef, z["contact"], z["inside"], z["far"], success]
        if (
            result.shape != (STEPS + 1, len(ids) * 7 + 7)
            or not np.isfinite(result).all()
        ):
            raise ValueError(f"Invalid export for {path}")
        return result.astype("<f4").tobytes()


def export(data, out):
    web = out / "web"
    web.mkdir(exist_ok=True)
    report = {
        key: load(out / (key + ".json")) for key in ("collect", "training", "evaluate")
    }
    experiment = Experiment(data)
    try:
        ids = robot(experiment.model, web)
        for seed in sorted({row["seed"] for row in report["evaluate"]}):
            pair = struct.pack("<4sI", b"RCP1", seed)
            for mode in ("bc", "fixed"):
                pair += trace(experiment, ids, out / mode / f"{seed}.npz")
            (web / f"{seed}.rcp").write_bytes(pair)
            print("Verified and exported pair", seed, flush=True)
        (web / "report.json").write_text(
            json.dumps(report, indent=2, allow_nan=False) + "\n"
        )
    finally:
        experiment.close()
