# VidGist frontend

Next.js frontend for submitting one or more video URLs to the VidGist FastAPI backend and displaying each returned transcript.

## Local development

1. Start FastAPI on port `8000` from the repository's `backend` directory.
2. Copy `.env.example` to `.env.local` if the backend uses a different URL.
3. Install and start the frontend:

   ```bash
   npm install
   npm run dev
   ```

The browser processes pasted URLs sequentially through the same-origin `/api/transcript` route. Next.js forwards each request to `${FASTAPI_URL}/transcript`; `FASTAPI_URL` defaults to `http://127.0.0.1:8000`.
