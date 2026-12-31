"""Extract the public task index from a fixed RoboCasa revision without running its Python code."""
import ast
import json
import pathlib
import sys
import urllib.request

revision = "8471065f52d088a0070d310c0d6ed599d099089e"
url = f"https://raw.githubusercontent.com/robocasa/robocasa/{revision}/robocasa/utils/dataset_registry.py"
source = pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urllib.request.urlopen(url).read()
nodes = {n.targets[0].id: n.value for n in ast.parse(source).body if isinstance(n, ast.Assign)}
def fields(node):
    return {p.arg: p.value for p in node.keywords}

pretrain = ast.literal_eval(fields(nodes['PRETRAINING_TASKS'])["pretrain300"])
target = {task: key for key, arr in fields(nodes['TARGET_TASKS']).items() for task in ast.literal_eval(arr)}
url = f"https://raw.githubusercontent.com/robocasa/robocasa/{revision}/robocasa/__init__.py"
init = pathlib.Path(sys.argv[2]).read_bytes() if len(sys.argv) > 2 else urllib.request.urlopen(url).read()
atomic = fields(nodes["ATOMIC_TASK_DATASETS"])
datasets = atomic | fields(nodes["COMPOSITE_TASK_DATASETS"])
rows = []
for n in ast.parse(init).body:
    if not isinstance(n, ast.ImportFrom) or not n.module.startswith('robocasa.environments.kitchen.'):
        continue
    for item in n.names:
        name = item.name
        if name not in atomic and '.composite.' not in n.module:
            continue
        steps = ast.literal_eval(fields(datasets[name])['horizon']) if name in datasets else None
        rows.append(dict(name=name, kind="atomic" if name in atomic else "composite", steps=steps,
                         pretrain=name in pretrain, target=target.get(name, ''),
                         path=n.module.split('kitchen.', 1)[1].replace('.', '/')+'.py'))
assert len(set(r['name'] for r in rows)) == len(rows) == 365
assert sum(r['pretrain'] for r in rows) == 300 and sum(bool(r['target']) for r in rows) == 50
rows.sort(key=lambda r: (r["kind"], r["name"]))
pathlib.Path('src/tasks.json').write_text(json.dumps(rows, indent=2)+'\n')
