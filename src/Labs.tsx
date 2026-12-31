import { useState } from 'react'
import katex from 'katex'
import { Check, Download, Copy, SlidersHorizontal } from 'lucide-react'
import { pose, success, wilson } from './math'
import tasks from './tasks.json'

export function Formula({ expr }: { expr: string }) {
  return (
    <div
      className="formula"
      dangerouslySetInnerHTML={{
        __html: katex.renderToString(expr, { displayMode: true, throwOnError: true }),
      }}
    />
  )
}
export function CopyBlock({ name, content }: { name: string; content: string }) {
  const [copied, set] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(content)
    } catch {
      const el = document.createElement('textarea')
      el.value = content
      document.body.append(el)
      el.select()
      const ok = document.execCommand('copy')
      el.remove()
      if (!ok) return
    }
    set(true)
    setTimeout(() => set(false), 1600)
  }
  return (
    <section className="code">
      <div>
        {name}
        <button onClick={copy}>
          {copied ? <Check /> : <Copy />}
          {copied ? '已复制' : '复制'}
        </button>
      </div>
      <pre>{content}</pre>
    </section>
  )
}
export function download(name: string, contents: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function Range({
  name,
  value,
  min = 0,
  max = 100,
  set,
  unit = '',
  step = 1,
}: {
  name: string
  value: number
  min?: number
  max?: number
  set: (v: number) => void
  unit?: string
  step?: number
}) {
  return (
    <label className="range">
      {name}
      <input
        type="range"
        aria-label={name}
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => set(+e.target.value)}
        style={{ backgroundSize: (100 * (value - min)) / (max - min) + '% 100%' }}
      />
      <output>
        {value}
        {unit}
      </output>
    </label>
  )
}
const round = (x: number) => Number(x.toFixed(3)) + ''
const matrix = (a: number[][]) =>
  '\\begin{bmatrix}' + a.map((row) => row.map(round).join('&')).join('\\\\') + '\\end{bmatrix}'
function PoseLab({ transform }: { transform: boolean }) {
  const [angle, angleTo] = useState(90)
  const [dx, setX] = useState(transform ? 0.4 : 0),
    [dy, setY] = useState(transform ? 0.2 : 0)
  const [u, setU] = useState(0.3)
  const { X, Y, c, s } = pose(angle, dx, dy, u, 0)
  const x = 240 + dx * 170,
    y = 173 - dy * 170,
    px = 240 + X * 170,
    py = 173 - Y * 170
  return (
    <>
      <div className="labSplit">
        <svg
          className="mathplot"
          viewBox="0 0 480 346"
          role="img"
          aria-label="世界坐标与旋转后的局部坐标"
        >
          <defs>
            <pattern id="grid" patternUnits="userSpaceOnUse" width="17" height="17" x="240" y="173">
              <path d="M0 17V0H17" stroke="#374450" fill="none" />
            </pattern>
          </defs>
          <rect width="480" height="346" fill="url(#grid)" />
          <path
            d="M14 173 H464 l-8 -5 m8 5 -8 5 M240 333 V14 l-5 8 m5 -8 5 8"
            stroke="#b1c6dc"
            fill="none"
          />
          <g fill="#b5c4db">
            <text x="440" y="195">
              xᵂ
            </text>
            <text x="254" y="30">
              yᵂ
            </text>
            <text x="210" y="194">
              W
            </text>
          </g>
          <path d={`M240 173 L${x} ${y}`} stroke="#ffb76c" strokeWidth="2" strokeDasharray="4 4" />
          <g transform={`translate(${x} ${y}) rotate(${-angle})`} fill="none" strokeWidth="2.5">
            <path d="M0 0H100l-8 -5m8 5 -8 5" stroke="#4de2c1" />
            <path d="M0 0V-85l-5 8m5 -8 5 8" stroke="#82a7ff" />
          </g>
          <circle cx={x} cy={y} r="4.5" fill="#ffb76c" />
          <circle cx={px} cy={py} r="6" fill="#45e9c3" stroke="#dcfffa" strokeWidth="2" />
          <text fill="#f5f9ff" x={px + 10} y={py - 10}>
            P
          </text>
        </svg>
        <div>
          <p>
            橙点为局部原点，绿色与蓝色箭头依次为局部 x 和 y 轴。点 P 位于局部 x 轴上，每小格为 0.1 米。
          </p>
          <Range name="偏航角 θ" value={angle} set={angleTo} min={-180} max={180} step={5} unit="°" />
          <Range name="局部 x" value={u} set={setU} max={0.5} step={0.05} unit=" m" />
          {transform && (
            <>
              <Range name="平移 x" value={dx} set={setX} min={-0.5} max={0.5} step={0.05} unit=" m" />
              <Range name="平移 y" value={dy} set={setY} min={-0.3} max={0.3} step={0.05} unit=" m" />
            </>
          )}
        </div>
      </div>
      <Formula
        expr={
          transform
            ? matrix([
                [c, -s, 0, dx],
                [s, c, 0, dy],
                [0, 0, 1, 0],
                [0, 0, 0, 1],
              ]) +
              matrix([[u], [0], [0], [1]]) +
              '\\approx' +
              matrix([[X], [Y], [0], [1]])
            : matrix([
                [c, -s],
                [s, c],
              ]) +
              matrix([[u], [0]]) +
              '\\approx' +
              matrix([[X], [Y]])
        }
      />
      <p>
        世界坐标为 ({round(X)}, {round(Y)}) 米。{transform ? '固定高度为 0 米。' : ''}
        矩阵显示至多三位小数，计算使用未舍入的数值。
      </p>
    </>
  )
}
function Experiment({ id }: { id: number }) {
  const [value, set] = useState([0, 0, 0, 3, 80, 0, 0, 0, 8, 0, 3, 0, 75, 50, 0, 0, 30, 0][id])
  const [second, setSecond] = useState(id === 16 ? 50 : id === 4 ? 80 : 0)
  const [third, setThird] = useState(80)
  const choices = (names: string[]) => (
    <div className="choices">
      {names.map((a, i) => (
        <button aria-pressed={value === i} key={a} onClick={() => set(i)}>
          {a}
        </button>
      ))}
    </div>
  )
  if (id === 6 || id === 7) return <PoseLab transform={id === 7} />
  if (id === 3)
    return (
      <>
        <Range name="风格数" min={1} max={50} value={value} set={set} />
        <div className="pairplot" style={{ '--percent': value * 2 + '%' } as React.CSSProperties} />
        <p>
          每行代表一种布局，每列代表一种风格。选中 50 × {value} = <strong>{value * 50} 种</strong>
          预训练场景。
        </p>
      </>
    )
  if (id === 4)
    return (
      <>
        {['摆杯', '启动', '取杯'].map((name, i) => (
          <Range
            key={name}
            name={name}
            value={[value, second, third][i]}
            set={[set, setSecond, setThird][i]}
            unit="%"
          />
        ))}
        <p>
          按顺序完成全部阶段的概率为{' '}
          <strong>{(success([value, second, third]) * 100).toFixed(2)}%</strong>。试着只改善最弱的一步。
        </p>
      </>
    )
  if (id === 8)
    return (
      <>
        <Range name="动作步数" min={1} max={80} value={value} set={set} />
        <p>
          固定 20 Hz，{value} 步覆盖 <strong>{(value / 20).toFixed(2)} 秒</strong>。若每次仅执行 4
          步，则需要 {Math.ceil(value / 4)} 次策略调用。
        </p>
      </>
    )
  if (id === 10)
    return (
      <>
        <Range name="窗口起点" max={11} value={value} set={set} />
        <div className="frames">
          {Array.from({ length: 12 }, (_, i) => (
            <b key={i} className={i >= value && i < value + 4 ? 'filled' : ''}>
              {i}
            </b>
          ))}
        </div>
        <p>
          本回合共有 12 帧，从第 {value} 帧取 4 步动作，
          {value > 8 ? '末尾不足 ' + (value - 8) + ' 步，需填充并屏蔽或跳过该窗口。' : '能完整取出。'}
        </p>
      </>
    )
  if (id === 11)
    return (
      <>
        <Range name="预测值" min={-1} max={1} step={0.05} value={value} set={set} />
        <p>
          同一输入下，两条示范的归一化横向动作分别为 −1、+1。当前均方误差为{' '}
          <strong>{round(1 + value * value)}</strong>。试着最小化它，看看得到的动作是否出现在示范中。
        </p>
        <Formula expr={`[(${value}+1)^2+(${value}-1)^2]/2=${round(1 + value * value)}`} />
      </>
    )
  if (id === 12 || id === 13) {
    const k = value / 100
    const Z = [
      -0.3, 1.3, -0.4, -0.9, 0.8, 0.5, -1.1, -0.55, 0.6, -0.82, 0.97, -0.9, 0.8, -0.1, 0.4, -0.8,
    ]
    const path = (a: number, b: number) =>
      Z.map((z, i) => `${i ? 'L' : 'M'}${18 + i * 36} ${120 - 56 * (a * Math.sin(i / 3) + z * b)}`).join(
        ' ',
      )
    return (
      <>
        <svg viewBox="0 0 576 240" className="mathplot" aria-label="16 步动作分量的插值示例">
          <path d="M18 20V120H558" fill="none" stroke="#485563" />
          <path d={path(1, 0)} fill="none" stroke="#a4b3c8" strokeDasharray="6 5" strokeWidth="2" />
          <path
            d={path(id === 12 ? Math.sqrt(k) : k, id === 12 ? Math.sqrt(1 - k) : 1 - k)}
            fill="none"
            stroke="#4de2c1"
            strokeWidth="3"
          />
          <text x="18" y="224" fill="#afbccb">
            第 1 步
          </text>
          <text x="487" y="224" fill="#afbccb">
            第 16 步
          </text>
        </svg>
        <Range name={id === 12 ? '信号保留' : '插值进度'} value={value} set={set} unit="%" />
        <p>
          横轴为控制步，纵轴为一个归一化动作分量。虚线是示范，绿色为{id === 12 ? '前向加噪' : '直线插值'}
          结果。噪声样例固定，拖动滑块时可直接比较。
        </p>
      </>
    )
  }
  if (id === 14) {
    const vals = value ? [43.7, 50, 52.5, 51.1] : [21, 34.7, 40, 35.9]
    return (
      <>
        {choices(['10% 目标数据', '100% 目标数据'])}
        {vals.map((v, i) => (
          <div className="barrow" key={i}>
            <span>{['无预训练', 'Human50', 'Human300', 'Human300 + MG60'][i]}</span>
            <div>
              <b style={{ width: v + '%' }} />
            </div>
            {v.toFixed(1)}%
          </div>
        ))}
        <p>
          图示为论文表 4 的平均任务成功率。Human300 相比无预训练提升{' '}
          <strong>{(vals[2] - vals[0]).toFixed(1)} 个百分点</strong>。
        </p>
      </>
    )
  }
  if (id === 16) {
    const [lo, hi] = wilson(value, second)
    return (
      <>
        <Range
          name="试验次数"
          min={10}
          max={200}
          step={10}
          value={second}
          set={(n) => {
            set(Math.round((value * n) / second))
            setSecond(n)
          }}
        />
        <Range name="成功次数" value={value} max={second} set={set} />
        <div className="interval">
          <div style={{ left: lo * 100 + '%', width: (hi - lo) * 100 + '%' }} />
          <i style={{ left: (100 * value) / second + '%' }} />
        </div>
        <p>
          成功率 <strong>{((100 * value) / second).toFixed(1)}%</strong>，Wilson 95% 区间为 [
          {(100 * lo).toFixed(1)}%, {(100 * hi).toFixed(1)}%]。横轴从 0 到 100%，绿色区段表示区间。
        </p>
      </>
    )
  }
  if (id === 17) {
    const task = tasks.find(
      (t) => t.name === ['PickPlaceCounterToCabinet', 'OpenDrawer', 'TurnOnSinkFaucet'][value],
    )!
    const config = {
      task: task.name,
      horizon: task.steps,
      splits: ['pretrain', 'target'],
      rollouts_per_split: 50,
      policy_checkpoint: '',
      commit: '',
      seeds: [],
      successes: { pretrain: null, target: null },
    }
    return (
      <>
        {choices(['台面到柜子', '拉开抽屉', '打开水龙头'])}
        <p>
          {task.name} · 每回合上限为 {task.steps} 步。下载后填入代码版本、检查点、种子和成功次数。
        </p>
        <button
          className="primary"
          onClick={() => download('experiment.json', JSON.stringify(config, null, 2))}
        >
          <Download />
          下载实验记录模板
        </button>
        <p>
          要运行真实的学习策略，请在官方 Diffusion Policy
          仓库环境中使用下方示例。先按多任务文档获取可信的官方检查点，将路径填入代码。官方建议推理时至少准备
          8 GB 显存。每次运行请使用新的输出目录，避免已有日志导致评测跳过。
        </p>
        <CopyBlock
          name="Python · 单任务对照实验"
          content={`from pathlib import Path
from eval_robocasa import eval_task

checkpoint = Path("checkpoints/model.ckpt")  # 改成实际路径
assert checkpoint.is_file()
task = "${task.name}"
for split in ("pretrain", "target"):
    out = Path("course_results") / split
    eval_task(checkpoint=str(checkpoint),
              base_output_dir=str(out),
              device="cuda:0", task=task,
              num_rollouts=50, num_envs=1,
              split=split, overwrite=False)
    print(out / task / "eval_log.json")`}
        />
      </>
    )
  }
  const cards: Record<number, [string, string][]> = {
    1: [
      ['感知', '相机里橙子相对夹爪偏右。策略还会读取手臂位置和夹爪开度。'],
      ['决策', '结合“拿起橙子”的目标，策略选择向右小幅移动，再逐渐降低夹爪。'],
      ['执行', '控制器驱动关节。夹爪移近后，下一帧里的相对位置变了。回到感知环节继续修正。'],
    ],
    2: [
      ['重置', '龙头关闭，把手朝向和周围干扰物构成本回合初始条件。'],
      ['接近', '夹爪靠近把手，water_on = False。'],
      ['接触', '夹爪触碰把手但未推动，成功判定仍为 False。'],
      ['打开', '把手运动使水流开启，water_on = True，成功判定通过。'],
    ],
    5: [
      [
        '注册失败',
        '检查当前 Python 解释器，确认已在同一环境安装并 import robocasa，任务名要带 robocasa/ 前缀。',
      ],
      ['缺少资产', '检查下载脚本是否完整执行、磁盘是否足够以及宏配置中的路径。'],
      [
        '渲染失败',
        '先运行官方 demo_tasks，确认当前系统支持所选 OpenGL 后端。无显示器时参考官方离屏渲染说明。',
      ],
    ],
    9: [
      ['原子 · 已见', '18 个任务，例如 OpenDrawer。任务在预训练数据中出现过。'],
      ['组合 · 已见', '16 个任务，例如 PrepareCoffee。技能组合在预训练数据中出现过。'],
      ['组合 · 未见', '16 个任务，例如 ArrangeBreadBasket。完整组合未在预训练数据中出现。'],
    ],
    15: [
      ['多任务', '联合学习 300 项任务，使用 pretrain 厨房评测。重点看任务间共享和组合泛化。'],
      ['基础模型', '比较预训练、目标学习、预训练后微调，在 target 厨房检验迁移。'],
      ['终身学习', '按四个阶段顺序训练，在 pretrain 厨房持续回测此前见过的任务。'],
    ],
  }
  const items = cards[id]
  return (
    <>
      {choices(items.map((c) => c[0]))}
      <p>{items[value][1]}</p>
    </>
  )
}
export function Lab({ id }: { id: number }) {
  return (
    <section className="lab">
      <h3>
        <SlidersHorizontal />
        {
          [
            '',
            '机器人决策闭环',
            '逐步检查成功信号',
            '布局与风格配对',
            '分阶段成功率',
            '排查常见问题',
            '平面旋转实验',
            '三维齐次变换实验',
            '控制周期换算',
            '检查目标任务分组',
            '动作窗口边界',
            '两条示范的平均动作',
            '动作加噪实验',
            '流匹配路径',
            '对比预训练数据',
            '选择评测协议',
            '成功率计算器',
            '设计一组对照实验',
          ][id]
        }
      </h3>
      <Experiment id={id} />
    </section>
  )
}
