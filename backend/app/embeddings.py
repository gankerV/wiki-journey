import numpy as np
from openai import AsyncOpenAI
from .config import settings

_cache: dict[str, list[float]] = {}
_client: AsyncOpenAI | None = None


def init_openai_client(api_key: str) -> None:
    global _client
    _client = AsyncOpenAI(api_key=api_key)


def cosine(a: list[float], b: list[float]) -> float:
    va = np.array(a, dtype=np.float32)
    vb = np.array(b, dtype=np.float32)
    denom = np.linalg.norm(va) * np.linalg.norm(vb)
    if denom == 0:
        return 0.0
    return float(np.dot(va, vb) / denom)


def max_cosine(vec: list[float], history_vecs: list[list[float]]) -> tuple[float, int]:
    """Return (max_similarity, index_in_history_vecs)."""
    if not history_vecs:
        return 0.0, -1
    sims = [cosine(vec, h) for h in history_vecs]
    idx = int(np.argmax(sims))
    return sims[idx], idx


async def get_or_embed(title_text_map: dict[str, str]) -> dict[str, list[float]]:
    """Embed texts not yet in cache, return full map of title -> vector."""
    missing = {t: txt for t, txt in title_text_map.items() if t not in _cache}
    if missing:
        titles = list(missing.keys())
        texts = list(missing.values())
        response = await _client.embeddings.create(
            model=settings.embedding_model,
            input=texts,
        )
        for title, item in zip(titles, response.data):
            _cache[title] = item.embedding
    return {t: _cache[t] for t in title_text_map}
