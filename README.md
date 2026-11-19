# 骨科问答

基于本地 Qwen3-Embedding-0.6B 和 Qwen3.5-9B 的中文骨科健康科普系统。支持多轮追问、长笔记、可展开的原文引用和证据不足时的拒答。

**课程提交**　sx · jxy · 方向 01 NLP

[实验报告](sx-jxy-01-NLP.md) · [作业要求](docs/assignment.md) · [Demo 截图](docs/demo.png)

## 运行环境

- Apple 芯片 Mac，Python 3.12，Git。实验使用 Apple M5 和 16 GB 内存。
- 首次运行需下载 CMB-Exam 和约 6.7 GB 的模型文件。之后可在本机离线运行。
- Demo 使用 FastAPI，浏览器对话与笔记仅保存在当前会话内。适用范围为课程科普演示，个体诊断和治疗请咨询医生。

## 安装与启动

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m ortho.data
./scripts/start.sh
```

启动服务后，直接打开 `ortho/web/index.html` 会自动进入 [本机 Demo](http://127.0.0.1:7860)。点击侧栏的示例问题会直接发送，也可以手动输入追问。展开回答下方的引用可查看段落和发布机构原文。

页面调用 `POST /api/chat/stream`。检索和选证完成后，回答以 NDJSON 文本片段逐步显示，最后附上引用和 token 数。`POST /api/chat` 可一次性返回完整 JSON。

从早期作业版本升级时，运行 `python -m ortho.data` 建立 `data/ortho-qwen3.sqlite`，然后重启 Demo。

侧栏支持选取 UTF-8 的 TXT 或 Markdown 笔记。模型输入和生成合计上限为 40,960 tokens，网页会显示每轮实际模型输入量。超过预算时先移除最早的完整对话，仍超预算时提示缩短本轮输入。

## 复现实验

```bash
# 一次性问答，可追加 --notes path/to/notes.txt
python -m ortho.ask "骨密度检查一般测哪里？"

# 同一版本的 Qwen 跑基线和优化版，并复测长输入
python -m ortho.evaluate
python -m ortho.plot

# 可选 QLoRA 引用选择微调
python -m ortho.train --iters 60
ORTHO_ADAPTER=data/adapters-qwen35-9b python -m ortho.ask "腕管综合征影响哪条神经？"
```

可用 `--section edu|exam|long` 单跑评估，用 `--output 路径` 保存独立结果。复现提交的主实验时请使用默认模型，且不设置 `ORTHO_ADAPTER`。图中的人工复核记录对应随代码提交的默认模型输出。

如已下载固定版本 CMB，可用 `python -m ortho.data --source /路径/CMB` 建库。原始数据、SQLite 索引、缓存与模型权重均由脚本获取和构建。

## 文件

| 路径 | 内容 |
| --- | --- |
| `ortho/data.py`、`ortho/embedding.py`、`ortho/retrieval.py` | 固定数据版本、清洗、分块、Qwen 向量索引与混合检索 |
| `ortho/rag.py`、`ortho/llm.py` | 多轮检索、模型推理、引用选择与上下文预算 |
| `sources/` | AAOS 与 NIH 的中文科普要点、人工参考引文和评估题 |
| `ortho/train.py`、`ortho/evaluate.py` | 可选 QLoRA 与可复现实验 |
| `ortho/webapp.py`、`ortho/web/` | FastAPI 和浏览器界面 |
| `experiments/`、`docs/` | 逐题结果、人工复核、曲线及截图 |

## 数据与模型来源

- 原始医学考试训练及官方测试集。[CMB-Exam 代码与数据](https://github.com/FreedomIntelligence/CMB/tree/6c8ece46097dae736c6805dd3b831e1a38c08971)
- 科普知识摘要逐条附原始链接。[AAOS OrthoInfo](https://www.orthoinfo.org/) · [NIH NIAMS](https://www.niams.nih.gov/)
- 问答生成使用 Qwen3.5-9B 的 MLX 4-bit 版本。[Qwen 模型卡](https://huggingface.co/Qwen/Qwen3.5-9B) · [量化权重](https://huggingface.co/mlx-community/Qwen3.5-9B-4bit)
- 语义检索使用 Qwen3-Embedding-0.6B 的 MLX 8-bit 版本。[Qwen 模型卡](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B) · [量化权重](https://huggingface.co/mlx-community/Qwen3-Embedding-0.6B-8bit)

## 界面插图

[膝关节影像风格插图](ortho/web/knee-radiograph.jpg)由内置 ImageGen 生成，用于首页装饰。

> Create a wide 3:2 hero artwork for a Chinese orthopedics question-and-answer app. An editorial, anatomically plausible lateral radiograph of one healthy human knee, with the femur, tibia and patella in profile, rendered in luminous pale ice blue on a deep midnight navy background. The joint sits on the right half, with an uncluttered dark left edge for the site's text. Fine blue radiographic grain and a subtle technical grid give it the feel of a contemporary medical atlas. No text, labels, digits, logos or watermark.
