const byId = (id) => document.getElementById(id);
const conversation = byId("conversation");
const initial = conversation.firstElementChild.cloneNode(true);
const question = byId("question");
const form = byId("form");
const send = byId("send");
const activity = byId("activity");
const fileInput = byId("notes");
const fileState = byId("file-state");
const remove = byId("remove");
const newChat = byId("new");
const examples = document.querySelectorAll(".example");
const hint = activity.textContent;
let history = [];
let notes = "";
let fileVersion = 0;

function entry(label, text, kind) {
  conversation.querySelector(".welcome")?.remove();
  const article = document.createElement("article");
  article.className = "entry " + kind;
  const title = document.createElement("h2");
  title.textContent = label;
  const body = document.createElement("p");
  body.textContent = text;
  article.append(title, body);
  conversation.append(article);
  return article;
}

function finishEntry(article, { status, citations, prompt_tokens: tokens }) {
  article.querySelector("h2").textContent = status === "urgent" ? "就医提示" : "骨科问答";
  article.className = "entry " + status;
  for (const citation of citations) {
    const details = document.createElement("details");
    details.className = "source";
    const summary = document.createElement("summary");
    summary.textContent = citation.id + " · " + citation.title;
    const evidence = document.createElement("p");
    evidence.textContent = citation.text;
    const link = document.createElement("a");
    link.href = citation.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "查看原文 · " + citation.publisher;
    details.append(summary, evidence, link);
    article.append(details);
  }
  if (tokens) {
    const count = document.createElement("div");
    count.className = "meta";
    count.textContent = "模型输入 " + tokens.toLocaleString() + " tokens";
    article.append(count);
  }
  article.removeAttribute("aria-busy");
  article.scrollIntoView({ block: "nearest" });
}

async function readChatStream(response, onProgress, onDelta) {
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new Error(typeof result?.detail === "string" ? result.detail : "问答服务未能返回结果，请重试。");
  }
  if (!response.body || !response.headers.get("content-type")?.startsWith("application/x-ndjson")) {
    throw new Error("问答服务未能打开回答流，请重试。");
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) throw new Error("回答传输中断，请重试。");
      buffer += value;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (!line) continue;
        const message = JSON.parse(line);
        switch (message.type) {
          case "progress": onProgress(message.message); break;
          case "delta": onDelta(message.text); break;
          case "done": return message;
          case "error": throw new Error(message.message);
        }
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

function clearNotes() {
  fileVersion += 1;
  notes = "";
  fileInput.value = "";
  fileState.textContent = "选填 · 与当前问题一起处理";
  remove.hidden = true;
}

fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  clearNotes();
  const version = fileVersion;
  if (!file) return;
  if (file.size > 640000) {
    fileState.textContent = "文件过长，请缩短后重试。";
    return;
  }
  try {
    const content = await file.text();
    if (version !== fileVersion) return;
    if (content.length > 160000) {
      fileState.textContent = "文件超过 160,000 字符。";
      return;
    }
    notes = content;
    fileState.textContent = file.name + " · " + notes.length.toLocaleString() + " 字符";
    remove.hidden = false;
  } catch {
    fileState.textContent = "无法读取这个文件。";
  }
});
remove.addEventListener("click", clearNotes);
newChat.addEventListener("click", () => {
  history = [];
  question.value = "";
  clearNotes();
  conversation.replaceChildren(initial.cloneNode(true));
  activity.textContent = hint;
  question.focus();
});
examples.forEach((button) => {
  button.addEventListener("click", () => {
    question.value = button.textContent.trim();
    form.requestSubmit();
  });
});
question.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (!send.disabled) form.requestSubmit();
  }
});
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = question.value.trim();
  if (!text || send.disabled) return;
  const usedNotes = notes;
  const pending = entry("你", text, "user");
  question.value = "";
  send.disabled = newChat.disabled = true;
  examples.forEach((button) => { button.disabled = true; });
  activity.textContent = "正在检索并核对资料…";
  let article;
  try {
    const response = await fetch("/api/chat/stream", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ history, question: text, notes: usedNotes }),
    });
    const result = await readChatStream(response, (message) => {
      activity.textContent = message;
    }, (chunk) => {
      if (!article) {
        article = entry("骨科问答", "", "streaming");
        article.setAttribute("aria-busy", "true");
        activity.textContent = "正在输出回答…";
        article.scrollIntoView({ block: "nearest" });
      }
      article.querySelector("p").append(chunk);
    });
    if (!article) throw new Error("问答服务返回了空回答，请重试。");
    finishEntry(article, result);
    const answer = article.querySelector("p").textContent;
    history = [...history, { role: "user", content: text }, { role: "assistant", content: answer }].slice(-100);
    activity.textContent = hint;
  } catch (error) {
    pending.remove();
    article?.remove();
    if (!conversation.childElementCount) conversation.append(initial.cloneNode(true));
    if (error instanceof TypeError) {
      activity.textContent = article ? "回答传输中断，请重试。" : "无法连接本机问答服务，请确认服务已启动。";
    } else {
      activity.textContent = error.message;
    }
    if (!question.value) question.value = text;
  } finally {
    send.disabled = newChat.disabled = false;
    examples.forEach((button) => { button.disabled = false; });
    question.focus({ preventScroll: true });
  }
});

byId("launch-message").hidden = true;
byId("app").hidden = false;
