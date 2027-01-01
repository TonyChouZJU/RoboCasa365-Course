import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Box,
  Check,
  Download,
  FileUp,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Route,
  StepBack,
  StepForward,
  ChartNoAxesColumn,
  ScanLine,
  FlaskConical,
} from 'lucide-react'
import { CopyBlock, Formula } from './Labs'
import {
  decodePair,
  fileURL,
  hz,
  read,
  type Frame,
  type Pair,
  type Report,
  type Geometry,
} from './replayData'
import type { makeReplay } from './replayRenderer'
import './practical.css'

const modes = ['bc', 'fixed'] as const
const labels = { bc: '行为克隆', fixed: '固定序列' }
const last = 179
const initialSeed = 1001
function useReport() {
  const [report, set] = useState<Report>()
  const [error, fail] = useState(false)
  useEffect(() => {
    read('report.json')
      .then((r) => r.json())
      .then(set)
      .catch(() => fail(true))
  }, [])
  return { report, error }
}
function Projection({ frames, index, trail }: { frames: Frame[]; index: number; trail: boolean }) {
  const xy = (a: Float32Array) => [630 + a[1] * 490, 850 - a[2] * 490]
  const [x, y] = xy(frames[index].obj),
    [i, j] = xy(frames[index].eef)
  return (
    <svg
      className="rc-projection"
      viewBox="0 0 800 450"
      role="img"
      aria-label="无 WebGL 时显示世界坐标 YZ 侧视图"
    >
      <path d="M312 399H630 M448 159H630V16H448" fill="none" stroke="#70879b" strokeWidth="10" />
      {trail && (
        <polyline
          points={frames.map((f) => xy(f.eef).join(',')).join(' ')}
          stroke="#5be3c2"
          strokeDasharray="6 5"
          strokeWidth="2"
          fill="none"
        />
      )}
      <circle fill="#ff9648" r="15" cx={x} cy={y} />
      <circle fill="none" stroke="#7ef4e3" strokeWidth="5" r="20" cx={i} cy={j} />
      <text x="35" y="120" fill="white" fontSize={17}>
        YZ 侧视图 · WebGL 2 不可用
      </text>
      <text x="35" y="158" fill="#7ef4e3">
        ○ 夹爪末端
      </text>
      <text x="35" y="185" fill="#ff9648">
        ● 罐头
      </text>
    </svg>
  )
}
function requestedSeed() {
  const value = Number(location.hash.split('/')[2])
  return value >= 1000 && value < 1050 && Number.isInteger(value) ? value : initialSeed
}
export function Replay() {
  const [seed, choose] = useState(requestedSeed)
  const [pair, load] = useState<Pair>()
  const [local, setLocal] = useState(false)
  const [mode, change] = useState<(typeof modes)[number]>('bc')
  const [index, set] = useState(0),
    [running, play] = useState(false),
    [speed, rate] = useState(1)
  const [large, expand] = useState(false),
    [trail, toggle] = useState(true),
    [view, select] = useState(0)
  const [error, fail] = useState(''),
    [fallback, project] = useState(false),
    [ready, done] = useState(false)
  const input = useRef<HTMLInputElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<ReturnType<typeof makeReplay> | undefined>(undefined)
  const [geometry, store] = useState<Geometry>()
  const [retry, reload] = useState(0)
  const frames = pair?.[mode],
    f = frames?.[index]
  const busy = !pair || !ready
  function seek(i: number) {
    play(false)
    set(Math.max(0, Math.min(last, i)))
  }
  function open(value: number) {
    setLocal(false)
    choose(value)
    seek(0)
    fail('')
  }
  function camera(i: number) {
    select(i)
    renderer.current?.preset(i)
  }
  useEffect(() => {
    let off = false
    read('scene.json')
      .then((r) => r.json())
      .then((v) => {
        if (!off) store(v)
      })
      .catch((e) => fail(e.message))
    return () => {
      off = true
    }
  }, [retry])
  useEffect(() => {
    if (!geometry || local) return
    let off = false
    load(undefined)
    read(seed + '.rcp')
      .then((r) => r.arrayBuffer())
      .then((buf) => {
        if (!off) load(decodePair(buf, geometry))
      })
      .catch((e) => {
        if (!off) fail(e.message)
      })
    return () => {
      off = true
    }
  }, [geometry, seed, local])
  useEffect(() => {
    if (!geometry || !canvas.current) return
    let closed = false
    done(false)
    const el = canvas.current
    const flat = () => {
      if (!closed) {
        project(true)
        done(true)
      }
    }
    el.addEventListener('webglcontextlost', flat)
    if (!el.getContext('webgl2', { alpha: true, antialias: true })) flat()
    else
      Promise.all([import('./replayRenderer'), read('panda.bin').then((r) => r.arrayBuffer())])
        .then(([module, bin]) => {
          if (closed) return
          renderer.current = module.makeReplay(el, geometry, bin)
          project(false)
          done(true)
        })
        .catch((e) => {
          if (!closed) {
            fail(e.message)
            flat()
          }
        })
    return () => {
      closed = true
      el.removeEventListener('webglcontextlost', flat)
      renderer.current?.dispose()
      renderer.current = undefined
    }
  }, [geometry])
  useEffect(() => {
    if (ready && frames && !fallback) renderer.current?.update(frames, index, trail)
  }, [ready, frames, index, trail, fallback])
  const now = useRef(0)
  now.current = index
  useEffect(() => {
    if (!running || busy) return
    const start = performance.now(),
      first = now.current
    let id = 0
    const tick = () => {
      const next = Math.min(last, first + Math.floor(((performance.now() - start) * hz * speed) / 1000))
      set(next)
      if (next === last) play(false)
      else id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [running, speed, busy])
  useEffect(() => {
    if (!large) return
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false)
    }
    addEventListener('keydown', escape)
    document.body.style.overflow = 'hidden'
    return () => {
      removeEventListener('keydown', escape)
      document.body.style.overflow = ''
    }
  }, [large])
  async function upload(file: File) {
    if (!geometry) return
    try {
      if (file.size > 1024 * 1024) throw new Error('文件超过 1 MB')
      const parsed = decodePair(await file.arrayBuffer(), geometry)
      setLocal(true)
      load(parsed)
      seek(0)
      fail('')
    } catch {
      fail('导入失败，请选择本章 export 生成的 .rcp 文件。')
    }
  }
  return (
    <>
      <div className={'rc-player' + (large ? ' rc-large' : '')}>
        <div className="rc-head">
          <div className="rc-brand">
            <Box />
            MuJoCo <span>3D 回放</span>
          </div>
          <div className="rc-tabs">
            {modes.map((m) => (
              <button key={m} aria-pressed={mode === m} onClick={() => change(m)}>
                {labels[m]}
              </button>
            ))}
          </div>
          <select
            value={local ? 'local' : seed}
            aria-label="选择起点"
            onChange={(e) => open(+e.target.value)}
          >
            {local && <option value="local">本地 {pair?.seed}</option>}
            {Array.from({ length: 50 }, (_, i) => (
              <option key={i} value={i + 1000}>
                起点 {1000 + i}
              </option>
            ))}
          </select>
          <input
            hidden
            type="file"
            accept=".rcp"
            ref={input}
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) upload(file)
              e.target.value = ''
            }}
          />
          <button title="导入回放" disabled={!geometry || busy} onClick={() => input.current?.click()}>
            <FileUp />
            <span>导入回放</span>
          </button>
        </div>
        {error && (
          <div role="alert">
            {error}
            <button
              onClick={() => {
                fail('')
                if (!pair || fallback) reload(retry + 1)
              }}
            >
              {!pair || fallback ? '重试' : '关闭'}
            </button>
          </div>
        )}
        <div className="rc-board">
          <canvas ref={canvas} aria-label="PandaOmron 机械臂 3D 回放，可拖动旋转、滚轮缩放" />
          {fallback && frames && <Projection frames={frames} index={index} trail={trail} />}
          {busy && !error && <div className="rc-loading">正在载入仿真记录…</div>}
          {!fallback && (
            <div className="rc-views">
              {['全景', '抓取', '入柜'].map((name, i) => (
                <button aria-pressed={view === i} key={i} onClick={() => camera(i)}>
                  {name}
                </button>
              ))}
            </div>
          )}
          <div className="rc-tools">
            <button aria-pressed={trail} title="末端轨迹" onClick={() => toggle(!trail)}>
              <Route />
            </button>
            {!fallback && (
              <button title="重置视角" onClick={() => camera(0)}>
                <RotateCcw />
              </button>
            )}
            <button title={large ? '退出全屏' : '全屏查看'} onClick={() => expand(!large)}>
              {large ? <Minimize2 /> : <Maximize2 />}
            </button>
          </div>
          {f && (
            <div className="rc-data">
              <div className="rc-metrics">
                <span>
                  夹爪距离 <b>{(f.distance * 100).toFixed(1)} cm</b>
                </span>
                <span>
                  罐头高度 <b>{(f.obj[2] * 100).toFixed(1)} cm</b>
                </span>
              </div>
              <div className="rc-flags">
                {(['contact', 'inside', 'far'] as const).map((k, i) => (
                  <span className={f[k] ? 'yes' : ''} key={k}>
                    {f[k] ? <Check /> : <i />}
                    {['接触', '入柜', '撤离'][i]}
                  </span>
                ))}
                {(index === last || f.success) && (
                  <strong className={f.success ? 'yes' : ''}>{f.success ? '成功' : '失败'}</strong>
                )}
              </div>
            </div>
          )}
        </div>
        <div className="rc-timeline">
          <button
            disabled={busy}
            className="rc-play"
            title={running ? '暂停' : '播放'}
            onClick={() => {
              if (index === last) set(0)
              play(!running)
            }}
          >
            {running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
          <button title="上一帧" disabled={!index} onClick={() => seek(index - 1)}>
            <StepBack />
          </button>
          <button title="下一帧" disabled={index === last || busy} onClick={() => seek(index + 1)}>
            <StepForward />
          </button>
          <output>
            {(index / hz).toFixed(2)}
            <span> / 8.95 s</span>
          </output>
          <input
            aria-label="仿真帧"
            type="range"
            min={0}
            max={last}
            disabled={busy}
            value={index}
            style={{ backgroundSize: (index / last) * 100 + '% 100%' }}
            onChange={(e) => seek(+e.target.value)}
          />
          <span className="rc-frame">第 {index} 帧</span>
          <select aria-label="回放倍速" value={speed} onChange={(e) => rate(+e.target.value)}>
            {[0.25, 0.5, 1, 2].map((v) => (
              <option key={v} value={v}>
                {v}×
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="rc-jumps">
        {[0, 53, 93, 110, 167, 179].map((t, i) => (
          <button disabled={busy} onClick={() => seek(t)} key={t} aria-pressed={index === t}>
            <span>{String(t).padStart(3, '0')}</span>
            {['起点', '合爪', '抬升', '移入', '退开', '终态'][i]}
          </button>
        ))}
      </div>
      <div className="rc-caption">
        拖动旋转 · 滚轮缩放 · 虚线为末端轨迹 · 高度以世界原点为基准 · 20 Hz 仿真记录
      </div>
    </>
  )
}

function Asset({ file, label }: { file: string; label: string }) {
  return (
    <a className="rc-asset" download href={fileURL(file)}>
      <Download />
      {label}
    </a>
  )
}
function Training() {
  const { report, error } = useReport()
  if (!report) return <div className="lab">{error ? '无法读取训练记录' : '载入训练记录…'}</div>
  const d = report.training
  return (
    <div className="lab rc-training">
      <h3>
        <ChartNoAxesColumn />
        验证集动作误差
      </h3>
      <p>
        采集成功 {report.collect.filter((r) => r.success).length} 条 · 训练 {d.train.length} 条 · 验证{' '}
        {d.validation.length} 条
      </p>
      {d.grid.map((r) => (
        <div className="rc-score" key={r.penalty} data-best={r.penalty === d.penalty}>
          <span>λ = {r.penalty}</span>
          <i>
            <b style={{ width: Math.sqrt(r.mse / d.grid.at(-1)!.mse) * 100 + '%' }} />
          </i>
          <span>{r.mse.toExponential(3)}</span>
        </div>
      ))}
      <p>
        条长按均方根误差缩放，右列为 MSE。最小值对应 λ = {d.penalty}，固定序列的 MSE 为{' '}
        {d.fixed_mse.toExponential(3)}。
      </p>
    </div>
  )
}
function Results() {
  const { report, error } = useReport()
  const [seed, set] = useState(initialSeed)
  if (!report) return <div className="lab">{error ? '无法读取评测记录' : '载入评测记录…'}</div>
  const pairs = report.evaluate
    .filter((r) => r.mode === 'bc')
    .map((bc) => ({ bc, fixed: report.evaluate.find((f) => f.mode === 'fixed' && f.seed === bc.seed)! }))
  const n = pairs.length
  const pair = pairs.find((p) => p.bc.seed === seed)!
  const count = (m: (typeof modes)[number]) => pairs.filter((p) => p[m].success).length
  return (
    <section className="lab rc-results">
      <h3>
        <ScanLine />
        配对评测 · {n} 组起点
      </h3>
      <div className="rc-summary">
        {modes.map((m) => (
          <div key={m}>
            {labels[m]}
            <b>{Math.round((count(m) / n) * 100)}%</b>
            <span>
              {count(m)} / {n}
            </span>
          </div>
        ))}
        <div>
          成功率差<b>+{Math.round(((count('bc') - count('fixed')) / n) * 100)}</b>
          <span>个百分点</span>
        </div>
      </div>
      <div className="rc-cases">
        {pairs.map(({ bc, fixed }) => (
          <button
            key={bc.seed}
            aria-label={'起点 ' + bc.seed}
            aria-pressed={seed === bc.seed}
            onClick={() => set(bc.seed)}
          >
            {bc.seed}
            <span>
              <i data-ok={bc.success} />
              <i data-ok={fixed.success} />
            </span>
          </button>
        ))}
      </div>
      <div className="rc-key">
        左侧为行为克隆，右侧为固定序列 <span>● 成功</span> <span>● 失败</span>
      </div>
      <div className="rc-detail">
        <b>起点 {seed}</b> Δx = {pair.bc.dx_mm} mm　Δy = {pair.bc.dy_mm} mm
        {modes.map((m) => (
          <div key={m}>
            {labels[m]} · {pair[m].success ? '成功' : '失败'}　最高抬升 {pair[m].peak_mm} mm　末帧距离{' '}
            {pair[m].final_distance_mm} mm
          </div>
        ))}
        <a href={'#lesson/19/' + seed}>
          查看这组 3D 回放 <ArrowUpRight />
        </a>
      </div>
    </section>
  )
}
export function Supplement({ id, block }: { id: number; block: number }) {
  if (id === 18 && block === 0)
    return (
      <div className="rc-downloads lab">
        <Asset file="cabinet-lab.zip" label="下载 Python 实验包" />
        <Asset file="1001.rcp" label="起点 1001 回放" />
        <a href="#lesson/20">
          只用 NumPy 训练 <ArrowUpRight />
        </a>
      </div>
    )
  if (id === 19 && block === 3)
    return (
      <>
        <section className="equation">
          <Formula
            expr={String.raw`X_t\in\mathbb{R}^{n\times 5},\quad Y_t\in\mathbb{R}^{n\times12},\quad W_t=(X_t^\top X_t+\lambda I_5)^{-1}X_t^\top Y_t`}
          />
          <p>
            第 t 步有 n 条训练样本，每个样本占一行。X 是中心化后的观测差值，单位为厘米。Y
            是减去均值的动作。λ 为正的惩罚系数，I₅ 为五阶单位矩阵。W 是 5 × 12
            的权重矩阵。代码用线性方程求解器计算 W，避免显式求逆。
          </p>
          <Formula
            expr={String.raw`\hat u_t=\operatorname{clip}_{[-1,1]}\left(\bar u_t+100(x_t-\bar x_t)W_t\right)`}
          />
          <p>
            x 是在线观测行向量，单位米。横线表示该时刻在训练回合上的均值。观测差乘以 100
            换算为厘米。预测动作逐维限制在 −1 到 1 之间，作为下一条控制指令。
          </p>
        </section>
        <CopyBlock name="终端 · 训练" content="python lab.py train" />
      </>
    )
  if (id === 19 && block === 4)
    return (
      <>
        <Training />
        <h2>没有仿真环境也可以复算</h2>
        <p>
          下载实验包和训练数据，在同一目录解压两个文件。数据包只含重新采集的 24
          组观测、动作、成功标记和采集摘要，足以独立训练。完整仿真和评测仍需 7.1 的环境。
        </p>
        <div className="rc-downloads">
          <Asset file="cabinet-lab.zip" label="Python 实验包" />
          <Asset file="samples.zip" label="训练数据" />
          <Asset file="policy.npz" label="参考权重" />
        </div>
        <CopyBlock
          name="终端 · 仅复算训练"
          content={
            'unzip cabinet-lab.zip\ncd cabinet-lab\nunzip ../samples.zip\npython3.12 -m venv .venv\nsource .venv/bin/activate\npython -m pip install numpy==2.2.5\npython lab.py train --out samples'
          }
        />
      </>
    )
  if (id === 20 && block === 2)
    return (
      <>
        <Results />
        <div className="rc-downloads">
          <Asset file="report.json" label="完整评测 JSON" />
          <Asset file="traces-1001.zip" label="起点 1001 原始 NPZ" />
          <a href="#lesson/19">
            <FlaskConical />
            返回回放
          </a>
        </div>
      </>
    )
  return null
}
