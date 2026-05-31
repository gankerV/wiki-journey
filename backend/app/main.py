from contextlib import asynccontextmanager
from pathlib import Path
import random

import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .config import settings
from .embeddings import init_openai_client
from .ranking import score_links
from .schemas import ArticleResponse, RankRequest, RankResponse, RankedLink
from .wiki import get_article, get_extracts, get_links

FRONTEND_DIR = Path(__file__).parent.parent.parent / "frontend"

http_client: httpx.AsyncClient | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global http_client
    http_client = httpx.AsyncClient(
        timeout=15.0,
        headers={"User-Agent": "WikiJourney/1.0 (https://github.com/wiki-journey; educational project)"},
    )
    init_openai_client(settings.openai_api_key)
    yield
    await http_client.aclose()


app = FastAPI(title="Wiki Journey", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/article", response_model=ArticleResponse)
async def article_info(title: str = Query(..., description="Wikipedia article title")):
    try:
        info = await get_article(http_client, title)
        links = await get_links(http_client, title)
        return ArticleResponse(
            title=info["title"],
            summary=info["summary"],
            thumbnail=info["thumbnail"],
            links_count=len(links),
        )
    except httpx.HTTPError as e:
        raise HTTPException(status_code=502, detail=str(e))


@app.post("/api/rank", response_model=RankResponse)
async def rank_links(req: RankRequest):
    try:
        current_info = await get_article(http_client, req.current_title)
        links = await get_links(http_client, req.current_title)

        if not links:
            return RankResponse(
                current=ArticleResponse(
                    title=current_info["title"],
                    summary=current_info["summary"],
                    thumbnail=current_info["thumbnail"],
                    links_count=0,
                ),
                ranked=[],
            )

        sample = random.sample(links, min(settings.sample_size, len(links)))
        candidate_extracts = await get_extracts(http_client, sample)

        scored = await score_links(
            candidate_extracts,
            current_info["title"],
            current_info["summary"],
            req.persona,
        )

        ranked = [
            RankedLink(
                title=item["title"],
                score=item["score"],
                persona=item["persona"],
                novelty=item["novelty"],
                explanation=item["explanation"],
                summary=candidate_extracts.get(item["title"], ""),
            )
            for item in scored[: settings.top_n]
        ]

        return RankResponse(
            current=ArticleResponse(
                title=current_info["title"],
                summary=current_info["summary"],
                thumbnail=current_info["thumbnail"],
                links_count=len(links),
            ),
            ranked=ranked,
        )
    except httpx.HTTPError as e:
        raise HTTPException(status_code=502, detail=str(e))


# Serve frontend
if FRONTEND_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")

    @app.get("/")
    async def index():
        return FileResponse(str(FRONTEND_DIR / "index.html"))
