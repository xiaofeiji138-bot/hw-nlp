# 骨科问答

基于本地 Qwen3-Embedding-0.6B、Qwen3-Reranker-0.6B 和 Qwen3.5-9B 的中文骨科健康科普系统。支持多轮追问、长笔记、可展开的原文引用及无法可靠作答时的拒答。

**课程提交**　SX2616046 · 蒋欣烨 · 方向 01 NLP

[实验报告](submissions/SX2616046-蒋欣烨-01-NLP.md) · [作业要求](docs/assignment.md) · [Demo 截图](docs/demo.png)

## 运行环境

- 支持 Apple 芯片 Mac（MLX）和 Windows x64（PyTorch）。需要 Python 3.12、Node.js 22.12+ 和 Git。报告中的实验使用 Apple M5 和 16 GB 内存。
- 首次运行需下载 CMB-Exam、模型文件（Mac 约 7 GB，Windows 约 21 GB）和前端 npm 依赖。前端资源由本机编译和提供。之后可在本机离线运行。
- Demo 使用 FastAPI。已完成的问答保存在当前浏览器的 IndexedDB。适用范围为课程科普演示，个体诊断和治疗请咨询医生。

## Windows 安装与启动

1. 安装 64 位 Python 3.12（包含 Python Launcher）、Node.js 22 LTS 和 Git for Windows。建议预留 35 GB 磁盘空间和 32 GB 以上系统内存。CPU 全量建库和生成可能较慢，长笔记需要额外内存。
2. 下载并解压完整仓库，或用 Git 克隆。双击根目录的 **`启动骨科问答.bat`**。首次运行会创建虚拟环境、安装依赖、构建网页、下载 CMB 和模型、生成向量库。需要能访问 PyPI、npm、GitHub 和 Hugging Face。
3. 等待浏览器自动打开 [本机问答](http://127.0.0.1:7860/)。使用期间保持终端窗口打开，按 Ctrl+C 停止。后续仍双击同一个文件。服务运行时，也可直接双击 `index.html` 进入。

Windows 使用固定版本的 [Qwen3.5-9B 文本生成模型](https://huggingface.co/docs/transformers/model_doc/qwen3_5)、Qwen3-Embedding-0.6B 和 Qwen3-Reranker-0.6B，单独构建 `data/ortho-qwen3-torch.sqlite`。CPU 模式下生成模型采用 BF16，两个 0.6B 模型采用 FP32。CUDA 模式优先采用 BF16，不支持时使用 FP16。既有 MLX 量化实验的数据和耗时不能代表 Windows 实测。可选的 MLX QLoRA 训练只适用于 Mac。

默认在 PyTorch 可用 CUDA 且空闲显存至少 22 GiB 时使用 GPU，否则使用 CPU。需要 GPU 加速时，在项目的虚拟环境中安装与驱动匹配的 [CUDA 版 PyTorch](https://pytorch.org/get-started/locally/)（保留 requirements.txt 的 torch 版本）。可在 PowerShell 中设置 `$env:ORTHO_DEVICE="cpu"` 或 `"cuda"` 后运行 `.\启动骨科问答.bat`。强制选择显存不足的设备可能导致内存错误。

只安装依赖、编译网页并测试模型接口，可在 PowerShell 中运行以下命令。测试使用小型随机权重，验证建库、检索、重排和生成，不下载完整模型。

```powershell
.\启动骨科问答.bat --setup-only
.\.venv\Scripts\python.exe -m unittest discover -s tests
```

首次下载中断后可重新启动。更新证据或需要重建索引时，先停止服务，再运行 `.\.venv\Scripts\python.exe -m ortho.data`。下文的 Python 命令在 Windows 上可用 `.\.venv\Scripts\python.exe` 替换 `python`。

### Windows 验证范围

[Windows Server 2025 CPU 测试记录](https://github.com/xiaofeiji138-bot/hw-nlp/actions/runs/51350768938)覆盖了批处理启动、前端编译、10 项自动化测试和 Chrome 页面交互。验证使用 Python 3.12 预建虚拟环境，用真实的 Qwen3-Embedding-0.6B 和 Qwen3-Reranker-0.6B 在 29 段科普证据上建库和检索。浏览器从 `index.html` 进入工作台，发送急症和普通问题，并检查页面结果及流式事件顺序。

生成环节使用小型随机权重验证 Qwen3.5 接口。测试未覆盖完整 9B 权重、全量 CMB 建库、CUDA 或 Windows 桌面双击操作。要重跑包含真实检索模型的测试，可在 [Windows compatibility](https://github.com/xiaofeiji138-bot/hw-nlp/actions/workflows/windows.yml) 中选择 **Run workflow**。

## Mac 安装与启动

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m ortho.data
./scripts/start.sh
```

完成首次安装后，Mac 上可以直接双击项目根目录的 `启动骨科问答.command` 启动服务并打开网页。使用期间保持终端窗口打开，按 Control+C 可停止服务。服务已运行时，双击根目录的 `index.html` 即可直接进入问答。

手动启动服务后，打开终端打印的地址，默认为 [本机 Demo](http://127.0.0.1:7860/)。也可以双击 `ortho/web/index.html`。服务尚未就绪时，快捷页会显示启动命令和「重新连接」按钮。使用 `PORT=7861 ./scripts/start.sh` 时，访问 `http://127.0.0.1:7861/` 或在快捷页地址后加 `?port=7861`。启动脚本会在前端依赖声明或锁文件变更后重新安装。

## 网页使用

点击常见问题会直接发送，也可以手动输入追问。桌面上悬停或聚焦脚注会高亮来源并显示连线，窄屏可点击脚注跳到下方来源列表。顶部可切换浅色与 X 光深色主题，也可暂停动态背景。

侧栏「历史问题」按提问时间倒序列出已完成的问答。点击一条可打开原对话、跳到对应答复并接着追问。新建对话或刷新页面后仍可访问历史。答复的引用和该轮重排设置随问题保存，上传的参考笔记仍只在当前打开的对话中使用。

侧栏「查看人体骨骼图谱」打开页内的 X 光风格示意图。滚轮、双指手势或按钮可缩放，按住拖动可平移。鼠标悬停查看骨名和简介，点按可固定一块骨。局部图版和名称索引提供典型成人 206 块骨的逐块查看入口。[解剖参考](https://openstax.org/books/anatomy-and-physiology-2e/pages/7-1-divisions-of-the-skeletal-system)

点击图谱里的「3D 骨架」加载三维网格。拖动旋转，右键拖动平移，滚轮或双指缩放。按名称定位后可以点「单看所选骨骼」，查看全身视角中被遮挡的骨头。二维图版可随时切回。三维模型在浏览器启用 WebGL 2 后按需加载，包含 206 个独立可选网格。[模型来源与许可](frontend/src/assets/skeleton-license.txt)

三维网格已随代码提供。若需重新生成，从模型许可文件中的固定地址下载 `SkeletalSystem100.fbx`，安装前端依赖后运行 `node frontend/scripts/prepare-skeleton.mjs /路径/SkeletalSystem100.fbx`。脚本校验原始文件的 SHA-256 并按图谱骨名导出模型。

顶部的「二次重排」默认开启，浏览器会保存开关设置。关闭时直接使用混合检索的 RRF 顺序。发送问题时使用当时的开关状态，每条已完成的答复会显示该轮设置。`POST /api/chat` 与 `POST /api/chat/stream` 均接收布尔字段 `rerank`，并在响应中返回本轮设置。省略该字段时默认开启。

页面调用 `POST /api/chat/stream`。检索和选证完成后，服务先发送章节和引用索引，再发送 NDJSON 文本片段。知识库证据附带出处。对资料未覆盖的通用科普问题，模型可以补充，并用单独的模型校核步骤筛掉不确定或不适合回答的内容。网页把通过校核的补充标为「模型知识」，并在回答完成后显示本轮模型输入的 token 数。`POST /api/chat` 可一次性返回完整 JSON，`model_knowledge` 字段提供无知识库引文的补充正文。

从早期作业版本升级或更新 `sources/evidence.json` 后，运行 `python -m ortho.data` 重建当前平台的索引（Mac 为 `data/ortho-qwen3.sqlite`），然后重启 Demo。

重排对候选段落实时打分，现有 Qwen3 向量索引可以直接使用。升级后首次启动会下载约 335 MB 的重排权重。

侧栏支持选取 UTF-8 的 TXT 或 Markdown 笔记。模型输入和生成合计上限为 40,960 tokens，网页会显示每轮实际模型输入量。超过预算时先移除最早的完整对话，仍超预算时提示缩短本轮输入。

## 复现实验

```bash
# 一次性问答，可追加 --notes path/to/notes.txt
python -m ortho.ask "骨密度检查一般测哪里？"

# 同一版本的 Qwen 跑基线和优化版，并复测长输入
python -m ortho.evaluate
python -m ortho.plot --results .runtime/evaluation/results.json

# 保持其余配置相同，对比开启和关闭重排
python -m ortho.rerank_ablation

# 可选 QLoRA 引用选择微调
python -m ortho.train --iters 60
ORTHO_ADAPTER=data/adapters-qwen35-9b python -m ortho.ask "腕管综合征影响哪条神经？"
```

完整评估默认写入 `.runtime/evaluation/results.json`，`--section edu|exam|long` 分别写入 `results-edu.json`、`results-exam.json` 或 `results-long.json`，也可用 `--output 路径` 指定输出。复现提交的主实验时请使用默认模型，且不设置 `ORTHO_ADAPTER`。长上下文评估分别记录 RAG 主调用和整轮累计输入 tokens，并单独让模型读取长笔记末尾的合成登记编号。

`python -m ortho.plot` 使用已提交的历史结果与配套人工复核。使用 `--results` 绘制新一轮完整评估时，默认只画自动评分指标。完成该轮人工复核后，可用 `--audit 路径` 传入包含 `results_sha256`、`baseline` 和 `optimized` 分组的复核文件。哈希须与本次结果文件匹配，可用 `shasum -a 256 路径` 获取。图表默认输出至 `.runtime/evaluation/evaluation.png`，可用 `--output` 改为其他路径。

`ortho.evaluate` 比较稀疏基线与关闭重排的混合检索。报告保留了早期 39 题实验，并单列当前版本的重排消融。后者使用扩充后的 42 道科普题和 71 道 CMB 单选题，保存逐题结果和延迟。[重排实验数据](experiments/reranker-ablation.json)

### 重排版本归档

| Git 标签 | 代码版本 | 配对实验记录 |
| --- | --- | --- |
| [rerank-before](https://github.com/xiaofeiji138-bot/hw-nlp/tree/rerank-before) | `6e97416`，RRF 混合检索 | `modes.without` |
| [rerank-after](https://github.com/xiaofeiji138-bot/hw-nlp/tree/rerank-after) | `9c2f71f`，加入 Qwen3 二次重排 | `modes.with` |

开关对照在 `rerank-after` 上用同一套代码跑完。两组原始答复、检索顺序、延迟和输入文件校验和保存在该标签下。当前分支的复跑默认写入 `.runtime/reranker-ablation.json`。[固定实验结果](https://github.com/xiaofeiji138-bot/hw-nlp/blob/rerank-after/experiments/reranker-ablation.json)

如已下载固定版本 CMB，可用 `python -m ortho.data --source /路径/CMB` 建库。原始数据、SQLite 索引、缓存与模型权重均由脚本获取和构建。

## 回归检查

无需加载模型即可运行 `python -m unittest discover -s tests`，覆盖急症分流、上下文预算和实验归档。

安装 Playwright 及 Chromium 后，在一个终端保持 Demo 运行，在另一个激活了相同虚拟环境的终端执行以下命令。

```bash
python -m pip install 'playwright==1.65.2'
python -m playwright install chromium
python scripts/check_demo.py
python scripts/check_skeleton.py
python scripts/check_skeleton_3d.py
```

可通过 `DEMO_URL=http://127.0.0.1:7861` 指定服务地址。主 Demo 检查默认不写截图，需要截图时加 `--screenshot .runtime/demo.png`。

## 文件

| 路径 | 内容 |
| --- | --- |
| `ortho/data.py`、`ortho/embedding.py`、`ortho/retrieval.py` | 固定数据版本、清洗、分块、Qwen 向量索引与混合检索 |
| `ortho/reranker.py`、`ortho/rerank_ablation.py` | 二次重排与配对消融实验 |
| `ortho/rag.py`、`ortho/llm.py` | 多轮检索、模型推理、引用选择与上下文预算 |
| `sources/` | AAOS、NIH 与 OpenStax 的中文科普要点、人工参考引文和评估题 |
| `ortho/train.py`、`ortho/evaluate.py` | 可选 QLoRA 与可复现实验 |
| `frontend/` | React、Tailwind CSS 和 SVG 问答界面，含锁定依赖 |
| `ortho/webapp.py`、`ortho/presentation.py` | FastAPI、流式问答及证据分节 |
| `experiments/`、`docs/` | 逐题结果、人工复核、曲线及截图 |

## 数据与模型来源

- 原始医学考试训练及官方测试集。[CMB-Exam 代码与数据](https://github.com/FreedomIntelligence/CMB/tree/6c8ece46097dae736c6805dd3b831e1a38c08971)
- 科普知识摘要逐条附原始链接。[AAOS OrthoInfo](https://www.orthoinfo.org/) · [NIH NIAMS](https://www.niams.nih.gov/) · [OpenStax《解剖学与生理学》](https://openstax.org/books/anatomy-and-physiology-2e/pages/7-1-divisions-of-the-skeletal-system)
- Mac 问答生成使用 Qwen3.5-9B 的 MLX 4-bit 版本。[Qwen 模型卡](https://huggingface.co/Qwen/Qwen3.5-9B) · [量化权重](https://huggingface.co/mlx-community/Qwen3.5-9B-4bit)
- Mac 语义检索使用 Qwen3-Embedding-0.6B 的 MLX 8-bit 版本。[Qwen 模型卡](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B) · [量化权重](https://huggingface.co/mlx-community/Qwen3-Embedding-0.6B-8bit)
- Mac 二次重排使用 Qwen3-Reranker-0.6B 的 MLX 4-bit 版本。[Qwen 模型卡](https://huggingface.co/Qwen/Qwen3-Reranker-0.6B) · [固定权重](https://huggingface.co/mlx-community/Qwen3-Reranker-0.6B-4bit/tree/5f324548f1d20c2b5a450f126fc6ef2fb1126524)
