import { useEffect, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import { AnatomyMark, AtlasBackground, AtlasPlate } from "./anatomy"
import { Answer } from "./answer"
import { readChat, sectionId, sectionNames } from "./chat"
import "./style.css"

const examples = [
  ["运动与康复", "膝骨关节炎有哪些低冲击活动？"],
  ["影像检查", "普通 X 光能直接看到半月板损伤吗？"],
  ["骨密度", "骨密度检查一般测哪里？"],
  ["腰椎", "腰椎间盘突出为什么会引起腿痛？"],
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
              if (text.length > 160000) throw new Error("文件超过 160,000 字符。")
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

function Intro({ onQuestion, compact, busy }) {
  return (
    <div className={`intro editor-grid ${compact ? "compact" : ""}`}>
      <div className="intro-copy">
        {!compact && <>
          <h1>骨科问答</h1>
          <p className="lede">从临床问题读到证据。查阅常见损伤、影像检查与康复资料。</p>
        </>}
        <section className="question-index" aria-labelledby="example-title">
          <h2 id="example-title">{compact ? "常见问题" : "从临床问题开始"}</h2>
          <ul>
            {examples.map(([topic, question]) => (
              <li key={question}>
                <button type="button" aria-label={question} disabled={busy} onClick={() => onQuestion(question)}>
                  <span className="example-topic">{topic}</span>
                  <span>{question}</span>
                  <span className="question-arrow" aria-hidden="true">↗</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
      {!compact && (
        <aside className="intro-rail" aria-label="引用说明">
          <AtlasPlate />
          <h2>参考来源</h2>
          <p>提问后，正文脚注会指向对应的来源与证据摘录。</p>
        </aside>
      )}
    </div>
  )
}

function App() {
  const [turns, setTurns] = useState([])
  const [draft, setDraft] = useState("")
  const [note, setNote] = useState(null)
  const [notesVersion, setNotesVersion] = useState(0)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState("")
  const [rerank, setRerank] = useState(() => {
    try { return localStorage.getItem("ortho-rerank") !== "off" } catch { return true }
  })
  const history = useRef([])
  const sequence = useRef(0)
  const sending = useRef(false)
  const input = useRef(null)

  const latest = turns.at(-1)
  useEffect(() => {
    if (latest?.id) document.getElementById(`turn-${latest.id}`)?.scrollIntoView({ block: "start" })
  }, [latest?.id])

  function toggleRerank() {
    const next = !rerank
    setRerank(next)
    try { localStorage.setItem("ortho-rerank", next ? "on" : "off") } catch {}
  }

  async function send(text) {
    const question = text.trim()
    if (!question || sending.current) return
    const id = ++sequence.current
    sending.current = true
    setBusy(true)
    setFailure("")
    setDraft("")
    setTurns((current) => [...current, {
      id, question, status: "loading", message: "正在检索并核对资料…",
      blocks: [], citations: [], promptTokens: 0,
    }])

    const update = (transform) => setTurns((current) => current.map((turn) => turn.id === id ? transform(turn) : turn))
    let assembled = ""
    try {
      await readChat({ question, history: history.current, notes: note?.text || "", rerank }, (event) => {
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
        if (event.type === "done") update((turn) => ({ ...turn, complete: true }))
      })
      if (!assembled) throw new Error("问答服务返回了空回答，请重试。")
      history.current = [...history.current, { role: "user", content: question },
        { role: "assistant", content: assembled }].slice(-100)
    } catch (error) {
      setTurns((current) => current.filter((turn) => turn.id !== id))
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

  function reset() {
    history.current = []
    setTurns([])
    setDraft("")
    setNote(null)
    setNotesVersion((value) => value + 1)
    setFailure("")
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
          <ChapterNav turn={latest} />
          <Notes key={notesVersion} note={note} onChange={setNote} />
          <div className="model-info">本地推理 <span>Qwen3.5-9B</span></div>
        </aside>

        <main className="min-w-0">
          <Intro compact={turns.length > 0} onQuestion={send} busy={busy} />
          <div className="dialogue" aria-label="对话记录">
            {turns.map((turn) => (
              <section className="turn" id={`turn-${turn.id}`} aria-labelledby={`question-${turn.id}`} key={turn.id}>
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
        </main>
      </div>
    </>
  )
}

createRoot(document.getElementById("root")).render(<App />)
