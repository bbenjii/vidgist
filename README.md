# VidGist

VidGist turns public short-form video URLs into readable transcripts. Paste one or more links, submit the batch, then read, copy, or dismiss each transcript independently.

Supported platforms:

- Instagram
- TikTok
- YouTube, including `youtu.be` links
- X and legacy Twitter links

VidGist currently provides transcription only. Summarization is not implemented.

## Features

- Multi-URL paste with removable URL chips.
- Sequential processing to avoid overlapping media downloads and transcription requests.
- Independent processing, success, and error states for every URL.
- Per-transcript Copy and Dismiss actions.
- Strict platform hostname validation, including lookalike-domain rejection.
- Temporary audio files that are removed after each request.
- Same-origin Next.js proxy, so the browser does not need direct CORS access to FastAPI.

## Architecture

VidGist has two applications:

- `frontend/`: Next.js 16, React 19, TypeScript, Tailwind CSS 4, and shadcn/ui.
- `backend/`: FastAPI, Pydantic, `yt-dlp`, FFmpeg, and the OpenAI transcription API.

The browser submits each queued URL to the Next.js `/api/transcript` route. Next.js forwards the request to FastAPI's `/transcript` endpoint. FastAPI validates the hostname, downloads and converts the video's audio, sends the temporary audio file to OpenAI, and returns the transcript.

See [TECHNICAL_DOCUMENTATION.md](TECHNICAL_DOCUMENTATION.md) for the full system design and API contract.

## Prerequisites

- Python 3.12 or newer.
- Node.js 22 LTS or 24.
- FFmpeg available on `PATH`.
- An OpenAI API key with access to `gpt-4o-transcribe`.

On macOS, FFmpeg can be installed with:

```bash
brew install ffmpeg
```

## Local setup

### 1. Start FastAPI

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export OPENAI_API_KEY="your-api-key"
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

FastAPI will be available at `http://127.0.0.1:8000`. Interactive API documentation is available at `http://127.0.0.1:8000/docs`.

### 2. Start Next.js

In another terminal:

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

The frontend will normally be available at `http://localhost:3000`.

`FASTAPI_URL` is server-only and defaults to `http://127.0.0.1:8000`. Change it in `frontend/.env.local` when FastAPI runs elsewhere.

## Using VidGist

1. Paste a video URL into the input.
2. Press Enter, Space, or Tab to turn it into a queued chip.
3. Paste additional URLs, including multiple whitespace-, newline-, or comma-separated URLs.
4. Select **Transcribe**.
5. Read, copy, or dismiss each result.

URLs are processed sequentially. A failure for one video does not remove or invalidate successful transcripts from the same batch.

## API example

```bash
curl -X POST http://127.0.0.1:8000/transcript \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://www.youtube.com/watch?v=VIDEO_ID"}'
```

Successful response:

```json
{
  "transcript": "The transcribed video text..."
}
```

## Verification

Backend:

```bash
cd backend
./.venv/bin/python -m unittest discover -s tests -v
./.venv/bin/python -m compileall -q main.py tests
```

Frontend:

```bash
cd frontend
npm run lint
npm run build
npm audit --omit=dev
```

## Current limitations

- Only public media that `yt-dlp` can access is supported.
- Private, deleted, age-restricted, region-restricted, or login-gated media may fail.
- The backend endpoint is synchronous and has no job queue, cancellation, authentication, or rate limiting.
- Batch progress and transcripts exist only in browser memory and are lost on refresh.
- No transcript history, persistence, summarization, or speaker separation is implemented.
- Source-platform changes can temporarily break extraction until `yt-dlp` is updated.

## Privacy

The submitted URL is sent to the VidGist backend. The video's audio is downloaded into a temporary directory and sent to OpenAI for transcription. VidGist does not intentionally persist the audio or returned transcript, but deployments must still follow the privacy and retention policies of the video source, hosting provider, and OpenAI account.
