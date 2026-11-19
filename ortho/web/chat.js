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

function entry(label, text, kind, citations = [], tokens = 0) {
  conversation.querySelector(".welcome")?.remove();
  const article = document.createElement("article");
  article.className = "entry " + kind;
  const title = document.createElement("h2");
  title.textContent = label;
  const body = document.createElement("p");
  body.textContent = text;
  article.append(title, body);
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
  conversation.append(article);
  return article;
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
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ history, question: text, notes: usedNotes }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) {
      throw new Error(typeof result?.detail === "string" ? result.detail : "问答服务未能返回结果，请重试。");
    }
    const label = result.status === "urgent" ? "就医提示" : "骨科问答";
    const article = entry(label, result.answer, result.status, result.citations, result.prompt_tokens);
    history = [...history, { role: "user", content: text }, { role: "assistant", content: result.answer }].slice(-100);
    article.scrollIntoView({ block: "nearest" });
    activity.textContent = hint;
  } catch (error) {
    pending.remove();
    if (!conversation.childElementCount) conversation.append(initial.cloneNode(true));
    activity.textContent = error instanceof TypeError ? "无法连接本机问答服务，请确认服务已启动。" : error.message;
    if (!question.value) question.value = text;
  } finally {
    send.disabled = newChat.disabled = false;
    examples.forEach((button) => { button.disabled = false; });
    question.focus({ preventScroll: true });
  }
});

byId("launch-message").hidden = true;
byId("app").hidden = false;
