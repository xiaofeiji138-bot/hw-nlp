#!/bin/bash
set -eu
cd "$(dirname "$0")"
export PATH="$PATH:$HOME/.local/node/bin:/opt/homebrew/bin:/usr/local/bin"
port=${PORT:-7860}
[[ "$port" =~ ^[1-9][0-9]{0,4}$ && "$port" -le 65535 ]] || exit 1
url="http://127.0.0.1:$port/"
demo_ready() {
  curl -fsS --max-time 2 "${url}api/health" 2>/dev/null | grep -q '"reranker"'
}
if demo_ready; then
  open "$url"
  exit 0
fi
# 模型加载期间等待服务就绪，启动失败时随主进程退出。
server_pid=$$
(
  while kill -0 "$server_pid" 2>/dev/null; do
    if demo_ready; then
      open "$url"
      break
    fi
    sleep 1
  done
) &
echo "正在加载模型，完成后将自动打开网页。请保持本窗口打开，按 Control+C 停止服务。"
exec ./scripts/start.sh
