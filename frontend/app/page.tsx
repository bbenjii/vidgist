"use client";

import { ClipboardEvent, FormEvent, KeyboardEvent, useRef, useState } from "react";

type TranscriptState = "processing" | "success" | "error";

type TranscriptResponse = {
  transcript?: unknown;
};

interface TranscriptEntry {
  id: string;
  url: string;
  state: TranscriptState;
  text: string;
  copied: boolean;
}

function shortUrl(url: string) {
  try {
    const parsedUrl = new URL(url);
    const path = parsedUrl.pathname.replace(/\/$/, "");
    const shortPath = path.length > 24 ? `${path.slice(0, 24)}…` : path;
    return parsedUrl.hostname.replace("www.", "") + shortPath;
  } catch {
    return url.length > 36 ? `${url.slice(0, 36)}…` : url;
  }
}

export default function Home() {
  const [inputValue, setInputValue] = useState("");
  const [queuedUrls, setQueuedUrls] = useState<string[]>([]);
  const [entries, setEntries] = useState<TranscriptEntry[]>([]);
  const [globalError, setGlobalError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function addUrl(rawUrl: string) {
    const url = rawUrl.trim();
    if (!url) return;

    setQueuedUrls((currentUrls) =>
      currentUrls.includes(url) ? currentUrls : [...currentUrls, url],
    );
    setInputValue("");
    setGlobalError("");
  }

  function removeUrl(url: string) {
    setQueuedUrls((currentUrls) => currentUrls.filter((currentUrl) => currentUrl !== url));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === " " || event.key === "Tab") {
      if (inputValue.trim()) {
        event.preventDefault();
        addUrl(inputValue);
      }
    } else if (event.key === "Backspace" && !inputValue && queuedUrls.length > 0) {
      setQueuedUrls((currentUrls) => currentUrls.slice(0, -1));
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const pastedUrls = event.clipboardData.getData("text").split(/[\n\s,]+/).filter(Boolean);

    if (pastedUrls.length > 1) {
      event.preventDefault();
      setQueuedUrls((currentUrls) => [...new Set([...currentUrls, ...pastedUrls])]);
      setInputValue("");
      setGlobalError("");
    }
  }

  async function handleTranscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const allUrls = [
      ...new Set(inputValue.trim() ? [...queuedUrls, inputValue.trim()] : queuedUrls),
    ];

    if (allUrls.length === 0 || isProcessing) {
      if (allUrls.length === 0) setGlobalError("Paste at least one video URL.");
      return;
    }

    const newEntries: TranscriptEntry[] = allUrls.map((url) => ({
      id: crypto.randomUUID(),
      url,
      state: "processing",
      text: "",
      copied: false,
    }));

    setInputValue("");
    setQueuedUrls([]);
    setGlobalError("");
    setIsProcessing(true);
    setEntries((currentEntries) => [...newEntries, ...currentEntries]);

    for (const entry of newEntries) {
      try {
        const response = await fetch("/api/transcript", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: entry.url }),
        });
        const data = (await response.json()) as TranscriptResponse;

        if (!response.ok || typeof data.transcript !== "string") {
          throw new Error("Transcript request failed");
        }

        const transcript = data.transcript;
        setEntries((currentEntries) =>
          currentEntries.map((currentEntry) =>
            currentEntry.id === entry.id
              ? { ...currentEntry, state: "success", text: transcript }
              : currentEntry,
          ),
        );
      } catch {
        setEntries((currentEntries) =>
          currentEntries.map((currentEntry) =>
            currentEntry.id === entry.id ? { ...currentEntry, state: "error" } : currentEntry,
          ),
        );
      }
    }

    setIsProcessing(false);
  }

  async function handleCopy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setEntries((currentEntries) =>
        currentEntries.map((entry) => (entry.id === id ? { ...entry, copied: true } : entry)),
      );
      window.setTimeout(() => {
        setEntries((currentEntries) =>
          currentEntries.map((entry) =>
            entry.id === id ? { ...entry, copied: false } : entry,
          ),
        );
      }, 2000);
    } catch {
      setEntries((currentEntries) =>
        currentEntries.map((entry) => (entry.id === id ? { ...entry, copied: false } : entry)),
      );
    }
  }

  function handleDismiss(id: string) {
    setEntries((currentEntries) => currentEntries.filter((entry) => entry.id !== id));
  }

  const canSubmit = queuedUrls.length > 0 || inputValue.trim().length > 0;

  return (
    <main className="flex min-h-screen flex-col items-center justify-start px-6 pb-20 pt-20">
      <header className="mb-10 text-center">
        <div className="mb-3 flex items-baseline justify-center gap-2">
          <span className="font-serif text-5xl leading-none tracking-tight text-foreground">
            VidGist
          </span>
          <span className="pb-1 font-mono text-xs uppercase tracking-[0.25em] text-accent">
            beta
          </span>
        </div>
        <p className="font-sans text-base font-light text-muted-foreground">
          Turn any short-form video into text.
        </p>
      </header>

      <div className="w-full max-w-2xl">
        <form onSubmit={handleTranscribe}>
          <div
            className={`flex flex-wrap gap-2 rounded-xl border px-4 py-3 transition-all duration-200 ${
              globalError ? "border-error" : "border-border"
            } bg-muted`}
            onClick={() => inputRef.current?.focus()}
          >
            {queuedUrls.map((url) => (
              <span
                key={url}
                className="flex shrink-0 items-center gap-1.5 rounded-md border border-accent/25 bg-[rgba(111,145,168,0.12)] px-2.5 py-1 font-mono text-xs text-accent"
              >
                {shortUrl(url)}
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    removeUrl(url);
                  }}
                  className="cursor-pointer leading-none text-accent opacity-50 transition-opacity hover:opacity-100"
                  aria-label={`Remove ${url}`}
                >
                  ×
                </button>
              </span>
            ))}

            <div className="flex min-w-48 flex-1 items-center gap-2">
              <input
                ref={inputRef}
                type="url"
                value={inputValue}
                onChange={(event) => {
                  setInputValue(event.target.value);
                  setGlobalError("");
                }}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                onBlur={() => {
                  if (inputValue.trim()) addUrl(inputValue);
                }}
                placeholder={
                  queuedUrls.length === 0
                    ? "Paste a video URL — Instagram, TikTok, YouTube…"
                    : "Add another URL…"
                }
                aria-label="Video URL"
                className="flex-1 bg-transparent font-sans text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
              <button
                type="submit"
                disabled={!canSubmit || isProcessing}
                className="shrink-0 cursor-pointer rounded-lg bg-accent px-5 py-2 font-sans text-sm font-medium text-background transition-all duration-150 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:brightness-100"
              >
                Transcribe
              </button>
            </div>
          </div>
        </form>

        {queuedUrls.length > 1 && (
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            {queuedUrls.length} URLs queued — press Enter or click Transcribe
          </p>
        )}
        {globalError && (
          <p role="alert" className="mt-2 font-sans text-sm text-error-foreground">
            {globalError}
          </p>
        )}
      </div>

      {entries.length > 0 && (
        <div className="mt-12 flex w-full max-w-2xl flex-col gap-8">
          {entries.map((entry) => (
            <TranscriptCard
              key={entry.id}
              entry={entry}
              onCopy={handleCopy}
              onDismiss={handleDismiss}
            />
          ))}
        </div>
      )}

      <footer className="mt-auto pt-16 text-center font-mono text-xs text-muted-foreground">
        Supports Instagram · TikTok · YouTube · X
      </footer>
    </main>
  );
}

function TranscriptCard({
  entry,
  onCopy,
  onDismiss,
}: {
  entry: TranscriptEntry;
  onCopy: (id: string, text: string) => void;
  onDismiss: (id: string) => void;
}) {
  return (
    <article className="animate-fade-in">
      <div className="mb-5 flex items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <h2 className="shrink-0 font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Transcript
          </h2>
          <span
            className="truncate font-mono text-xs text-muted-foreground opacity-50"
            title={entry.url}
          >
            {shortUrl(entry.url)}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {entry.state === "success" && (
            <button
              type="button"
              onClick={() => onCopy(entry.id, entry.text)}
              className={`cursor-pointer rounded-md border px-3 py-1.5 font-sans text-xs transition-all duration-150 ${
                entry.copied
                  ? "border-accent bg-accent text-background"
                  : "border-accent-dim bg-transparent text-accent"
              }`}
            >
              {entry.copied ? "Copied!" : "Copy"}
            </button>
          )}
          <button
            type="button"
            onClick={() => onDismiss(entry.id)}
            className="cursor-pointer rounded-md border border-border bg-transparent px-3 py-1.5 font-sans text-xs text-muted-foreground transition-colors duration-150 hover:border-muted-foreground hover:text-foreground"
          >
            Dismiss
          </button>
        </div>
      </div>

      {entry.state === "processing" && (
        <div role="status" className="flex items-center gap-3 py-4">
          <Spinner />
          <span className="font-mono text-sm text-muted-foreground">Transcribing video…</span>
        </div>
      )}

      {entry.state === "error" && (
        <p role="alert" className="py-2 font-sans text-sm text-error-foreground">
          Unable to transcribe this video. Check the URL and try again.
        </p>
      )}

      {entry.state === "success" && (
        <div className="whitespace-pre-wrap font-mono text-sm font-light leading-[1.9] text-foreground opacity-90">
          {entry.text}
        </div>
      )}
    </article>
  );
}

function Spinner() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      className="shrink-0 animate-spin text-accent"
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
