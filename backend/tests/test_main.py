import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from pydantic import ValidationError

from main import TranscriptRequest, app


class TranscriptRequestTests(unittest.TestCase):
    def test_accepts_supported_platform_urls(self) -> None:
        urls = (
            "https://www.instagram.com/reel/example/",
            "https://vm.tiktok.com/example/",
            "https://www.tiktok.com/@creator/video/1234567890",
            "https://www.youtube.com/watch?v=example",
            "https://youtu.be/example",
            "https://x.com/creator/status/1234567890",
            "https://mobile.twitter.com/creator/status/1234567890",
        )

        for url in urls:
            with self.subTest(url=url):
                self.assertEqual(str(TranscriptRequest(url=url).url), url)

    def test_rejects_unsupported_and_lookalike_domains(self) -> None:
        urls = (
            "https://example.com/video",
            "https://youtube.com.example.com/watch?v=example",
            "https://notinstagram.com/reel/example",
            "https://x.com.example.org/creator/status/1234567890",
        )

        for url in urls:
            with self.subTest(url=url):
                with self.assertRaises(ValidationError):
                    TranscriptRequest(url=url)


class TranscriptEndpointTests(unittest.TestCase):
    def setUp(self) -> None:
        self.client = TestClient(app)

    def test_returns_transcript_for_each_supported_platform(self) -> None:
        urls = (
            "https://www.instagram.com/reel/example/",
            "https://www.tiktok.com/@creator/video/1234567890",
            "https://youtu.be/example",
            "https://x.com/creator/status/1234567890",
        )

        with patch("main.transcribe_video_url", return_value="Test transcript") as transcribe:
            for url in urls:
                with self.subTest(url=url):
                    response = self.client.post("/transcript", json={"url": url})

                    self.assertEqual(response.status_code, 200)
                    self.assertEqual(response.json(), {"transcript": "Test transcript"})

            self.assertEqual(transcribe.call_count, len(urls))

    def test_rejects_an_unsupported_platform(self) -> None:
        response = self.client.post(
            "/transcript",
            json={"url": "https://example.com/video"},
        )

        self.assertEqual(response.status_code, 422)


if __name__ == "__main__":
    unittest.main()
