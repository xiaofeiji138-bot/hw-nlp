"""Bootstrap the Windows checkout and open the local demo after startup."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
import webbrowser

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))


def install(files, stamp, command):
    digest = hashlib.sha256(b"".join(Path(p).read_bytes() for p in files)).hexdigest()
    marker = Path(stamp)
    if marker.is_file() and marker.read_text(encoding="ascii") == digest:
        return
    subprocess.run(command, check=True)
    marker.write_text(digest, encoding="ascii")


def main():
    os.chdir(ROOT)
    parser = argparse.ArgumentParser()
    parser.add_argument("--setup-only", action="store_true", help="只安装依赖并构建网页")
    args = parser.parse_args()
    npm = shutil.which("npm.cmd")
    if not npm or not shutil.which("git"):
        raise SystemExit("请安装 Node.js 和 Git for Windows，然后重新打开启动文件。")
    port = int(os.getenv("PORT", "7860"))
    if not 1 <= port <= 65535:
        raise SystemExit("PORT 需在 1 到 65535 之间")
    url = f"http://127.0.0.1:{port}/"
    if not args.setup_only:
        try:
            with urllib.request.urlopen(url + "api/health", timeout=2) as response:
                if "reranker" in json.load(response):
                    webbrowser.open(url)
                    return
        except urllib.error.HTTPError:
            raise SystemExit(f"端口 {port} 已被占用，请换用其他 PORT。")
        except urllib.error.URLError:
            pass

    install(["requirements.txt"], Path(sys.prefix) / ".ortho-requirements",
            [sys.executable, "-m", "pip", "install", "-r", "requirements.txt"])
    install(["frontend/package.json", "frontend/package-lock.json"], "frontend/node_modules/.ortho-win",
            [npm, "--prefix", "frontend", "ci"])
    subprocess.run([npm, "--prefix", "frontend", "run", "build"], check=True)
    if args.setup_only:
        return
    from ortho.settings import INDEX
    if not INDEX.is_file():
        print("首次启动，下载数据并构建向量索引。请保持窗口打开。", flush=True)
        subprocess.run([sys.executable, "-m", "ortho.data"], check=True)
    import uvicorn
    print("正在加载模型，浏览器会在服务启动后打开。按 Ctrl+C 退出。", flush=True)

    class DemoServer(uvicorn.Server):
        async def startup(self, sockets=None):
            await super().startup(sockets=sockets)
            if self.started:
                webbrowser.open(url)

    DemoServer(uvicorn.Config("ortho.webapp:app", host="127.0.0.1", port=port)).run()


if __name__ == "__main__":
    main()
