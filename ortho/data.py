import argparse
import json
import re
import subprocess
import zipfile
from collections import Counter
from pathlib import Path

from .settings import DATA, INDEX, SOURCES
from .text import chunks, clean, key, redact

CMB_URL = "https://github.com/FreedomIntelligence/CMB"
CMB_COMMIT = "6c8ece46097dae736c6805dd3b831e1a38c08971"
CMB_PATH = "CMB/CMB-Exam"
SUBJECTS = {"骨科", "骨科高级职称"}
ORTHO_TERMS = re.compile(
    "骨折|骨密度|骨质疏松|骨关节炎|骨性关节炎|半月板|关节脱位|椎间盘|椎管狭窄|肩袖|腕管|"
    "交叉韧带|股骨|胫骨|桡骨|尺骨|肱骨|锁骨|髌骨|腓骨|跟骨|掌骨|跖骨|骨骺|膝关节|髋关节|"
    "肩关节|腕关节|踝关节|骨不连|骨坏死|骨髓炎|肩周炎|跟腱|骨肿瘤|骨肉瘤|骨巨细胞瘤|脊柱侧弯|"
    "足底筋膜|腱鞘炎|颈椎病|腰椎|胸椎|颈椎|骨盆|脊髓损伤|椎弓|网球肘|关节镜|肌腱|韧带|骨牵引|椎体|骨科"
)


def fetch_cmb():
    target = DATA / "raw" / "CMB"
    target.mkdir(parents=True, exist_ok=True)
    if not all((target / path).is_file() for path in ("data/CMB.zip", "data/CMB-test-choice-answer.json")):
        for args in [
            ["init", "-q"],
            ["fetch", "-q", "--depth", "1", CMB_URL + ".git", CMB_COMMIT],
            ["checkout", "-q", "--detach", "FETCH_HEAD"],
        ]:
            subprocess.run(["git", "-C", str(target), *args], check=True)
    return target


def evidence():
    topics = json.loads((SOURCES / "evidence.json").read_text(encoding="utf-8"))
    for topic in topics:
        for passage in topic["passages"]:
            identifier, title, text, *source_url = passage
            yield {
                "id": identifier, "kind": "evidence", "topic": topic["topic"],
                "aliases": topic["aliases"], "title": title, "text": text,
                "url": source_url[0] if source_url else topic["url"], "publisher": topic["publisher"],
                "search": f"{topic['topic']} {title} {text}",
            }


def load_cmb(source):
    with zipfile.ZipFile(source / "data" / "CMB.zip") as archive:
        train = json.loads(archive.read(f"{CMB_PATH}/CMB-train/CMB-train-merge.json"))
        test = json.loads(archive.read(f"{CMB_PATH}/CMB-test/CMB-test-choice-question-merge.json"))
    answer_path = source / "data" / "CMB-test-choice-answer.json"
    answers = {row["id"]: row["answer"] for row in json.loads(answer_path.read_text(encoding="utf-8"))}
    return train, test, answers


def prepare(source: Path):
    train, test, answers = load_cmb(source)
    keys = {key(row["question"]) for row in test}
    stats = Counter(rows_train=len(train), rows_test=len(test))
    records = list(evidence())
    for index, row in enumerate(train, 1):
        question = clean(row["question"])
        subject = row["exam_subject"]
        if subject not in SUBJECTS and not ORTHO_TERMS.search(question):
            continue
        stats["domain_candidates"] += 1
        options = row.get("option", {})
        answer = row.get("answer", "")
        if not options or not answer or not set(answer) <= options.keys() or len(key(question)) < 6:
            stats["invalid"] += 1
            continue
        normalized = key(question)
        if normalized in keys:
            stats["duplicate_or_test_overlap"] += 1
            continue
        keys.add(normalized)
        stats["qa_pairs"] += 1
        question = redact(question)
        correct = "；".join(redact(clean(options[letter])) for letter in answer)
        text = f"题干：{question}\n标准答案：{correct}"
        for part, chunk in enumerate(chunks(text), 1):
            records.append({
                "id": f"CMB-TRAIN-{index}-{part}", "kind": "exam", "topic": subject,
                "title": question, "text": chunk,
                "url": f"{CMB_URL}/tree/{CMB_COMMIT}/data", "publisher": "CMB-Exam 训练集",
                "search": chunk,
            })
            stats["exam_chunks"] += 1
    stats["evidence_chunks"] = sum(row["kind"] == "evidence" for row in records)
    exam = [
        {"id": row["id"], "subject": row["exam_subject"], "question": row["question"],
         "options": row["option"], "answer": answers[row["id"]]}
        for row in test
        if row["exam_subject"] in SUBJECTS and row["question_type"] == "单项选择题"
        and len(answers.get(row["id"], "")) == 1 and answers[row["id"]] in row["option"]
    ]
    stats["orthopedic_single_choice_test"] = len(exam)
    if stats["qa_pairs"] < 5000:
        raise RuntimeError(f"清洗后只有 {stats['qa_pairs']} 道领域题")
    return records, exam, dict(stats)


def save_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    from .retrieval import build

    parser = argparse.ArgumentParser(description="下载固定版本 CMB，清洗骨科题并构建 SQLite 向量库")
    parser.add_argument("--source", type=Path, help="已有的 CMB Git 检出目录")
    args = parser.parse_args()
    records, exam, stats = prepare(args.source or fetch_cmb())
    DATA.mkdir(exist_ok=True)
    build(records, INDEX)
    save_json(DATA / "stats.json", stats)
    save_json(DATA / "cmb-test.json", exam)
    print(json.dumps(stats, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
