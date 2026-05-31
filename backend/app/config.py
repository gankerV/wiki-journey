from pydantic_settings import BaseSettings
from typing import Dict


class Settings(BaseSettings):
    openai_api_key: str
    embedding_model: str = "text-embedding-3-small"
    max_candidates: int = 60
    sample_size: int = 25   # random sample from all links before scoring
    top_n: int = 5          # return top N ranked results
    wiki_lang: str = "en"
    # Scoring weights — add more keys here when expanding to persona/session
    weights: Dict[str, float] = {"persona": 0.7, "novelty": 0.3}

    model_config = {"env_file": ".env"}


settings = Settings()
