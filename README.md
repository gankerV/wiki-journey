# Wiki Journey

Khám phá Wikipedia theo sở thích cá nhân. Hệ thống rank các link 1-hop theo độ tương đồng semantic với lịch sử đọc của bạn.

## Cách chạy

```bash
cd wiki-journey/backend

# Tạo virtualenv
python3 -m venv .venv && source .venv/bin/activate

# Cài thư viện
pip install -r requirements.txt

# Cấu hình API key
cp .env.example .env
# Mở .env, điền OPENAI_API_KEY=sk-...

# Chạy server
uvicorn app.main:app --reload --port 8000
```

Mở trình duyệt tại **http://localhost:8000**

## Cấu trúc

```
backend/
  app/
    config.py      — cài đặt (model, weights, max_candidates)
    wiki.py        — Wikipedia API client (links, extracts, article info)
    embeddings.py  — OpenAI embedding client + cache
    ranking.py     — scoring (max cosine similarity) + giải thích rule-based
    schemas.py     — Pydantic models
    main.py        — FastAPI routes + serve frontend
frontend/
  index.html       — UI một trang
  app.js           — logic client
  styles.css       — theme tối
```

## Mở rộng (chưa làm trong MVP)

- `ranking.py` chừa sẵn dict `components` — thêm `link_strength`, `path_coherence`, `novelty` vào đây.
- `config.py` có `weights` dict — tăng/giảm trọng số mỗi component không cần sửa logic.
- Đổi `wiki_lang=vi` trong `.env` để dùng Wikipedia tiếng Việt.
- `embeddings.py` có thể thay RAM cache bằng Redis/SQLite để persist qua session.
