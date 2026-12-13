# AAU AI Assistant

Student-built React + FastAPI assistant for the Al Ain University notes in
[the knowledge base](backend/data/aau_knowledge_base.txt). The notes are a
static snapshot. The calendar covers 2025/2026. Confirm current policies,
fees and dates with [AAU](https://www.aau.ac.ae/).

## Run on Windows

Use Python 3.12 and Node.js 22. Open two PowerShell terminals in the repo root.

**Terminal 1 — FastAPI**

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --port 8000
```

**Terminal 2 — React**

```powershell
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173 and wait for the header to change from Connecting.
First startup requires internet to download the FastEmbed model. Start it before
any demo. Once cached, the local retrieval path works without service keys.
If the interface says Check backend, check http://localhost:8000/health and
the first terminal. Use a full question on each turn since the vector search
uses the current message.

## What runs

- **Source lookup** works with no configuration. FastEmbed encodes each
  passage with BAAI/bge-small-en-v1.5 and Qdrant searches a 384-dimensional
  in-memory cosine index. The app displays the closest matching passage and
  its section. This is retrieval only.
- **Full RAG** requires a valid Groq API key. The backend sends up to three
  retrieved passages and the last six chat messages to Groq. Source tags
  identify the retrieved sections. They do not independently verify every
  generated claim. If generation fails, the answer explicitly switches to
  an excerpt. Check the terminal for the provider error.
- **Optional Qdrant Cloud** uses a separate index per knowledge snapshot.
  The account needs collection creation and write access on first use.
  Old indexes are preserved. Leave both Qdrant settings unset for local use.

Create `backend/.env` only for options you need. Keep keys server-side and
out of Git. Remove placeholders and stale model overrides from older setups.

```dotenv
# GROQ_API_KEY=
# GROQ_MODEL=llama-3.3-70b-versatile
# QDRANT_URL=
# QDRANT_API_KEY=
# RAG_RETRIEVAL_LIMIT=3
# RAG_SCORE_THRESHOLD=0.55
```

For a different API address, set `VITE_API_URL` in `frontend/.env`.
The default is http://localhost:8000.

## Demo and tests

1. Ask “Which undergraduate programs does the College of Engineering offer?”
   Look for Software Engineering and the College of Engineering source.
2. Ask “How do I register for courses?” Look for Register for Classes.
3. Ask “When does the next semester start?” Check the calendar limitation.

Run `.\.venv\Scripts\python.exe -m unittest -v` in backend. Tests use real
local retrieval and a simulated Groq response and outage. In frontend,
run `npm run build` to check the production bundle.

## API

- `GET /health` returns a status of loading, error or ready. Ready responses
  include the configured mode, not proof of a successful provider request.
- `POST /chat` accepts `{"message":"Where is the Abu Dhabi campus?","history":[]}`.
  Each optional history entry contains role (user or assistant) and content.
  The result includes answer, sources and mode (rag or retrieval).
