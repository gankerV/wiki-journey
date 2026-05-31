import httpx
from typing import Optional
from .config import settings

WIKI_API = "https://{lang}.wikipedia.org/w/api.php"
NOISE_PREFIXES = ("Wikipedia:", "Help:", "Portal:", "Special:", "Talk:", "User:", "User talk:", "Project:")
NOISE_SUFFIXES = ("(disambiguation)",)


def _api_url() -> str:
    return WIKI_API.format(lang=settings.wiki_lang)


def _is_noise(title: str) -> bool:
    tl = title.lower()
    for p in NOISE_PREFIXES:
        if title.startswith(p):
            return True
    for s in NOISE_SUFFIXES:
        if tl.endswith(s.lower()):
            return True
    return False


async def get_links(client: httpx.AsyncClient, title: str) -> list[str]:
    params = {
        "action": "query",
        "titles": title,
        "prop": "links",
        "plnamespace": "0",
        "pllimit": "max",
        "format": "json",
        "formatversion": "2",
    }
    titles: list[str] = []
    while True:
        resp = await client.get(_api_url(), params=params)
        resp.raise_for_status()
        data = resp.json()
        pages = data.get("query", {}).get("pages", [])
        for page in pages:
            for link in page.get("links", []):
                t = link.get("title", "")
                if t and not _is_noise(t):
                    titles.append(t)
        cont = data.get("continue")
        if not cont:
            break
        params.update(cont)
    seen = set()
    unique = []
    for t in titles:
        if t not in seen:
            seen.add(t)
            unique.append(t)
    return unique[: settings.max_candidates]


async def get_extracts(client: httpx.AsyncClient, titles: list[str]) -> dict[str, str]:
    results: dict[str, str] = {}
    batch_size = 20
    for i in range(0, len(titles), batch_size):
        batch = titles[i : i + batch_size]
        params = {
            "action": "query",
            "titles": "|".join(batch),
            "prop": "extracts",
            "exintro": "1",
            "explaintext": "1",
            "exsentences": "2",
            "format": "json",
            "formatversion": "2",
        }
        resp = await client.get(_api_url(), params=params)
        resp.raise_for_status()
        data = resp.json()
        pages = data.get("query", {}).get("pages", [])
        for page in pages:
            t = page.get("title", "")
            extract = page.get("extract", "").strip()
            if t and extract:
                results[t] = extract
    return results


async def get_article(client: httpx.AsyncClient, title: str) -> dict:
    params = {
        "action": "query",
        "titles": title,
        "prop": "extracts|pageimages",
        "exintro": "1",
        "explaintext": "1",
        "exsentences": "3",
        "piprop": "thumbnail",
        "pithumbsize": "300",
        "format": "json",
        "formatversion": "2",
    }
    resp = await client.get(_api_url(), params=params)
    resp.raise_for_status()
    data = resp.json()
    pages = data.get("query", {}).get("pages", [])
    if not pages:
        return {"title": title, "summary": "", "thumbnail": None}
    page = pages[0]
    thumbnail: Optional[str] = None
    if "thumbnail" in page:
        thumbnail = page["thumbnail"].get("source")
    return {
        "title": page.get("title", title),
        "summary": page.get("extract", "").strip(),
        "thumbnail": thumbnail,
    }
