import re
import unicodedata


def clean(text: str) -> str:
    text = unicodedata.normalize("NFKC", text)
    return re.sub(r"\s+", " ", text).strip()


def key(text: str) -> str:
    return re.sub(r"[^\w\u3400-\u9fff]+", "", clean(text).casefold())


def redact(text: str) -> str:
    text = re.sub(r"https?://[^\s，。]+", "[网址]", text)
    text = re.sub(r"[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}", "[邮箱]", text)
    text = re.sub(r"(?<!\d)\d{7,18}[xX]?(?!\d)", "[号码]", text)
    return text


def chunks(text: str, size: int = 480, overlap: int = 64):
    start = 0
    while start < len(text):
        end = min(start + size, len(text))
        if end == len(text):
            yield text[start:end]
            return
        boundary = max(text.rfind(mark, start + size // 2, end) for mark in "。！？!?；;")
        if boundary != -1:
            end = boundary + 1
        yield text[start:end]
        start = end - overlap
