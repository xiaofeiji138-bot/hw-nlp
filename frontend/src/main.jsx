import { useEffect, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import { AnatomyMark, AtlasBackground, AtlasBoard } from "./anatomy"
import { Answer } from "./answer"
import { readChat, sectionId, sectionNames } from "./chat"
import { loadHistory, saveHistoryTurn } from "./history"
import { SkeletonAtlas } from "./skeleton-atlas"
import "./style.css"

const examples = [
  ["运动与康复", "膝骨关节炎有哪些低冲击活动？", "knee"],
  ["影像检查", "普通 X 光能直接看到半月板损伤吗？", "meniscus"],
  ["骨密度", "骨密度检查一般测哪里？", "density"],
  ["腰椎", "腰椎间盘突出为什么会引起腿痛？", "spine"],
]

function savePreference(key, value) {
  document.documentElement.dataset[key] = value
  try { localStorage.setItem(`ortho-${key}`, value) } catch {}
}

function Toolbar({ rerank, onToggleRerank }) {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === "dark")
  const [paused, setPaused] = useState(document.documentElement.dataset.motion === "paused")
  return (
    <header className="masthead">
      <div className="masthead-inner flex items-center justify-between gap-3">
        <a className="wordmark flex items-center gap-2" href="/">
          <span className="wordmark-icon" aria-hidden="true">+</span>骨科问答
        </a>
        <div className="toolbar flex items-center gap-2">
          <button className="tool-button" type="button" role="switch" aria-checked={rerank}
            aria-label="二次重排" onClick={onToggleRerank}>
            二次重排<span aria-hidden="true"> · {rerank ? "开" : "关"}</span>
          </button>
          <button className="tool-button motion-control" type="button" aria-pressed={paused}
            onClick={() => {
              setPaused(!paused)
              savePreference("motion", paused ? "play" : "paused")
            }}>
            {paused ? "播放背景" : "暂停背景"}
          </button>
          <button className="tool-button theme-control" type="button"
            aria-label={dark ? "切换浅色主题" : "切换 X 光深色主题"}
            onClick={() => {
              setDark(!dark)
              savePreference("theme", dark ? "light" : "dark")
            }}>
            {dark ? "浅色主题" : "X 光深色"}
          </button>
        </div>
      </div>
    </header>
  )
}

function ChapterNav({ turn }) {
  const [current, setCurrent] = useState(null)
  const available = [...new Set(turn?.blocks.filter((block) => block.text).map((block) => block.section))]
  const keys = Object.keys(sectionNames).filter((key) =>
    available.includes(key) || (key !== "evidence" && key !== "knowledge"))

  useEffect(() => {
    if (!turn?.id) return
    const headings = Object.keys(sectionNames)
      .map((key) => document.getElementById(sectionId(turn.id, key))).filter(Boolean)
    const onScroll = () => {
      const latest = [...headings].reverse().find((node) => node.getBoundingClientRect().top < 170)
      setCurrent(latest?.id ?? headings[0]?.id ?? null)
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [turn?.id, available.join(",")])

  return (
    <nav className="chapter-nav" aria-label="答案章节">
      <h2>答案章节</h2>
      <div className="chapter-track flex items-stretch">
        <AnatomyMark />
        <ul>
          {keys.map((key) => {
            const id = sectionId(turn?.id, key)
            return (
              <li key={key}>
                {available.includes(key)
                  ? <a href={`#${id}`} aria-current={current === id ? "location" : undefined}>{sectionNames[key]}</a>
                  : <span className="chapter-unavailable">{sectionNames[key]}</span>}
              </li>
            )
          })}
        </ul>
      </div>
    </nav>
  )
}

function Notes({ note, onChange }) {
  const [error, setError] = useState("")
  const revision = useRef(0)
  return (
    <section className="notes-panel" aria-labelledby="notes-title">
      <h2 id="notes-title">参考笔记</h2>
      <label className="upload">
        <span aria-hidden="true">↥</span>
        {note ? "更换笔记" : "上传 TXT / Markdown"}
        <input className="sr-only" aria-label="上传参考笔记" type="file" accept=".txt,.md,text/plain,text/markdown"
          onChange={async (event) => {
            const current = ++revision.current
            const file = event.target.files[0]
            event.target.value = ""
            if (!file) return
            setError("")
            try {
              if (file.size > 640000) throw new Error("文件过长，请缩短后重试。")
              const text = await file.text()
              if (Array.from(text).length > 160000) throw new Error("文件超过 160,000 字符。")
              if (current === revision.current) onChange({ name: file.name, text })
            } catch (error) {
              if (current === revision.current) setError(error.message || "无法读取笔记。")
            }
          }} />
      </label>
      {note && <div className="note-file" role="status">{note.name}
        <button type="button" onClick={() => { ++revision.current; onChange(null); setError("") }}>移除笔记</button>
      </div>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </section>
  )
}

function QuestionHistory({ turns, selected, busy, error, onOpen }) {
  return (
    <section className="history-panel col-span-full" aria-labelledby="history-title">
      <h2 id="history-title">历史问题</h2>
      {turns.length > 0 ? (
        <ul className="history-list">
          {[...turns].reverse().map((turn) => (
            <li key={turn.id}>
              <button type="button" disabled={busy} title={turn.question}
                aria-current={turn.id === selected ? "true" : undefined} onClick={() => onOpen(turn)}>
                {turn.question}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="history-empty">暂无记录</p>}
      {error && <p role="status" className="history-empty">{error}</p>}
    </section>
  )
}

function chronological(left, right) {
  return left.askedAt - right.askedAt || left.id.localeCompare(right.id)
}

function Intro({ onQuestion, compact, busy }) {
  const [figure, setFigure] = useState("knee")
  return (
    <div className={`intro ${compact ? "editor-grid compact" : "atlas-spread"}`}>
      <div className="intro-copy">
        {!compact && <>
          <p className="kicker" aria-hidden="true"><span>N° 01</span>循证骨科图谱</p>
          <h1>骨科问答</h1>
          <p className="lede">从临床问题读到证据。查阅常见损伤、影像检查与康复资料。</p>
        </>}
        <section className="question-index" aria-labelledby="example-title">
          <h2 id="example-title">{compact ? "常见问题" : "从临床问题开始"}</h2>
          <ul>
            {examples.map(([topic, question, id], index) => (
              <li key={question}>
                <button type="button" aria-label={question} disabled={busy} data-figure={id}
                  className={!compact && figure === id ? "is-linked" : undefined}
                  onMouseEnter={() => setFigure(id)} onFocus={() => setFigure(id)}
                  onClick={() => onQuestion(question)}>
                  <span className="example-index" aria-hidden="true">0{index + 1}</span>
                  <span className="example-topic">{topic}</span>
                  <span>{question}</span>
                  <span className="question-arrow" aria-hidden="true">↗</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {!compact && <AtlasBoard active={figure} />}
    </div>
  )
}

function App() {
  const [savedTurns, setSavedTurns] = useState([])
  const [pending, setPending] = useState(null)
  const [conversation, setConversation] = useState(null)
  const [scrollTarget, setScrollTarget] = useState(null)
  const [historyError, setHistoryError] = useState("")
  const [draft, setDraft] = useState("")
  const [note, setNote] = useState(null)
  const [notesVersion, setNotesVersion] = useState(0)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState("")
  const [rerank, setRerank] = useState(() => {
    try { return localStorage.getItem("ortho-rerank") !== "off" } catch { return true }
  })
  const sending = useRef(false)
  const input = useRef(null)

  const completed = savedTurns.filter((turn) => turn.conversation === conversation)
  const turns = pending ? [...completed, pending] : completed
  const selected = turns.find((turn) => turn.id === scrollTarget?.id) ?? turns.at(-1)

  useEffect(() => {
    loadHistory().then((loaded) => {
      // Merge with turns received while the original read was in flight.
      setSavedTurns((current) => {
        const byId = new Map([...loaded, ...current].map((turn) => [turn.id, turn]))
        return [...byId.values()].sort(chronological)
      })
    }).catch(() => setHistoryError("无法读取浏览器历史"))
  }, [])

  useEffect(() => {
    if (!scrollTarget) return
    const element = document.getElementById(`turn-${scrollTarget.id}`)
    element?.scrollIntoView({ block: "start" })
    if (scrollTarget.focus) element?.focus({ preventScroll: true })
  }, [scrollTarget])

  function toggleRerank() {
    const next = !rerank
    setRerank(next)
    try { localStorage.setItem("ortho-rerank", next ? "on" : "off") } catch {}
  }

  async function send(text) {
    const question = text.trim()
    if (!question || sending.current) return
    const id = crypto.randomUUID()
    const session = conversation ?? id
    const history = completed.slice(-50).flatMap((turn) => [
      { role: "user", content: turn.question },
      { role: "assistant", content: turn.blocks.map((block) => block.text).join("") },
    ])
    sending.current = true
    setBusy(true)
    setFailure("")
    setDraft("")
    setConversation(session)
    setScrollTarget({ id })
    let turn = {
      id, question, conversation: session, askedAt: Date.now(), status: "loading", message: "正在检索并核对资料…",
      blocks: [], citations: [], promptTokens: 0,
    }
    setPending(turn)

    const update = (transform) => {
      turn = transform(turn)
      setPending(turn)
    }
    let assembled = ""
    try {
      await readChat({ question, history, notes: note?.text || "", rerank }, (event) => {
        if (event.type === "progress") update((turn) => ({ ...turn, message: event.message }))
        if (event.type === "outline") update((turn) => ({
          ...turn, status: event.status, citations: event.citations, promptTokens: event.prompt_tokens,
          rerank: event.rerank,
          blocks: event.blocks.map((block) => ({ ...block, text: "" })),
        }))
        if (event.type === "delta") {
          assembled += event.text
          update((turn) => ({
            ...turn,
            blocks: turn.blocks.map((block, index) => index === event.block
              ? { ...block, text: block.text + event.text } : block),
          }))
        }
      })
      if (!assembled || turn.status === "loading") throw new Error("问答服务返回了空回答，请重试。")
      const finished = { ...turn, complete: true }
      try {
        await saveHistoryTurn(finished)
      } catch {
        setHistoryError("有答复未能保存到浏览器")
      }
      setSavedTurns((current) => [...current.filter((item) => item.id !== id), finished].sort(chronological))
      setPending(null)
    } catch (error) {
      setPending(null)
      setDraft((current) => current || question)
      setFailure(error instanceof TypeError
        ? (assembled ? "回答传输中断，请重试。" : "无法连接本机问答服务，请确认服务已启动。")
        : error.message)
    } finally {
      sending.current = false
      setBusy(false)
      input.current?.focus({ preventScroll: true })
    }
  }

  function openConversation(id, target) {
    if (sending.current) return
    if (id === null || id !== conversation) {
      setDraft("")
      setNote(null)
      setNotesVersion((value) => value + 1)
      setFailure("")
    }
    setConversation(id)
    setScrollTarget(target)
  }

  function reset() {
    openConversation(null, null)
    window.scrollTo({ top: 0 })
    input.current?.focus({ preventScroll: true })
  }

  return (
    <>
      <AtlasBackground />
      <Toolbar rerank={rerank} onToggleRerank={toggleRerank} />
      <div className="workspace">
        <aside className="sidebar">
          <button type="button" className="new-dialog flex items-center gap-2" disabled={busy} onClick={reset}>
            <span aria-hidden="true">+</span> 新建对话
          </button>
          <ChapterNav turn={selected} />
          <Notes key={notesVersion} note={note} onChange={setNote} />
          <a href="#skeleton-atlas" className="skeleton-jump col-span-full">查看人体骨骼图谱</a>
          <QuestionHistory turns={savedTurns} selected={selected?.id} busy={busy} error={historyError}
            onOpen={(turn) => openConversation(turn.conversation, { id: turn.id, focus: true })} />
          <div className="model-info">本地推理 <span>Qwen3.5-9B</span></div>
        </aside>

        <main className="min-w-0">
          <div>
            <Intro compact={turns.length > 0} onQuestion={send} busy={busy} />
            <div className="dialogue" aria-label="对话记录">
              {turns.map((turn) => (
                <section className="turn" id={`turn-${turn.id}`} aria-labelledby={`question-${turn.id}`} key={turn.id} tabIndex={-1}>
                  <div className="query">
                    <p>问题</p>
                    <h2 id={`question-${turn.id}`}>{turn.question}</h2>
                  </div>
                  <Answer turn={turn} />
                </section>
              ))}
            </div>
            <div className="composer-wrap">
              <form className="composer" onSubmit={(event) => { event.preventDefault(); send(draft) }}>
                <label className="sr-only" htmlFor="question">输入骨科问题</label>
                <textarea id="question" placeholder="输入骨科问题…" rows={2}
                  maxLength={12000} ref={input} value={draft} onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault()
                      send(draft)
                    }
                  }} />
                <div className="composer-footer flex items-center justify-between gap-3">
                  {failure ? <span className="field-error" role="alert">{failure}</span>
                    : <span className="keyboard-hint">{busy ? "正在处理本轮问题…" : "Enter 发送 · Shift + Enter 换行"}</span>}
                  <button type="submit" className="send-button" disabled={busy}>发送 <span aria-hidden="true">↑</span></button>
                </div>
              </form>
              <p className="disclaimer">用于骨科科普。个人病情请咨询医生。</p>
            </div>
          </div>
          <SkeletonAtlas />
        </main>
      </div>
    </>
  )
}

createRoot(document.getElementById("root")).render(<App />)
