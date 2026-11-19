import argparse
import json
from dataclasses import asdict
from pathlib import Path

from .rag import Assistant


def main():
    parser = argparse.ArgumentParser(description="本地骨科科普问答")
    parser.add_argument("question")
    parser.add_argument("--notes", type=Path)
    args = parser.parse_args()
    notes = args.notes.read_text(encoding="utf-8") if args.notes else ""
    reply = Assistant().answer(args.question, notes=notes)
    reply.raw = ""
    print(json.dumps(asdict(reply), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
