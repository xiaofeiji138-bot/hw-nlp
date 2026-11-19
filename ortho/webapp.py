from contextlib import asynccontextmanager
from os import getenv
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from .rag import Assistant
from .settings import EMBEDDING_MODEL, MODEL

WEB = __file__.replace("webapp.py", "web")


class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=12000)


class Query(BaseModel):
    question: str = Field(min_length=1, max_length=12000)
    history: list[Turn] = Field(default_factory=list, max_length=100)
    notes: str = Field(default="", max_length=160000)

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
    return FileResponse(f"{WEB}/index.html")


@app.get("/api/health")
def health():
    return {"status": "ok", "model": "local override" if getenv("ORTHO_MODEL") else MODEL,
            "embedding": EMBEDDING_MODEL}


@app.post("/api/chat")
def chat(body: Query):
    try:
        result = app.state.assistant.answer(
            body.question, [turn.model_dump() for turn in body.history], body.notes,
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {"status": result.status, "answer": result.answer,
            "citations": result.citations, "prompt_tokens": result.prompt_tokens}
