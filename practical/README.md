# PickPlaceCounterToCabinet 实战

[交互式 3D 回放](https://tonychouzju.github.io/RoboCasa365-Course/#lesson/19) · [采集与训练](https://tonychouzju.github.io/RoboCasa365-Course/#lesson/20) · [配对评测](https://tonychouzju.github.io/RoboCasa365-Course/#lesson/21)

本实验在 CPU 上运行 RoboCasa v1.0.1 的官方任务类。MuJoCo 负责接触、抓取和运动求解。网页播放已记录的 20 Hz 轨迹。训练不需要 PyTorch、CUDA 或相机。一次参考运行使用 Linux x86-64、Python 3.12、MuJoCo 3.3.1、NumPy 2.2.5。

## 完整复现

在仓库的 `practical/` 目录运行。使用 [实验包](https://tonychouzju.github.io/RoboCasa365-Course/cabinet/cabinet-lab.zip) 时在解压后的 `cabinet-lab/` 中运行相同命令。请从干净的 Python 3.12 环境开始。Ubuntu 24.04 需要 python3.12-venv、git、curl、libegl1、libgl1、libglib2.0-0 和 unzip。预留 25 GB 磁盘及至少 8 GB 内存。首次下载约 5.3 GB 资源，另加两个源码仓库和 Python 依赖。

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python prepare.py
python lab.py check
```

`prepare.py` 将下列固定版本检出到 `workspace/`。仅使用本实验需要的依赖，`sim.py` 把这两个源码目录加入 Python 模块路径。无需安装完整的遥操作和视觉训练栈。

- [RoboCasa 8471065](https://github.com/robocasa/robocasa/tree/8471065f52d088a0070d310c0d6ed599d099089e)
- [robosuite 5ce6643](https://github.com/ARISE-Initiative/robosuite/tree/5ce6643f3092639d08f7b0f90ed1c6a84f50552c)
- [官方资源清单](https://github.com/robocasa/robocasa/tree/8471065f52d088a0070d310c0d6ed599d099089e/robocasa/models/assets/box_links) 中的 textures、fixtures_lightwheel、generative_textures、objaverse、objects_lightwheel 和 pretrain/atomic/PickPlaceCounterToCabinet/20250819/lerobot.tar。数据和资源请遵守各自上游的许可条款。

下载后按 `sha256.txt` 校验再解压。重跑会跳过已完成的解压步骤。使用已有缓存时可加 `--archives /path/to/cache`，缓存文件名见清单。用 `python prepare.py --verify-only` 校验默认下载目录。下载失败时检查 GitHub 与 Box 的网络访问和磁盘空间。官方更新归档导致校验变化时，请先核对版本与内容。

`check` 预期打印 `PickPlaceCounterToCabinet MuJoCo 3.3.1 action (179, 12) state (256,) initial success False`，也会验证人类示范末帧成功。可选的 GR1、mink、MimicGen 和私有宏未安装时，上游可能打印警告。若找不到 EGL，请安装系统包 libegl1，确认无显示器的 Linux 环境使用 `MUJOCO_GL=egl`。

先用 6 次采集和 2 对评测验证整条链路。输出另存，避免覆盖完整实验。

```bash
python lab.py all --samples 6 --trials 2 --out runs/smoke
```

正式运行时按下列顺序执行，也可用 `python lab.py all` 一次执行。阶段之间使用同一个 `--out`，默认是 `runs/cabinet`。`--jobs` 默认为 1，可在采集和评测阶段增加。每个进程独立加载约 3 GB 场景，建议先从单进程开始。完整实验需运行 124 个回合。

```bash
python lab.py collect --samples 24
python lab.py train
python lab.py evaluate --trials 50
python lab.py export
python verify.py runs/cabinet
```

## 只用 NumPy 复算训练

下载 [训练样本](https://tonychouzju.github.io/RoboCasa365-Course/cabinet/samples.zip) 到实验目录。以下命令可在全新环境中独立运行，跳过场景下载。这里的数据是重新采集的 24 条教学轨迹中训练所需的字段。完整状态和评测仍需上一节的环境。

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install numpy==2.2.5
unzip samples.zip
python lab.py train --out samples
```

检查 `samples/training.json` 和 `samples/policy.npz`。可与 [参考权重](https://tonychouzju.github.io/RoboCasa365-Course/cabinet/policy.npz) 比较，线性代数库和平台可能带来浮点误差。

## 代码与实验协议

1. `sim.py` 导入任务注册表，用 `robosuite.make` 创建 PandaOmron 和 PickPlaceCounterToCabinet。读取官方第 67 号示范在布局 24、风格 32 中的 ep_meta、MJCF 及初态。所有控制回合都重置控制器，给罐头添加由 NumPy default_rng(seed) 产生的独立世界 x、y 偏移，各轴均匀采样于 ±35 mm。其他物体、已打开的橱柜和机器人初态保持不变。
2. `collect` 使用种子 100–123。教师根据示范动作、平移后的末端参考轨迹及当前末端误差修正位置指令。第 0–20 步逐渐引入偏移，第 65–100 步逐渐撤销。逐步调用 `env.step`，没有把物体绑定在夹爪上。源动作按 modality.json 的切片顺序重新排列为平移、旋转、夹爪、底座相关分量和模式。
3. `policy.py` 只保留成功回合。种子能被 5 整除的回合用于验证，其余用于训练。以当前时刻为索引，从罐头初始 xy 和实测末端 xyz 回归 12 维动作。每步单独对训练批次中心化，观测差从米转为厘米。通过线性求解计算 5 × 12 的岭回归权重。比较五个惩罚系数，按验证集教师观测下的动作 MSE 选最小值。保存 mean_obs、mean_action 和 weights，不把验证回合并回训练集。
4. `evaluate` 只使用参考示范的场景和初态。两种策略分别在相同的 50 个新起点上执行 179 步。bc 使用当前观测和训练得到的线性修正，fixed 执行训练集平均动作序列。两者均使用底层控制器。以最后一次 `_check_success()` 记分。要求官方 obj_inside_of 判真且夹爪站点与目标原点距离严格大于 0.25 m。途中是否达标另存为 ever。
5. `playback.py` 恢复每个测试状态并执行前向计算，校验夹爪、物体和任务谓词。从仿真器导出机器人网格、各刚体世界位姿和标志。到 7.1 点击“导入回放”，选择 `runs/cabinet/web/1001.rcp`。纯本地读取，不会改写网页上的汇总结果。网页用精简网格绘制机器人，厨房和食物为简化几何。物理求解使用上游原始模型。

## 数据与参考结果

每回合时长 8.95 s，20 Hz。`teacher/101.npz`、`bc/1001.npz` 和 `fixed/1001.npz` 等文件可用 `np.load(path, allow_pickle=False)` 打开。

| 字段 | 形状 | 含义 |
| --- | --- | --- |
| obs / action | 179 × 5 / 179 × 12 | 第 t 步动作之前的观测和送入控制器的动作 |
| state | 180 × 256 | 初态加 179 次推进后的时间、qpos、qvel，需搭配相同的场景模型 |
| eef / obj | 180 × 3 | 夹爪末端站点和罐头刚体原点的世界坐标，单位米 |
| contact / inside / far / success | 各 180 | 接触、入柜、撤离和官方成功判定 |
| distance / fingers | 180 / 180 × 2 | 夹爪距离和两指关节位置，单位米 |
| seed / delta | 标量 / 3 | 采样种子与物体初始位移，单位米 |

RCP1 回放文件前 8 字节是 ASCII 标识 RCP1 和小端 uint32 种子，之后依次是 bc 与 fixed 的 180 帧小端 float32。每帧按 scene.json 的 names 顺序写入每个刚体的 xyz、四元数 wxyz，最后是末端 xyz 和四个布尔字段的 0/1 值。只适用于本实验的场景和采样频率。

参考实验采集成功 24/24，训练 19 条、验证 5 条，选出 λ = 0.001，验证动作 MSE 约 5.987 × 10⁻⁷。行为克隆在 50 组测试中成功 50 次，固定序列成功 14 次。参见 [运行报告](https://tonychouzju.github.io/RoboCasa365-Course/cabinet/report.json) 和 [起点 1001 的两份原始测试记录](https://tonychouzju.github.io/RoboCasa365-Course/cabinet/traces-1001.zip)。

这些数值来自同一条人类示范附近的初态扰动。策略读取特权状态，评测使用自定义固定步数。不能据此推算官方 RoboCasa365 基准、其他厨房或真实机器人的性能。
