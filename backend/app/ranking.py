from .embeddings import get_or_embed, cosine
from .config import settings


def _minmax(vals: list[float]) -> list[float]:
    lo, hi = min(vals), max(vals)
    span = hi - lo
    return [(v - lo) / span if span > 1e-9 else 0.5 for v in vals]


def _build_explanation(persona_raw: float, novelty_raw: float) -> str:
    high_persona = persona_raw >= 0.35
    high_novelty = novelty_raw >= 0.6
    if high_persona and high_novelty:
        return "Hợp sở thích bạn chọn và khác biệt so với các gợi ý còn lại."
    if high_persona:
        return "Hợp sở thích nhưng cùng nhóm chủ đề với các gợi ý khác."
    if high_novelty:
        return "Hướng khám phá độc đáo, khác biệt hẳn so với các gợi ý còn lại."
    return "Thuộc nhóm chủ đề phổ biến trong danh sách gợi ý."


async def score_links(
    candidate_texts: dict[str, str],
    current_title: str,
    current_text: str,
    persona_answers: list[str] = [],
) -> list[dict]:
    if not candidate_texts:
        return []

    all_texts = {**candidate_texts}

    persona_text = ". ".join(a for a in persona_answers if a.strip())
    if persona_text:
        all_texts[persona_text] = persona_text

    all_vecs = await get_or_embed(all_texts)

    persona_vec = all_vecs.get(persona_text) if persona_text else None

    titles = [t for t in candidate_texts if t in all_vecs]
    if not titles:
        return []

    vecs = [all_vecs[t] for t in titles]

    persona_raws = []
    novelty_raws = []
    n = len(titles)
    for i, title in enumerate(titles):
        vec = vecs[i]
        persona_raws.append(cosine(vec, persona_vec) if persona_vec is not None else None)
        # novelty = how different this candidate is from the other candidates
        if n > 1:
            avg_sim = sum(cosine(vec, vecs[j]) for j in range(n) if j != i) / (n - 1)
            novelty_raws.append(1.0 - avg_sim)
        else:
            novelty_raws.append(0.5)

    novelty_norms = _minmax(novelty_raws)

    results = []
    for i, title in enumerate(titles):
        pr = persona_raws[i]
        nr = novelty_raws[i]
        nn = novelty_norms[i]

        # persona_raw dùng trực tiếp (không normalize) — giữ tín hiệu thật
        # nếu không có persona candidate nào → score chỉ theo novelty_norm
        components: dict[str, float] = {"novelty": nn}
        if pr is not None:
            components["persona"] = pr

        total_w = sum(settings.weights.get(k, 0.0) for k in components)
        score = (
            sum(settings.weights.get(k, 0.0) * v for k, v in components.items()) / total_w
            if total_w else 0.0
        )

        results.append({
            "title": title,
            "score": round(score, 4),
            "persona": round(pr, 4) if pr is not None else 0.0,
            "novelty": round(nr, 4),
            "explanation": _build_explanation(pr if pr is not None else 0.0, nr),
        })

    results.sort(key=lambda x: x["score"], reverse=True)
    return results
