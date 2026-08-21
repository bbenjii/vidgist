# VidGist agent guide

## Project map

- `backend/`: FastAPI, URL validation, `yt-dlp` audio extraction, and OpenAI transcription.
- `backend/tests/`: backend validation and endpoint tests.
- `frontend/`: Next.js App Router frontend and same-origin FastAPI proxy.
- `frontend-design-example/`: local visual reference when present; it is not runtime source.
- `TECHNICAL_DOCUMENTATION.md`: architecture, contracts, operations, and limitations.

Read nested guidance such as `frontend/AGENTS.md` before changing files in that subtree.

## Required invariants

- Keep `POST /transcript` backward compatible: request `{ "url": string }`, response `{ "transcript": string }`.
- Keep supported hostnames centralized in `SUPPORTED_VIDEO_DOMAINS` and covered by tests. Reject lookalike domains.
- Multi-URL batches are sequential by design. Preserve URL ordering and isolate failures per transcript.
- Match UI changes to `frontend-design-example` when that folder is available.
- Never expose `OPENAI_API_KEY` through `NEXT_PUBLIC_*`, logs, committed `.env` files, or client code.
- Do not persist downloaded media or transcripts unless a feature explicitly requires it.
- Mock downloads/OpenAI calls in automated tests; do not incur paid transcription calls during verification.
- Preserve unrelated working-tree changes and update documentation when contracts or architecture change.

## Verification

Backend changes:

```bash
cd backend
./.venv/bin/python -m unittest discover -s tests -v
./.venv/bin/python -m compileall -q main.py tests
```

Frontend changes:

```bash
cd frontend
npm run lint
npm run build
```

For UI behavior changes, verify the actual flow in a browser when browser tooling is available. A successful build alone does not prove interaction behavior.
