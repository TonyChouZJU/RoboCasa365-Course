import { useEffect, useRef, useState } from 'react'
import {
  Box,
  Maximize,
  Minimize,
  RotateCcw,
  Play,
  Pause,
  Mouse,
  Move,
  X,
  Plus,
  Minus,
} from 'lucide-react'
import fallbackPoints from './points.json'
import type { renderScene } from './renderer'

type Renderer = ReturnType<typeof renderScene>
const labels = [
  [
    '机械臂',
    '策略输出运动指令，关节协同改变末端夹爪的位置与朝向。试着把时间轴拖到第 2 秒，观察夹爪闭合。',
  ],
  ['移动底盘', '底盘扩大机械臂的工作范围。第 4 到 6 秒，底盘和手臂一起把橙子运到盘子上方。'],
  [
    '厨房设施',
    '冰箱、柜门和水龙头都是场景设施。仿真器还可以记录门的开合和水流状态，用来判定任务是否完成。',
  ],
  ['操作物体', '橙子是本次任务的目标物体。抓住它只完成了第一步，还要让它落在盘子里并松开夹爪。'],
]
const stages = [
  '靠近橙子',
  '闭合夹爪',
  '抬起橙子',
  '移动至盘子上方',
  '放下橙子',
  '松开夹爪',
  '收回机械臂',
]
const clock = (t: number) => '00:0' + Math.floor(t)
const limit = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const initial = { az: 0.6, el: 0.36, zoom: 0.92 }
const px = (n: number) => n + 'px'

export default function Scene() {
  const [open, setOpen] = useState(false),
    [labelsOn, toggleLabels] = useState(true)
  const [tip, setTip] = useState(-1),
    [playing, play] = useState(false),
    [time, seek] = useState(0)
  const [rate, setRate] = useState(1),
    [flat, setFlat] = useState(false)
  const [view, setView] = useState(initial)
  const board = useRef<HTMLDivElement>(null),
    screen = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<Renderer | null>(null)
  const offline = useRef<HTMLCanvasElement>(null)
  const paint = useRef<() => void>(() => {})
  const holder = useRef<HTMLElement>(null)
  const drag = useRef<[number, number] | null>(null)
  const poster = useRef<HTMLImageElement>(null)
  const motion = useRef<HTMLImageElement | null>(null)
  const stage = [1.77, 2.43, 3.8, 6, 6.95, 7.57, 9].filter((v) => v <= time).length
  function zoom(delta: number) {
    setView((v) => ({ ...v, zoom: limit(v.zoom * delta, 0.48, 1.85) }))
  }
  function rotate(dx: number, dy: number) {
    if (flat) return
    setView((v) => ({ ...v, az: v.az - dx * 0.009, el: limit(v.el + dy * 0.008, 0.06, 1.48) }))
  }
  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', esc)
      document.body.style.overflow = ''
    }
  }, [open])
  useEffect(() => {
    const el = board.current!,
      canvas = screen.current!
    let disposed = false
    const observer = new ResizeObserver(() => paint.current())
    observer.observe(el)
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !holder.current?.classList.contains('large') && document.activeElement !== el)
        return
      e.preventDefault()
      zoom(Math.exp(-e.deltaY * 0.0015))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    function fallback() {
      if (disposed) return
      renderer.current?.dispose()
      renderer.current = null
      setFlat(true)
      motion.current = new Image()
      motion.current.onload = () => paint.current()
      motion.current.src = './motion.webp'
      paint.current()
    }
    canvas.addEventListener('webglcontextlost', fallback)
    import('./renderer')
      .then(({ renderScene }) => {
        if (disposed) return
        const gl = canvas.getContext('webgl2', {
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
        })
        if (!gl) return fallback()
        renderer.current = renderScene(canvas, gl)
        paint.current()
      })
      .catch(fallback)
    return () => {
      disposed = true
      observer.disconnect()
      el.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('webglcontextlost', fallback)
      renderer.current?.dispose()
      renderer.current = null
    }
  }, [])
  useEffect(() => {
    if (!playing) return
    let id = 0,
      last = performance.now()
    function tick(now: number) {
      const delta = Math.max(0, now - last) / 1000
      last = now
      seek((t) => Math.min(9, t + delta * rate))
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing, rate])
  useEffect(() => {
    if (time >= 9) play(false)
  }, [time])

  paint.current = () => {
    const boardEl = board.current,
      canvas = offline.current,
      img = poster.current
    if (!boardEl || !canvas || !img) return
    const w = boardEl.clientWidth,
      h = boardEl.clientHeight
    if (!w || !h) return
    const scene = renderer.current
    let points: number[][]
    if (scene) {
      screen.current!.hidden = false
      points = scene.frame(time, view.az, view.el, view.zoom)
    } else {
      const idx = Math.min(Math.round(time * 4), 35)
      const ratio = (Math.min(h / 480, w / 704.66) * view.zoom) / 0.92
      const ctx = canvas.getContext('2d')!
      canvas.style.width = px(720 * ratio)
      canvas.style.height = px(480 * ratio)
      if (img.naturalWidth) {
        ctx.clearRect(0, 0, 1440, 960)
        ctx.drawImage(img, 0, 0)
        if (idx && motion.current?.naturalWidth) {
          ctx.clearRect(172, 140, 680, 648)
          ctx.drawImage(
            motion.current,
            (idx % 6) * 340,
            Math.floor(idx / 6) * 324,
            340,
            324,
            172,
            140,
            680,
            648,
          )
        }
      }
      points = fallbackPoints[idx].map(([x, y]) => [
        w / 2 + (x - 360) * ratio,
        h / 2 + (y - 240) * ratio,
      ])
    }
    canvas.hidden = !!scene
    screen.current!.hidden = !scene
    const mob = w < 620
    const size = Math.min(h * 1.405, w * 0.95)
    points.forEach(([x, y], i) => {
      if (i === 3) {
        const offset = (0.017 * size * view.zoom) / 0.92
        x += offset
        y += offset * 0.62
      }
      const dx = i < 2 ? -1 : 1,
        dy = i % 2 ? 1 : -1
      const label = boardEl.querySelector<HTMLElement>('#tag' + i)!
      const g = boardEl.querySelector<SVGGElement>('#line' + i)!
      const tx = limit(w / 2 + dx * (size * (mob ? 0.36 : 0.565)), mob ? 44 : 64, w - (mob ? 44 : 64))
      const ty = mob ? h / 2 + dy * size * 0.309 : h * [0.222, 0.662, 0.317, 0.69][i]
      const ex = tx - dx * (mob ? 15 : 34),
        ey = ty
      const mx = x + Math.sign(ex - x) * Math.min(Math.abs(ey - y), Math.abs(ex - x) * 0.72)
      g.querySelector('path')!.setAttribute('d', `M${x},${y} L${mx},${ey} H${ex}`)
      g.querySelector('g')!.setAttribute('transform', `translate(${x} ${y})`)
      label.style.left = px(tx)
      label.style.top = px(ty)
    })
  }
  useEffect(() => paint.current(), [view, time, flat, labelsOn, open])
  const controls = (
    <>
      {' '}
      <button title="放大" onClick={() => zoom(1.16)}>
        <Plus />
      </button>
      <button title="缩小" onClick={() => zoom(1 / 1.16)}>
        <Minus />
      </button>
    </>
  )
  return (
    <section
      ref={holder}
      className={'simulation' + (open ? ' large' : '')}
      aria-label="厨房三维交互场景"
    >
      <div
        className="board"
        ref={board}
        tabIndex={0}
        aria-label="拖动旋转，点击后滚轮缩放，也可以使用方向键和加减键"
        onKeyDown={(e) => {
          if (e.target !== board.current) return
          if (['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', '+', '-', '='].includes(e.key)) {
            e.preventDefault()
            if (e.key.startsWith('Arrow'))
              rotate(
                e.key === 'ArrowLeft' ? -15 : e.key === 'ArrowRight' ? 15 : 0,
                e.key === 'ArrowDown' ? -12 : e.key === 'ArrowUp' ? 12 : 0,
              )
            else zoom(e.key === '-' ? 1 / 1.16 : 1.16)
          }
        }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button,.tip')) return
          board.current?.focus({ preventScroll: true })
          setTip(-1)
          if (flat) return
          board.current!.setPointerCapture(e.pointerId)
          drag.current = [e.clientX, e.clientY]
        }}
        onPointerMove={(e) => {
          if (!drag.current || !board.current?.hasPointerCapture(e.pointerId)) return
          rotate(e.clientX - drag.current[0], e.clientY - drag.current[1])
          drag.current = [e.clientX, e.clientY]
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
      >
        <div className="gridfloor" />
        <img ref={poster} hidden src="./kitchen.webp" alt="" onLoad={() => paint.current()} />
        <canvas hidden ref={screen} className="webgl" />
        <canvas ref={offline} width="1440" height="960" className="offline" />
        <div className="sceneTitle">
          <Box />
          {flat ? '场景演示' : '3D 交互场景'}
        </div>
        <div className="tools">
          <button
            role="switch"
            aria-checked={labelsOn}
            onClick={() => {
              toggleLabels(!labelsOn)
              setTip(-1)
            }}
          >
            标注
            <span className="switch" />
          </button>
          <span className="divider" />
          {open && controls}
          <button
            title="重置视角"
            onClick={() => {
              setView(initial)
              setTip(-1)
            }}
          >
            <RotateCcw />
          </button>
          <button title={open ? '退出全屏' : '全屏查看'} onClick={() => setOpen(!open)}>
            {open ? <Minimize /> : <Maximize />}
          </button>
        </div>
        <div hidden={!labelsOn} className="tags">
          <svg className="leaders">
            {labels.map(([name], i) => (
              <g key={name} id={'line' + i}>
                <path fill="none" stroke="currentColor" opacity=".9" />
                <g>
                  <circle
                    r="8"
                    fill="currentColor"
                    fillOpacity=".26"
                    stroke="currentColor"
                    strokeOpacity=".74"
                  />
                  <circle r="3.4" fill="currentColor" />
                </g>
              </g>
            ))}
          </svg>
          {labels.map(([name], i) => (
            <button
              id={'tag' + i}
              key={name}
              aria-expanded={tip === i}
              className="tag"
              onClick={() => {
                setTip(tip === i ? -1 : i)
                play(false)
              }}
            >
              {name}
            </button>
          ))}
        </div>
        {tip !== -1 && (
          <div className="tip">
            <button title="关闭标注" onClick={() => setTip(-1)}>
              <X />
            </button>
            <strong>{labels[tip][0]}</strong>
            {labels[tip][1]}
          </div>
        )}
        <svg className="axis" viewBox="-34 -35 70 70" aria-label="三维坐标轴">
          {[
            [Math.cos(view.az), Math.sin(view.az) * Math.sin(view.el), 'X', '#ff838c'],
            [Math.sin(view.az), -Math.cos(view.az) * Math.sin(view.el), 'Y', '#6de4b1'],
            [0, -Math.cos(view.el), 'Z', '#70aeff'],
          ].map(([x, y, n, c]) => (
            <g key={n}>
              <path d={`M0 0L${+x * 22} ${+y * 22}`} stroke={c as string} strokeWidth="1.7" />
              <text x={+x * 31} y={+y * 31 + 4} textAnchor="middle" fill={c as string}>
                {n}
              </text>
            </g>
          ))}
          <circle r="3" fill="#b2c6d4" />
        </svg>
        {!flat && (
          <div className="guide">
            <Move />
            拖拽旋转
            <span />
            <Mouse />
            点击后滚轮缩放
          </div>
        )}
        <div className="smallZoom">{controls}</div>
      </div>
      <div className="timeline">
        <button
          className="play"
          aria-label={playing ? '暂停演示' : '播放演示'}
          onClick={() => {
            if (time >= 9) seek(0)
            play(!playing)
            setTip(-1)
          }}
        >
          {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <span className="taskname">{!time ? '抓取与放置' : time >= 9 ? '放置完成' : stages[stage]}</span>
        <input
          type="range"
          min="0"
          max="9"
          step=".01"
          value={time}
          aria-label="演示时间轴"
          onChange={(e) => {
            play(false)
            seek(+e.target.value)
          }}
          style={{ backgroundSize: (time / 9) * 100 + '% 100%' }}
        />
        <span className="time">
          {clock(time)} <span>/ 00:09</span>
        </span>
        <button
          title="切换播放速度"
          className="speed"
          onClick={() => setRate(rate === 1 ? 1.5 : rate === 1.5 ? 2 : rate === 2 ? 0.5 : 1)}
        >
          {rate}×
        </button>
      </div>
    </section>
  )
}
