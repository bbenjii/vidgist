# VidGist frontend

Next.js frontend for submitting video URLs to the VidGist FastAPI backend and displaying the returned transcript.

## Local development

1. Start FastAPI on port `8000` from the repository's `backend` directory.
2. Copy `.env.example` to `.env.local` if the backend uses a different URL.
3. Install and start the frontend:

   ```bash
   npm install
   npm run dev
   ```

The browser sends requests to the same-origin `/api/transcript` route. Next.js forwards those requests to `${FASTAPI_URL}/transcript`; `FASTAPI_URL` defaults to `http://127.0.0.1:8000`.
