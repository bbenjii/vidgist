from contextlib import contextmanager
from pathlib import Path
import tempfile
import uvicorn
from typing import BinaryIO, Iterator

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from openai import OpenAI
from pydantic import BaseModel, HttpUrl, field_validator
import yt_dlp

load_dotenv()

app = FastAPI()

SUPPORTED_VIDEO_DOMAINS = (
    "instagram.com",
    "tiktok.com",
    "youtube.com",
    "youtu.be",
    "x.com",
    "twitter.com",
)


@app.get("/")
async def root():
    return {"message": "Hello World"}


@app.get("/hello/{name}")
async def say_hello(name: str):
    return {"message": f"Hello {name}"}


class TranscriptRequest(BaseModel):
    url: HttpUrl

    @field_validator("url")
    @classmethod
    def require_supported_video_url(cls, url: HttpUrl) -> HttpUrl:
        host = (url.host or "").lower()
        is_supported = any(
            host == domain or host.endswith(f".{domain}")
            for domain in SUPPORTED_VIDEO_DOMAINS
        )
        if not is_supported:
            raise ValueError(
                "url must point to Instagram, TikTok, YouTube, X, or Twitter"
            )
        return url


class TranscriptResponse(BaseModel):
    transcript: str


@contextmanager
def download_video_audio(url: str) -> Iterator[BinaryIO]:
    with tempfile.TemporaryDirectory() as temp_dir:
        output_dir = Path(temp_dir)
        options = {
            "format": "bestaudio/best",
            "outtmpl": str(output_dir / "%(id)s.%(ext)s"),
            "postprocessors": [
                {
                    "key": "FFmpegExtractAudio",
                    "preferredcodec": "mp3",
                }
            ],
            "quiet": True,
        }

        with yt_dlp.YoutubeDL(options) as downloader:
            info = downloader.extract_info(url, download=True)

        audio_path = output_dir / f"{info['id']}.mp3"
        with audio_path.open("rb") as audio_file:
            yield audio_file


def transcribe_video_url(url: str) -> str:
    with download_video_audio(url) as audio_file:
        transcription = OpenAI().audio.transcriptions.create(
            model="gpt-4o-transcribe",
            file=audio_file,
        )
    return transcription.text


@app.post("/transcript", response_model=TranscriptResponse)
def create_transcript(request: TranscriptRequest) -> TranscriptResponse:
    try:
        transcript = transcribe_video_url(str(request.url))
    except yt_dlp.utils.DownloadError as error:
        raise HTTPException(
            status_code=422,
            detail="The video media could not be downloaded.",
        ) from error
    except (OSError, KeyError) as error:
        raise HTTPException(
            status_code=500,
            detail="The downloaded media could not be processed.",
        ) from error

    return TranscriptResponse(transcript=transcript)

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
