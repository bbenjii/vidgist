"use client";

import { ClipboardEvent, FormEvent, KeyboardEvent, useRef, useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";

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

  function handleClearUrls() {
    setInputValue("");
    setQueuedUrls([]);
    setGlobalError("");
    inputRef.current?.focus();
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

  const hasPendingUrls = queuedUrls.length > 0 || inputValue.length > 0;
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
              <Badge
                key={url}
                variant="outline"
                className="flex shrink-0 items-center gap-1.5 rounded-md border border-accent/25 bg-[rgba(111,145,168,0.12)] px-2.5 py-1 font-mono text-xs text-accent"
              >
                {shortUrl(url)}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={(event) => {
                    event.stopPropagation();
                    removeUrl(url);
                  }}
                  className="-mr-1 size-4 cursor-pointer rounded-sm p-0 leading-none text-accent opacity-50 transition-opacity hover:bg-transparent hover:text-accent hover:opacity-100"
                  aria-label={`Remove ${url}`}
                >
                  ×
                </Button>
              </Badge>
            ))}

            <div className="flex min-w-48 flex-1 items-center gap-2">
              <Input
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
                aria-invalid={Boolean(globalError)}
                className="h-auto flex-1 rounded-none border-0 bg-transparent px-0 py-0 font-sans text-sm text-foreground shadow-none outline-none placeholder:text-muted-foreground focus-visible:border-transparent focus-visible:ring-0 dark:bg-transparent md:text-sm"
              />
              {hasPendingUrls && (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={handleClearUrls}
                  className="shrink-0 cursor-pointer border-border bg-transparent px-3 font-sans text-sm text-muted-foreground hover:border-muted-foreground hover:bg-transparent hover:text-foreground"
                >
                  Clear
                </Button>
              )}
              <Button
                type="submit"
                size="lg"
                disabled={!canSubmit || isProcessing}
                className="shrink-0 cursor-pointer bg-accent px-5 font-sans text-sm font-medium text-background hover:bg-accent hover:brightness-110 disabled:opacity-30 disabled:hover:brightness-100"
              >
                Transcribe
              </Button>
            </div>
          </div>
        </form>

        {queuedUrls.length > 1 && (
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            {queuedUrls.length} URLs queued — press Enter or click Transcribe
          </p>
        )}
        {globalError && (
          <Alert className="mt-2 border-0 bg-transparent p-0 text-error-foreground">
            <AlertDescription className="font-sans text-sm text-error-foreground">
              {globalError}
            </AlertDescription>
          </Alert>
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
    <Card role="article" className="animate-fade-in gap-0 overflow-visible rounded-none bg-transparent py-0 ring-0">
      <CardHeader className="flex flex-row items-center justify-between gap-4 px-0 pb-4">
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
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onCopy(entry.id, entry.text)}
              className={`cursor-pointer px-3 font-sans text-xs ${
                entry.copied
                  ? "border-accent bg-accent text-background"
                  : "border-accent-dim bg-transparent text-accent hover:bg-transparent hover:text-accent"
              }`}
            >
              {entry.copied ? "Copied!" : "Copy"}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onDismiss(entry.id)}
            className="cursor-pointer border-border bg-transparent px-3 font-sans text-xs text-muted-foreground hover:border-muted-foreground hover:bg-transparent hover:text-foreground"
          >
            Dismiss
          </Button>
        </div>
      </CardHeader>
      <Separator />

      <CardContent className="px-0 pt-5">
        {entry.state === "processing" && (
          <div role="status" className="flex items-center gap-3 py-4">
            <Spinner role="presentation" aria-hidden="true" className="text-accent" />
            <span className="font-mono text-sm text-muted-foreground">Transcribing video…</span>
          </div>
        )}

        {entry.state === "error" && (
          <Alert className="border-0 bg-transparent px-0 py-2 text-error-foreground">
            <AlertDescription className="font-sans text-sm text-error-foreground">
              Unable to transcribe this video. Check the URL and try again.
            </AlertDescription>
          </Alert>
        )}

        {entry.state === "success" && (
          <div className="whitespace-pre-wrap font-mono text-sm font-light leading-[1.9] text-foreground opacity-90">
            {entry.text}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
