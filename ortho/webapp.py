import json
import logging
from asyncio import sleep
from contextlib import asynccontextmanager
from os import getenv
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator
from starlette.concurrency import run_in_threadpool

from .presentation import answer_blocks
from .rag import Assistant, Reply
from .settings import EMBEDDING_MODEL, MODEL, RERANKER_MODEL

WEB = Path(__file__).with_name("web")
logger = logging.getLogger(__name__)


class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=12000)


class Query(BaseModel):
    question: str = Field(min_length=1, max_length=12000)
    history: list[Turn] = Field(default_factory=list, max_length=100)
    notes: str = Field(default="", max_length=160000)
    rerank: bool = True

    @field_validator("question")
    @classmethod
    def nonblank(cls, value):
        if not value.strip():
            raise ValueError("请输入问题")
        return value.strip()

    @field_validator("history")
    @classmethod
    def exchanges(cls, turns):
        if len(turns) % 2 or any(
            turn.role != ("assistant" if i % 2 else "user") for i, turn in enumerate(turns)
        ):
            raise ValueError("历史需按用户、助手顺序成对提交")
        return turns


@asynccontextmanager
async def lifespan(app):
    app.state.assistant = Assistant()
    yield


app = FastAPI(title="骨科问答", lifespan=lifespan)
app.mount("/assets", StaticFiles(directory=WEB), name="assets")


@app.get("/", include_in_schema=False)
def home():
    entry = WEB / "app" / "index.html"
    if not entry.is_file():
        raise HTTPException(status_code=503, detail="前端尚未构建，请运行启动骨科问答.bat（Windows）或 ./scripts/start.sh（Mac）。")
    return FileResponse(entry, headers={"Cache-Control": "no-cache"})


@app.get("/api/health")
def health():
    return {"status": "ok", "model": "local override" if getenv("ORTHO_MODEL") else MODEL,
            "embedding": EMBEDDING_MODEL, "reranker": RERANKER_MODEL}


@app.post("/api/chat")
def chat(body: Query):
    try:
        result = answer(body)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {"answer": result.answer, "model_knowledge": result.model_knowledge, **reply_metadata(result, body.rerank)}


def answer(body: Query) -> Reply:
    return app.state.assistant.answer(
        body.question, [turn.model_dump() for turn in body.history], body.notes, rerank=body.rerank,
    )


def reply_metadata(result: Reply, rerank: bool):
    return {"status": result.status, "citations": result.citations, "prompt_tokens": result.prompt_tokens,
            "rerank": rerank}


def event(kind: str, **payload) -> str:
    return json.dumps({"type": kind, **payload}, ensure_ascii=False) + "\n"


async def chat_events(body: Query):
    yield event("progress", message="正在检索并核对资料…")
    try:
        result = await run_in_threadpool(answer, body)
    except ValueError as error:
        yield event("error", message=str(error))
        return
    except Exception:
        logger.exception("Streaming chat failed during retrieval or generation")
        yield event("error", message="问答服务未能返回结果，请重试。")
        return

    blocks = answer_blocks(result)
    metadata = reply_metadata(result, body.rerank)
    yield event("outline", **metadata, blocks=[
        {"section": block["section"], "citation": block["citation"]} for block in blocks
    ])
    if result.status == "answered":
        for index, block in enumerate(blocks):
            for start in range(0, len(block["text"]), 5):
                if index or start:
                    await sleep(0.04)
                yield event("delta", block=index, text=block["text"][start:start + 5])
    else:
        yield event("delta", block=0, text=result.answer)
    yield event("done", **metadata)


@app.post("/api/chat/stream")
async def chat_stream(body: Query):
    return StreamingResponse(chat_events(body), media_type="application/x-ndjson", headers={
        "Cache-Control": "no-store",
        "X-Accel-Buffering": "no",
    })
