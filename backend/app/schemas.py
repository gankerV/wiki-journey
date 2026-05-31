from pydantic import BaseModel
from typing import Optional


class ArticleResponse(BaseModel):
    title: str
    summary: str
    thumbnail: Optional[str] = None
    links_count: int = 0


class RankRequest(BaseModel):
    current_title: str
    history: list[str] = []
    persona: list[str] = []


class RankedLink(BaseModel):
    title: str
    score: float
    persona: float = 0.0
    novelty: float = 0.0
    explanation: str
    summary: str = ""


class RankResponse(BaseModel):
    current: ArticleResponse
    ranked: list[RankedLink]
