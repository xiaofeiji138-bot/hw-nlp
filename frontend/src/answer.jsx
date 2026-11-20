import { useLayoutEffect, useRef, useState } from "react"
import { BoneLoading } from "./anatomy"
import { sectionId, sectionNames } from "./chat"

function paragraphs(blocks, key) {
  const result = []
  for (const block of blocks) {
    if (block.section !== key || !block.text.trim()) continue
    const last = result.at(-1)
    if (last && last.citation === block.citation) last.text += block.text
    else result.push({ ...block })
  }
  return result
}

function sourceId(turnId, number) {
  return `source-${turnId}-${number}`
}

function Sources({ turn, active }) {
  if (!turn.citations.length) return null
  return (
    <aside className="sources" aria-label="本轮引用来源">
      <h3>参考来源</h3>
      <ol>
        {turn.citations.map((citation, index) => {
          const number = index + 1
          return (
            <li key={citation.id} id={sourceId(turn.id, number)} tabIndex={-1}
              className={active?.number === number ? "source-card is-highlighted" : "source-card"}>
              <div className="source-label flex items-baseline gap-2">
                <span className="citation-number">{number}</span><span>{citation.publisher}</span>
              </div>
              <a href={citation.url} target="_blank" rel="noreferrer">{citation.title}<span aria-hidden="true"> ↗</span></a>
              <details>
                <summary>查看证据摘录</summary>
                <p>{citation.text}</p>
              </details>
            </li>
          )
        })}
      </ol>
    </aside>
  )
}

function Confidence({ turn }) {
  const publishers = [...new Set(turn.citations.map((source) => source.publisher))]
  const urgent = turn.status === "urgent"
  const hasModelKnowledge = turn.blocks.some((block) => block.section === "knowledge")
  const sourceLabel = publishers.length
    ? `依据 ${publishers.join("、")} 资料${hasModelKnowledge ? " · 含模型补充" : ""}`
    : hasModelKnowledge ? "模型知识 · 本地知识库无引文" : "证据不足 · 仅供参考"
  return (
    <p className={urgent ? "confidence is-urgent" : "confidence"}>
      <span aria-hidden="true">{urgent ? "!" : publishers.length ? "✓" : "–"}</span>
      {urgent ? "就医提示 · 请及时就医" : sourceLabel}
    </p>
  )
}

export function Answer({ turn }) {
  const frame = useRef(null)
  const [active, setActive] = useState(null)
  const [link, setLink] = useState(null)

  // Draw in the frame's coordinate space so connectors follow wrapping and resizing.
  useLayoutEffect(() => {
    if (!active || !frame.current) return
    const origin = active.marker
    const target = document.getElementById(sourceId(turn.id, active.number))
    if (!target) return
    const host = frame.current
    function measure() {
      const start = origin.getBoundingClientRect()
      const end = target.getBoundingClientRect()
      const parent = host.getBoundingClientRect()
      const x1 = start.right - parent.left + 4
      const y1 = start.top + start.height / 2 - parent.top
      const x2 = end.left - parent.left - 3
      const y2 = end.top + 19 - parent.top
      const bodyEdge = origin.closest(".answer-body").getBoundingClientRect().right - parent.left
      const startBend = Math.max(x1, bodyEdge + 2)
      const mid = (startBend + x2) / 2
      // Run past the end of the paragraph first. The bend stays in the column gutter.
      setLink(x2 > startBend
        ? { d: `M ${x1} ${y1} H ${startBend} C ${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`, x1, y1, x2, y2 }
        : null)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(host)
    observer.observe(target)
    window.addEventListener("resize", measure)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [active, turn.id, turn.blocks])

  if (turn.status === "loading") return <BoneLoading message={turn.message} />

  const final = turn.complete
  const sections = Object.entries(sectionNames)
  const details = []
  if (typeof turn.rerank === "boolean") details.push(`二次重排${turn.rerank ? "开" : "关"}`)
  if (turn.promptTokens > 0) details.push(`模型输入 ${turn.promptTokens.toLocaleString()} tokens`)
  return (
    <div className={`answer-frame editor-grid ${turn.citations.length ? "" : "without-sources"}`} ref={frame}>
      <article className={`entry answer-body ${final ? turn.status : "streaming"}`}
        aria-busy={!final} aria-label="骨科问答">
        <Confidence turn={turn} />
        {sections.map(([key, label]) => {
          const content = paragraphs(turn.blocks, key)
          if (!content.length) return null
          return (
            <section key={key} className="answer-section" id={sectionId(turn.id, key)}>
              <h3>{label}</h3>
              {content.map((block, index) => (
                <p key={index}>
                  {block.text.trim()}
                  {block.citation && (
                    <sup>
                      <a className="footnote" href={`#${sourceId(turn.id, block.citation)}`}
                        aria-label={`查看引用 ${block.citation}`}
                        onMouseEnter={(event) => setActive({ marker: event.currentTarget, number: block.citation })}
                        onMouseLeave={(event) => { if (document.activeElement !== event.currentTarget) setActive(null) }}
                        onFocus={(event) => setActive({ marker: event.currentTarget, number: block.citation })}
                        onBlur={() => setActive(null)}
                        onClick={(event) => {
                          event.preventDefault()
                          document.getElementById(sourceId(turn.id, block.citation))?.focus()
                        }}>
                        [{block.citation}]
                      </a>
                    </sup>
                  )}
                </p>
              ))}
            </section>
          )
        })}
        {final && details.length > 0 && <p className="token-count">{details.join(" · ")}</p>}
      </article>
      <Sources turn={turn} active={active} />
      {active && link && (
        <svg className="citation-connector" aria-hidden="true" key={active.number}>
          <path d={link.d} pathLength="1" />
          <circle className="connector-start" cx={link.x1} cy={link.y1} r="2.5" />
          <circle className="connector-end" cx={link.x2} cy={link.y2} r="4" />
        </svg>
      )}
    </div>
  )
}
