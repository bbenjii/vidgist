"use client";

import { FormEvent, useRef, useState } from "react";

type AppState = "idle" | "processing" | "success" | "error";

type TranscriptResponse = {
  transcript?: unknown;
};

export default function Home() {
  const [url, setUrl] = useState("");
  const [state, setState] = useState<AppState>("idle");
  const [transcript, setTranscript] = useState("");
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isProcessing = state === "processing";

  async function handleTranscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedUrl = url.trim();
    if (!trimmedUrl || isProcessing) return;

    setState("processing");
    setTranscript("");
    setCopied(false);

    try {
      const response = await fetch("/api/transcript", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmedUrl }),
      });
      const data = (await response.json()) as TranscriptResponse;

      if (!response.ok || typeof data.transcript !== "string") {
        throw new Error("Transcript request failed");
      }

      setTranscript(data.transcript);
      setState("success");
    } catch {
      setState("error");
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(transcript);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function handleReset() {
    setState("idle");
    setTranscript("");
    setUrl("");
    setCopied(false);
    window.setTimeout(() => inputRef.current?.focus(), 50);
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-start px-6 pb-16 pt-24">
      <header className="mb-12 text-center">
        <div className="mb-3 flex items-baseline justify-center gap-2">
          <span className="font-serif text-5xl leading-none tracking-tight text-foreground">
            VidGist
          </span>
          <span className="pb-1 font-mono text-xs uppercase tracking-[0.25em] text-accent">
            beta
          </span>
        </div>
        <p className="font-sans text-base font-light tracking-[0.01em] text-muted-foreground">
          Turn any short-form video into text.
        </p>
      </header>

      <div className="w-full max-w-2xl">
        <form
          onSubmit={handleTranscribe}
          className={`flex overflow-hidden rounded-xl border bg-muted transition-all duration-200 ${
            state === "error" ? "border-error" : "border-border"
          } ${isProcessing ? "ring-2 ring-accent-dim" : ""}`}
        >
          <input
            ref={inputRef}
            type="url"
            value={url}
            onChange={(event) => {
              setUrl(event.target.value);
              if (state === "error") setState("idle");
            }}
            placeholder="Paste a video URL — Instagram, TikTok, YouTube…"
            disabled={isProcessing}
            autoFocus
            required
            aria-label="Video URL"
            className="min-w-0 flex-1 bg-transparent px-5 py-4 font-sans text-sm text-foreground outline-none transition-opacity placeholder:text-muted-foreground disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isProcessing || !url.trim()}
            className="shrink-0 cursor-pointer border-l border-black/20 bg-accent px-6 py-4 font-sans text-sm font-medium tracking-wide text-background transition-all duration-150 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:brightness-100"
          >
            Transcribe
          </button>
        </form>

        {state === "error" && (
          <p role="alert" className="mt-3 font-sans text-sm text-error-foreground">
            Unable to transcribe this video. Check the URL and try again.
          </p>
        )}

        {isProcessing && (
          <div role="status" className="mt-10 flex flex-col items-center gap-4">
            <Spinner />
            <p className="font-mono text-sm tracking-wide text-muted-foreground">
              Transcribing video…
            </p>
          </div>
        )}
      </div>

      {state === "success" && transcript && (
        <section aria-labelledby="transcript-heading" className="animate-fade-in mt-12 w-full max-w-2xl">
          <div className="mb-6 flex items-center justify-between border-b border-border pb-4">
            <h2
              id="transcript-heading"
              className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground"
            >
              Transcript
            </h2>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="cursor-pointer rounded-md border border-border bg-transparent px-3 py-1.5 font-sans text-xs text-muted-foreground transition-colors duration-150 hover:border-muted-foreground hover:text-foreground"
              >
                New
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className={`cursor-pointer rounded-md border px-3 py-1.5 font-sans text-xs transition-all duration-150 ${
                  copied
                    ? "border-accent bg-accent text-background"
                    : "border-accent-dim bg-transparent text-accent"
                }`}
              >
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>
          </div>

          <div className="whitespace-pre-wrap font-mono text-sm font-light leading-[1.9] text-foreground opacity-90">
            {transcript}
          </div>
        </section>
      )}

      <footer className="mt-auto pt-16 text-center font-mono text-xs text-muted-foreground">
        Supports Instagram · TikTok · YouTube · X
      </footer>
    </main>
  );
}

function Spinner() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      className="animate-spin text-accent"
      aria-hidden="true"
    >
      <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.15" />
      <path
        d="M10 2a8 8 0 0 1 8 8"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
