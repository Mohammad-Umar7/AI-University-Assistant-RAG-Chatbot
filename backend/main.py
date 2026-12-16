import asyncio
import logging
from typing import Annotated, Literal
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, StringConstraints

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="AAU AI Assistant API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

rag = None
is_ready = False
load_error = None


def _load_pipeline():
    global rag, is_ready, load_error
    try:
        from rag_pipeline import RAGPipeline
        rag = RAGPipeline()
        is_ready = True
        load_error = None
        logger.info("RAG pipeline ready.")
    except Exception:
        load_error = "Assistant initialization failed. Check backend logs."
        logger.exception("Failed to load RAG pipeline.")


@app.on_event("startup")
async def startup():
    # Load pipeline in background so port binds immediately
    loop = asyncio.get_event_loop()
    loop.run_in_executor(None, _load_pipeline)


@app.get("/health")
def health():
    if load_error:
        return {"status": "error", "detail": load_error}
    return {"status": "ready", "mode": rag.mode} if is_ready else {"status": "loading"}


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
    history: list[Message] = Field(default_factory=list)


class ChatResponse(BaseModel):
    answer: str
    sources: list[str]
    mode: Literal["rag", "retrieval"]


@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):
    if load_error:
        raise HTTPException(status_code=500, detail="Assistant failed to initialize.")
    if not is_ready:
        raise HTTPException(status_code=503, detail="Still loading, please wait a moment.")
    try:
        history_dicts = [msg.model_dump() for msg in request.history]
        result = rag.query(request.message, history_dicts)
        return result
    except Exception as e:
        logger.error(f"Chat error: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")
