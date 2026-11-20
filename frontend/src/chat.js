export async function readChat(body, onEvent) {
  const response = await fetch("/api/chat/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    const result = await response.json().catch(() => null)
    throw new Error(typeof result?.detail === "string" ? result.detail : "问答服务未能返回结果，请重试。")
  }
  if (!response.body || !response.headers.get("content-type")?.startsWith("application/x-ndjson")) {
    throw new Error("问答服务未能打开回答流，请重试。")
  }

  // A network chunk may contain either part of a line or several NDJSON lines.
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ""
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) throw new Error("回答传输中断，请重试。")
      buffer += value
      const lines = buffer.split("\n")
      buffer = lines.pop()
      for (const line of lines) {
        if (!line) continue
        const event = JSON.parse(line)
        if (event.type === "error") throw new Error(event.message)
        onEvent(event)
        if (event.type === "done") return
      }
    }
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

export const sectionNames = {
  cause: "病因",
  symptoms: "症状",
  care: "诊疗建议",
  rehab: "康复",
  evidence: "资料要点",
  knowledge: "模型知识",
}

export const sectionId = (turnId, section) => `section-${turnId}-${section}`
