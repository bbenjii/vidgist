# VidGist technical documentation

## 1. System overview

VidGist is a two-service web application that converts supported public video URLs into text transcripts.

| Component | Location | Responsibility |
| --- | --- | --- |
| Browser UI | `frontend/app/page.tsx` | URL queue, batch orchestration, per-item state, transcript rendering, Copy and Dismiss actions |
| Next.js proxy | `frontend/app/api/transcript/route.ts` | Same-origin JSON endpoint that forwards requests and responses to FastAPI |
| FastAPI service | `backend/main.py` | URL validation, media download, audio conversion, OpenAI transcription, API errors |
| Backend tests | `backend/tests/test_main.py` | Supported-domain validation, lookalike rejection, and endpoint contract |
| Design reference | `frontend-design-example/` | Visual and interaction reference when present; not imported at runtime |

The frontend and backend are independently deployable. The frontend knows the backend only through the server-side `FASTAPI_URL` environment variable.

## 2. Request flow

For each queued URL:

1. The browser creates a transcript entry in the `processing` state.
2. The browser sends `POST /api/transcript` to Next.js.
3. The Next.js route handler forwards the JSON body to `${FASTAPI_URL}/transcript` with caching disabled.
4. FastAPI parses the request with `TranscriptRequest` and validates its hostname.
5. `yt-dlp` downloads the best available audio stream into a temporary directory.
6. FFmpeg converts the downloaded media to MP3.
7. The backend sends the temporary audio file to OpenAI's `gpt-4o-transcribe` model.
8. FastAPI returns `{ "transcript": "..." }`.
9. The frontend updates only the matching transcript card to `success` or `error`.
10. Exiting the temporary-directory context removes the downloaded media.

The browser processes a submitted batch sequentially. All cards are created immediately, so users can see the complete batch and the state of each URL while earlier entries are processed.

## 3. Frontend design

### 3.1 Technology

- Next.js 16 App Router.
- React 19 client component for interactive state.
- TypeScript with strict checking.
- Tailwind CSS 4.
- shadcn/ui source components using Radix UI primitives.
- DM Serif Display, DM Sans, and DM Mono through `next/font`.

### 3.2 URL queue

The input supports:

- One URL typed or pasted at a time.
- Multiple URLs separated by whitespace, newlines, or commas.
- Enter, Space, or Tab to convert the current input into a chip.
- Backspace on an empty input to remove the last queued URL.
- Individual chip removal.
- Duplicate removal before submission.

The full URL remains in state. `shortUrl()` produces presentation-only labels for chips and transcript headers.

### 3.3 Transcript state

Each `TranscriptEntry` contains:

```ts
interface TranscriptEntry {
  id: string;
  url: string;
  state: "processing" | "success" | "error";
  text: string;
  copied: boolean;
}
```

Entries use `crypto.randomUUID()` so repeated batches and repeated display labels remain independently addressable. A failed request updates only its own entry. Dismissing a processing card removes it from the UI but does not cancel the in-flight server request.

### 3.4 Proxy behavior

The route handler at `frontend/app/api/transcript/route.ts`:

- Accepts JSON via `POST`.
- Returns `400` for an invalid JSON body.
- Forwards the body without reshaping the backend contract.
- Preserves the backend status and response body.
- Uses `cache: "no-store"`.
- Returns `502` when FastAPI cannot be reached.

Keeping `FASTAPI_URL` server-side prevents backend topology from being exposed through a `NEXT_PUBLIC_*` variable and avoids direct browser-to-FastAPI CORS requirements.

## 4. Backend design

### 4.1 API contract

Endpoint:

```text
POST /transcript
Content-Type: application/json
```

Request:

```json
{
  "url": "https://www.youtube.com/watch?v=VIDEO_ID"
}
```

Success response (`200`):

```json
{
  "transcript": "The transcribed video text..."
}
```

Relevant error responses:

| Status | Source | Meaning |
| --- | --- | --- |
| `400` | Next.js proxy | Request body is not valid JSON |
| `422` | FastAPI/Pydantic | URL is malformed or has an unsupported hostname |
| `422` | FastAPI/`yt-dlp` | Supported URL was accepted but its media could not be downloaded |
| `500` | FastAPI | Downloaded media could not be located or processed |
| `502` | Next.js proxy | FastAPI is unavailable from the frontend server |

### 4.2 Hostname validation

`SUPPORTED_VIDEO_DOMAINS` currently contains:

- `instagram.com`
- `tiktok.com`
- `youtube.com`
- `youtu.be`
- `x.com`
- `twitter.com`

A hostname is accepted only when it exactly matches a supported domain or is its subdomain. This accepts hosts such as `www.youtube.com` and `vm.tiktok.com` while rejecting lookalikes such as `youtube.com.example.com` and `notinstagram.com`.

When adding a platform, update both `SUPPORTED_VIDEO_DOMAINS` and the validation/endpoint tests. Domain acceptance alone does not guarantee extraction; the installed `yt-dlp` version must also support the URL format.

### 4.3 Media lifecycle

`download_video_audio()` creates a `TemporaryDirectory`, configures `yt-dlp` to select the best audio stream, and uses the FFmpeg postprocessor to produce MP3. The MP3 file is opened only within the temporary-directory context and is removed when processing finishes or raises an exception.

`transcribe_video_url()` creates the OpenAI client from environment configuration and sends the audio file to `gpt-4o-transcribe`.

## 5. Configuration

### Backend

| Variable | Required | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | Yes | Authenticates OpenAI transcription requests |

The backend calls `load_dotenv()`, so a local `backend/.env` file is supported when the process starts from that directory. `.env` files must not be committed.

FFmpeg must be installed on the backend host and available on `PATH`.

### Frontend

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `FASTAPI_URL` | No | `http://127.0.0.1:8000` | Server-side FastAPI base URL |

Do not rename this variable to `NEXT_PUBLIC_FASTAPI_URL`; the browser does not need direct backend access.

## 6. Testing and verification

### Backend

```bash
cd backend
./.venv/bin/python -m unittest discover -s tests -v
./.venv/bin/python -m compileall -q main.py tests
```

Backend tests mock `transcribe_video_url()` so automated verification does not download media or call OpenAI.

### Frontend

```bash
cd frontend
npm run lint
npm run build
npm audit --omit=dev
```

For interaction changes, also verify these browser flows when tooling is available:

1. Paste multiple URLs and confirm chips are created without duplicates.
2. Remove a queued chip.
3. Submit a mixed-success batch and confirm each card changes independently.
4. Copy a successful transcript.
5. Dismiss processing, successful, and failed cards.
6. Confirm the layout remains usable on a narrow viewport.

## 7. Security and privacy boundaries

- The OpenAI key belongs only in the backend environment.
- The API currently has no authentication, authorization, rate limiting, request quotas, or abuse controls.
- Hostname allowlisting narrows accepted input but does not replace network egress controls.
- Submitted URLs may contain private identifiers or tracking parameters and should not be logged unnecessarily.
- Audio leaves the source platform, is temporarily stored by VidGist, and is then sent to OpenAI.
- Transcripts are held in browser memory only; there is no application database or history.
- Production deployments should use HTTPS between the browser, frontend, and backend.

## 8. Operational characteristics and limitations

- FastAPI handles transcription synchronously within the request lifecycle.
- The frontend deliberately serializes a batch, so total latency grows with the number and duration of videos.
- There is no cancellation signal from a dismissed card to the backend.
- There are no explicit frontend or backend request timeouts.
- A backend restart or browser refresh loses in-progress work.
- Private, deleted, age-restricted, region-restricted, or login-gated videos may fail.
- Source-platform changes may require a `yt-dlp` upgrade.
- Large or long videos may exceed practical download, request-duration, or transcription-service limits.
- Summarization, speaker labels, timestamps, language selection, persistence, and export formats are not implemented.

## 9. Deployment notes

The two services can be deployed separately:

1. Deploy FastAPI with Python dependencies, FFmpeg, outbound network access, a writable temporary directory, and `OPENAI_API_KEY`.
2. Deploy Next.js and set `FASTAPI_URL` to the backend's internal or public HTTPS origin.
3. Confirm the frontend server can reach FastAPI; browsers communicate only with Next.js.
4. Add authentication, rate limiting, request-size controls, and observability before exposing a paid transcription endpoint publicly.

No database migrations or persistent volumes are currently required.
