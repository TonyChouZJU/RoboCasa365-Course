import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  Boxes,
  BookMarked,
  NotebookPen,
  Search,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Check,
  CheckCircle2,
  Clock3,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Globe,
  ArrowUpRight,
  FileText,
  Bookmark,
  Menu,
  Download,
  Layers3,
  Database,
  House,
  ArrowRight,
  PencilLine,
  Library,
  ExternalLink,
  Lightbulb,
  CircleHelp,
  ChevronUp,
} from 'lucide-react'
import { chapters, lessons, terms, paper, repo, source } from './course'
import tasks from './tasks.json'
import taskNames from './taskNames.json'
import Scene from './Scene'
import { Replay, Supplement } from './Practical'
import { CopyBlock, Lab, Formula, download } from './Labs'
import '@fontsource-variable/inter/index.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import 'katex/dist/katex.min.css'
import './style.css'

const pad = (n: number) => String(n).padStart(2, '0')
const chapter = (n: number) => Math.floor(n / 3)
const lessonNo = (n: number) => `${chapter(n) + 1}.${(n % 3) + 1}`
const nav = ['课程学习', '任务库', '术语表', '我的笔记']
const icons = [BookOpen, Boxes, BookMarked, NotebookPen]
const pages = ['lesson', 'tasks', 'terms', 'notes']
const lessonUrl = (i: number) => '#lesson/' + (i + 1)
function readUrl() {
  const [page, value] = location.hash.slice(1).split('/')
  return {
    page: Math.max(0, pages.indexOf(page)),
    id: Math.max(0, Math.min(lessons.length - 1, Number.isInteger(+value) ? +value - 1 : 0)),
  }
}
function useSaved<T>(key: string, initial: T) {
  const [value, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem('rc365:' + key) ?? 'null') ?? initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('rc365:' + key, JSON.stringify(value))
    } catch {
      document.querySelector('#storageError')?.removeAttribute('hidden')
    }
  }, [key, value])
  return [value, set] as const
}
function Github() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="github" aria-hidden>
      <path d="M12 .7C5.6.7.5 5.9.5 12.3c0 5.1 3.3 9.4 7.9 11 .58.1.79-.26.79-.57v-2.21c-3.2.69-3.87-1.38-3.87-1.38-.53-1.34-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.97.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.71 0-1.26.45-2.29 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.19-1.49 3.15-1.18 3.15-1.18.63 1.59.24 2.76.12 3.05.74.8 1.18 1.83 1.18 3.09 0 4.44-2.7 5.42-5.27 5.7.41.36.79 1.07.79 2.15v3.23c0 .32.21.68.8.57a11.55 11.55 0 0 0 7.8-11C23.5 5.9 18.4.7 12 .7Z" />
    </svg>
  )
}
function Sidebar({
  id,
  done,
  close,
  collapse,
}: {
  id: number
  done: number[]
  close: () => void
  collapse: () => void
}) {
  const [expanded, set] = useState([chapter(id)])
  useEffect(() => {
    set((old) => (old.includes(chapter(id)) ? old : [...old, chapter(id)]))
  }, [id])
  return (
    <aside>
      <div className="directory">
        <strong>课程目录</strong>
        <button onClick={collapse} title="收起目录">
          <PanelLeftClose />
        </button>
      </div>
      <div className="progress">
        <span>学习进度</span>
        <span>
          <b>{done.length}</b> / {lessons.length} 节
        </span>
      </div>
      <div className="meter">
        <div style={{ width: (done.length * 100) / lessons.length + '%' }} />
      </div>
      <div className="tree">
        {chapters.map((title, c) => {
          const show = expanded.includes(c)
          return (
            <div key={title} className={'chapter' + (chapter(id) === c ? ' current' : '')}>
              <button
                className="chapterName"
                aria-expanded={show}
                onClick={() => set(show ? expanded.filter((i) => i !== c) : [...expanded, c])}
              >
                <span>{[0, 1, 2].every((i) => done.includes(c * 3 + i)) ? <Check /> : pad(c + 1)}</span>
                {title}
                {c === 6 && <small className="rc-new">3D</small>}
                {show ? <ChevronDown /> : <ChevronRight />}
              </button>
              {show && (
                <div className="leaves">
                  {lessons.slice(c * 3, c * 3 + 3).map((l, n) => {
                    const i = c * 3 + n
                    return (
                      <a
                        key={l.title}
                        href={lessonUrl(i)}
                        onClick={close}
                        aria-current={id === i ? 'page' : undefined}
                      >
                        <i className={done.includes(i) ? 'done' : ''}>
                          {done.includes(i) ? <Check /> : null}
                        </i>
                        <span>{lessonNo(i)}</span>
                        {l.title}
                      </a>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="resources">
        <h4>学习资源</h4>
        <a href="https://robocasa.ai/" target="_blank" rel="noreferrer">
          <Globe />
          项目官网
          <ArrowUpRight />
        </a>
        <a href={paper} target="_blank" rel="noreferrer">
          <FileText />
          研究论文
          <ArrowUpRight />
        </a>
        <a
          href="https://robocasa.ai/docs/build/html/introduction/overview.html"
          target="_blank"
          rel="noreferrer"
        >
          <Library />
          官方文档
          <ArrowUpRight />
        </a>
      </div>
    </aside>
  )
}
function Text({ s }: { s: string }) {
  return <p>{s.split('**').map((t, i) => (i % 2 ? <strong key={i}>{t}</strong> : t))}</p>
}
function Quiz({ id }: { id: number }) {
  const [q, answers, correct, why] = lessons[id].quiz
  const [selected, set] = useState(-1)
  return (
    <section className="quiz">
      <h3>
        <CircleHelp />
        随堂测验
      </h3>
      <p>{q}</p>
      {answers.map((a, i) => (
        <button
          key={a}
          className={selected === i ? (i === correct ? 'correct' : 'wrong') : ''}
          onClick={() => set(i)}
        >
          <b>{'ABC'[i]}</b>
          {a}
          {i === selected && (i === correct ? <Check /> : <X />)}
        </button>
      ))}
      {selected >= 0 && (
        <p role="status">
          <strong>{selected === correct ? '回答正确。' : '再想一想。'}</strong>
          {why}
        </p>
      )}
    </section>
  )
}
function LessonPage({
  id,
  completed,
  bookmark,
  note,
  toggle,
  finish,
  edit,
}: {
  id: number
  completed: boolean
  bookmark: boolean
  note: boolean
  toggle: () => void
  finish: () => void
  edit: () => void
}) {
  const l = lessons[id]
  return (
    <>
      <div className="lessonMeta">
        <span className="eyebrow">第 {pad(chapter(id) + 1)} 章</span>
        <ChevronRight />
        {chapters[chapter(id)]}
        <i />
        <Clock3 />
        {l.minutes} 分钟
        <div className="actions">
          <button
            onClick={toggle}
            className={bookmark ? 'active' : ''}
            title={bookmark ? '取消收藏' : '收藏本节'}
          >
            <Bookmark fill={bookmark ? 'currentColor' : 'none'} />
            <span>{bookmark ? '已收藏' : '收藏'}</span>
          </button>
          <button onClick={edit} title="记笔记">
            <PencilLine />
            <span>{note ? '编辑笔记' : '记笔记'}</span>
          </button>
        </div>
      </div>
      <h1>{l.title}</h1>
      <p className="lead">{l.lead}</p>
      {id === 0 && (
        <>
          <Scene />
          <a className="rc-link" href="#lesson/19">
            <Boxes />
            动手实战 · 在 MuJoCo 中把罐头放进橱柜 <ArrowRight />
          </a>
        </>
      )}
      {id === 18 && <Replay />}
      <article>
        {l.blocks.map(([heading, body], i) => (
          <React.Fragment key={heading}>
            <h2>{heading}</h2>
            <Text s={body} />
            {!id && i === 0 && (
              <div className="stats">
                <a href="#tasks">
                  <Layers3 />
                  <div>
                    <b>365</b> 日常任务
                  </div>
                </a>
                <a href={lessonUrl(3)}>
                  <House />
                  <div>
                    <b>2,500</b> 预训练场景
                  </div>
                </a>
                <a href={lessonUrl(9)}>
                  <Database />
                  <div>
                    <b>2,200+</b> 小时示范
                  </div>
                </a>
              </div>
            )}
            {i === 1 && l.code && <CopyBlock name={l.code[0]} content={l.code[1]} />}
            {i === 1 &&
              l.math?.map(([expr, ex]) => (
                <section className="equation" key={expr}>
                  <Formula expr={expr} />
                  <Text s={ex} />
                </section>
              ))}
            {i === 1 && id > 0 && id < 18 && <Lab id={id} />}
            {id >= 18 && <Supplement id={id} block={i} />}
            {id === 12 && i === 2 && (
              <>
                <h2>复现多任务训练配方</h2>
                <p>
                  要从示例过渡到完整实验，请先按照官方策略实现文档配置 Diffusion Policy 仓库和 GPU
                  环境，下载 300 项人类预训练数据。以下命令从该策略仓库根目录运行。配置名中的 bs192
                  指批大小
                  192，任务参数指定训练数据混合。完整训练需要大量存储和显存，也可以直接使用官方检查点完成第
                  6 章的实验。
                </p>
                <CopyBlock
                  name="Shell · Diffusion Policy"
                  content={
                    'python train.py --config-name=train_diffusion_transformer_bs192 task=robocasa/pretrain_human300'
                  }
                />
              </>
            )}
          </React.Fragment>
        ))}
        {id === 0 && (
          <div className="hint">
            <Lightbulb />
            本页的 3D 厨房和抓取动作为教学示意。第 2 章将带你在本地运行 RoboCasa 仿真器。
          </div>
        )}
        <Quiz id={id} />
        <h2>参考资料</h2>
        <div className="refs">
          {l.refs.map(([name, url]) => (
            <a key={name} target="_blank" rel="noreferrer" href={url}>
              {name}
              <ExternalLink />
            </a>
          ))}
        </div>
      </article>
      <footer>
        {id > 0 && (
          <a className="secondary" href={lessonUrl(id - 1)}>
            <ChevronLeft />
            上一节
          </a>
        )}
        <button className={completed ? 'secondary' : 'primary'} onClick={finish}>
          <CheckCircle2 />
          {completed ? '已完成 · 撤销' : '标记为已完成'}
        </button>
        {id < lessons.length - 1 ? (
          <a className={completed ? 'primary' : 'secondary'} href={lessonUrl(id + 1)}>
            下一节 <ArrowRight />
          </a>
        ) : (
          <a className="secondary" href="#notes">
            复习笔记
            <ArrowRight />
          </a>
        )}
      </footer>
    </>
  )
}
const targetMap: Record<string, string> = {
  atomic_seen: '原子已见',
  composite_seen: '组合已见',
  composite_unseen: '组合未见',
}
const searchText = (s: string) => s.toLowerCase().replace(/\s/g, '')
const match = (s: string, q: string) => searchText(s).includes(searchText(q))
const allTasks = tasks.map((t) => ({
  ...t,
  zh: taskNames[t.name as keyof typeof taskNames],
  label: t.kind === 'atomic' ? '原子' : '组合',
  subset: targetMap[t.target] || '—',
}))
function Filter({
  value,
  set,
  placeholder,
}: {
  value: string
  set: (q: string) => void
  placeholder: string
}) {
  return (
    <label className="filter">
      <Search />
      <input
        type="search"
        value={value}
        aria-label={placeholder}
        placeholder={placeholder}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )
}
function LibraryPage({ glossary }: { glossary: boolean }) {
  const [q, set] = useState('')
  const [kind, change] = useState(0)
  const [group, filter] = useState('all')
  const [count, show] = useState(25)
  const filtered = allTasks.filter(
    (t) =>
      match([t.name, t.label, t.subset, ...t.zh].join('|'), q) &&
      (!kind || t.kind === ['', 'atomic', 'composite'][kind]) &&
      (group === 'all' ||
        (group === 'pretrain' ? t.pretrain : group === 'target' ? !!t.target : t.target === group)),
  )
  const list = terms.filter((t) => match(t.join(' '), q))
  return (
    <>
      <h1>{glossary ? '术语表' : '任务库'}</h1>
      <p className="lead">
        {glossary
          ? '查找中英文术语，点击词条回到相关课程。'
          : '浏览 65 个原子任务与 300 个组合任务，点击任务名查看官方实现。'}
      </p>
      <Filter
        value={q}
        set={set}
        placeholder={
          glossary ? '搜索中英文术语或释义' : '搜索中文名称、分类或代码，如「抽屉」或 OpenDrawer'
        }
      />
      {glossary ? (
        <div className="entries">
          {list.map(([n, e, d, i]) => (
            <a href={lessonUrl(i)} key={n}>
              <span>
                {lessonNo(i)} <ChevronRight />
              </span>
              <strong>{n}</strong> <small>{e}</small>
              <p>{d}</p>
            </a>
          ))}
          {list.length === 0 && <p>未找到术语，请尝试其他关键词。</p>}
        </div>
      ) : (
        <>
          <div className="choices filters">
            {['全部任务', '原子任务', '组合任务'].map((n, i) => (
              <button aria-pressed={kind === i} key={n} onClick={() => change(i)}>
                {n}
              </button>
            ))}
            <select value={group} aria-label="任务分组" onChange={(e) => filter(e.target.value)}>
              <option value="all">所有分组</option>
              <option value="pretrain">预训练 300</option>
              <option value="target">目标 50</option>
              {Object.entries(targetMap).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <p className="count">
            共 {filtered.length} 项 · 中文名称为课程简译。横线表示未列出，步数上限来自 v1.0.1
            数据注册表。
          </p>
          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  {['任务名称', '分类', '类型', '预训练', '目标分组', '步数上限'].map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, count).map((t) => (
                  <tr key={t.name}>
                    <td>
                      <a
                        href={source + 'environments/kitchen/' + t.path}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <span>
                          {t.zh[0]} <ArrowUpRight />
                          <small>{t.name}</small>
                        </span>
                      </a>
                      {t.name === 'PickPlaceCounterToCabinet' && (
                        <a className="rc-link" href="#lesson/19">
                          进入实战 <ArrowRight />
                        </a>
                      )}
                    </td>
                    <td>{t.zh[1]}</td>
                    <td>{t.label}</td>
                    <td>{t.pretrain ? '是' : '否'}</td>
                    <td>{t.subset}</td>
                    <td>{t.steps ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length > count && (
            <button className="secondary more" onClick={() => show(count + 50)}>
              显示更多 <ChevronDown />
            </button>
          )}
          {!filtered.length && <p>没有匹配的任务，请更换搜索词或分组。</p>}
        </>
      )}
    </>
  )
}
function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    d?.showModal()
    return () => d?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modalinside">
        <div className="modalheader">
          {title}
          <button onClick={close} aria-label="关闭">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
function SearchDialog({ close, notes }: { close: () => void; notes: Record<number, string> }) {
  const [q, set] = useState('')
  const results = lessons
    .map((l, i) => ({ ...l, i }))
    .filter((l) =>
      match(
        l.title +
          l.lead +
          chapters[chapter(l.i)] +
          l.blocks.flat().join(' ') +
          (notes[l.i] || '') +
          terms
            .filter((t) => t[3] === l.i)
            .flat()
            .join(' '),
        q,
      ),
    )
  return (
    <Modal title="搜索课程与笔记" close={close}>
      <div className="searchbox">
        <Search />
        <input
          placeholder="输入关键词，如 坐标、VLA、微调"
          autoFocus
          value={q}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results.length) {
              location.hash = lessonUrl(results[0].i)
              close()
            }
          }}
        />
      </div>
      <div className="results">
        {results.map((l) => (
          <a href={lessonUrl(l.i)} key={l.i} onClick={close}>
            <span>{lessonNo(l.i)}</span>
            {l.title}
            <ChevronRight />
          </a>
        ))}
        {!results.length && <p>未找到匹配的课程或笔记。</p>}
      </div>
    </Modal>
  )
}
function App() {
  const [route, go] = useState(readUrl)
  const { page } = route
  const [last, remember] = useSaved('last', 0)
  const id = page === 0 ? route.id : last
  const [notes, write] = useSaved<Record<number, string>>('notes', {})
  const [done, completed] = useSaved<number[]>('done', [])
  const [bookmarks, mark] = useSaved<number[]>('bookmarks', [])
  const [small, collapse] = useState(false),
    [drawer, show] = useState(false)
  const [dialog, open] = useState(-1)
  const close = () => open(-1)
  const [scrolled, scroll] = useState(false)
  useEffect(() => {
    const route = () => {
      go(readUrl())
      close()
      show(false)
      window.scrollTo(0, 0)
    }
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        open(-2)
      }
      if (e.key === 'Escape') show(false)
    }
    const handle = () => scroll(window.scrollY > 500)
    addEventListener('scroll', handle)
    addEventListener('hashchange', route)
    addEventListener('keydown', key)
    return () => {
      removeEventListener('scroll', handle)
      removeEventListener('hashchange', route)
      removeEventListener('keydown', key)
    }
  }, [])
  useEffect(() => {
    document.title = (page ? nav[page] : lessons[id].title) + ' · RoboCasa365'
    if (!page) remember(id)
  }, [id, page])
  const toggle = (a: number[]) => (a.includes(id) ? a.filter((i) => i !== id) : [...a, id])
  const noteIds = lessons.map((_, i) => i).filter((i) => notes[i]?.trim() || bookmarks.includes(i))
  const links = nav.map((n, i) => {
    const Icon = icons[i]
    return (
      <a
        key={n}
        onClick={() => show(false)}
        aria-current={page === i ? 'page' : undefined}
        href={i ? '#' + pages[i] : lessonUrl(id)}
      >
        <Icon />
        {n}
      </a>
    )
  })
  return (
    <div className={'app' + (small ? ' collapsed' : '') + (drawer ? ' drawer' : '')}>
      <header>
        <button className="menu" aria-label="打开菜单" onClick={() => show(!drawer)}>
          {drawer ? <X /> : <Menu />}
        </button>
        <a
          href={lessonUrl(0)}
          className="brand"
          onClick={() => {
            show(false)
            window.scrollTo(0, 0)
          }}
        >
          <img src="./mark.svg" alt="" />
          RoboCasa<b>365</b>
        </a>
        <nav>{links}</nav>
        <div className="rightNav">
          <button className="search" aria-label="搜索课程" onClick={() => open(-2)}>
            <Search />
            <span>搜索课程...</span>
            <kbd>⌘ K</kbd>
          </button>
          <a href={repo} target="_blank" rel="noreferrer" title="GitHub 课程仓库">
            <Github />
          </a>
        </div>
      </header>
      {drawer && <div className="overlay" onClick={() => show(false)} />}
      <div className="rail">
        <nav>{links}</nav>
        <Sidebar
          id={id}
          done={done}
          close={() => show(false)}
          collapse={() => {
            if (innerWidth <= 900) show(false)
            else collapse(true)
          }}
        />
      </div>
      <main>
        {small && (
          <button title="展开课程目录" className="reopen" onClick={() => collapse(false)}>
            <PanelLeftOpen />
          </button>
        )}
        <div className="content" key={page + '-' + id}>
          <p hidden id="storageError">
            浏览器限制了本地存储，刷新前请先导出笔记。
          </p>
          {page === 0 ? (
            <LessonPage
              id={id}
              completed={done.includes(id)}
              bookmark={bookmarks.includes(id)}
              note={!!notes[id]?.trim()}
              toggle={() => mark(toggle(bookmarks))}
              finish={() => completed(toggle(done))}
              edit={() => open(id)}
            />
          ) : page !== 3 ? (
            <LibraryPage glossary={page === 2} />
          ) : (
            <>
              <h1>我的笔记</h1>
              <p className="lead">笔记、收藏和进度保存在当前浏览器中。</p>
              <div className="choices">
                <button className="primary" onClick={() => open(id)}>
                  <PencilLine />
                  记录当前课程
                </button>
                {noteIds.length > 0 && (
                  <button
                    onClick={() =>
                      download(
                        'RoboCasa365-notes.md',
                        noteIds
                          .map(
                            (i) =>
                              '## ' + lessonNo(i) + ' ' + lessons[i].title + '\n\n' + (notes[i] || ''),
                          )
                          .join('\n\n'),
                      )
                    }
                  >
                    <Download />
                    导出 Markdown
                  </button>
                )}
              </div>
              <div className="entries">
                {noteIds.map((i) => (
                  <section key={i}>
                    <button title="编辑笔记" onClick={() => open(i)}>
                      <PencilLine />
                    </button>
                    <a href={lessonUrl(i)}>
                      {lessonNo(i)} {lessons[i].title}
                      <ChevronRight />
                    </a>
                    <button
                      title={bookmarks.includes(i) ? '取消收藏' : '收藏'}
                      className={bookmarks.includes(i) ? 'active' : ''}
                      onClick={() =>
                        mark(
                          bookmarks.includes(i) ? bookmarks.filter((k) => k !== i) : [...bookmarks, i],
                        )
                      }
                    >
                      <Bookmark />
                    </button>
                    <p>{notes[i] || '已收藏本节课程'}</p>
                  </section>
                ))}
                {!noteIds.length && (
                  <div className="empty">
                    <NotebookPen />
                    暂无笔记或收藏。学习时可随时点击右上角的「记笔记」。
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </main>
      {dialog === -2 && <SearchDialog close={close} notes={notes} />}
      {dialog >= 0 && (
        <Modal title={lessonNo(dialog) + ' ' + lessons[dialog].title} close={close}>
          <textarea
            autoFocus
            placeholder="写下你的理解、疑问或实验结果…"
            value={notes[dialog] ?? ''}
            onChange={(e) => write({ ...notes, [dialog]: e.target.value })}
          />
          <div className="save">
            自动保存在当前浏览器
            <button className="primary" onClick={close}>
              <Check />
              完成
            </button>
          </div>
        </Modal>
      )}
      {scrolled && !drawer && (
        <button
          className="toTop"
          title="返回顶部"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <ChevronUp />
        </button>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
