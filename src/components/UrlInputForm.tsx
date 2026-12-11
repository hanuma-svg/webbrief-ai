"use client";

import type { FormEvent } from "react";
import type { SampleUrlOption } from "@/lib/mock/briefs";

interface UrlInputFormProps {
  value: string;
  error: string | null;
  isProcessing: boolean;
  sampleOptions: SampleUrlOption[];
  onChange: (nextValue: string) => void;
  onBlur: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClear: () => void;
  onSelectSample: (sampleUrl: string) => void;
}

export function UrlInputForm({
  value,
  error,
  isProcessing,
  sampleOptions,
  onChange,
  onBlur,
  onSubmit,
  onClear,
  onSelectSample,
}: UrlInputFormProps) {
  const isEmpty = value.trim().length === 0;
  const isDisabled = isEmpty || isProcessing;

  return (
    <section aria-label="Webpage URL input" className="pb-8 sm:pb-10">
      <form onSubmit={onSubmit} noValidate>
        <div
          className={`flex flex-col gap-2 rounded-md border bg-surface p-2 shadow-[0_1px_2px_rgba(23,22,20,0.04)] transition-colors sm:flex-row sm:items-center ${
            error
              ? "border-error focus-within:border-error"
              : "border-rule-strong focus-within:border-ink"
          }`}
        >
          <label htmlFor="url-input" className="sr-only">
            Webpage URL
          </label>

          <div className="relative flex flex-1 items-center">
            <input
              id="url-input"
              name="url"
              type="url"
              inputMode="url"
              autoComplete="url"
              spellCheck={false}
              value={value}
              onChange={(event) => onChange(event.target.value)}
              onBlur={onBlur}
              disabled={isProcessing}
              placeholder="https://example.com/article"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "url-error" : "url-help"}
              className="w-full bg-transparent px-3 py-2.5 pr-9 font-mono text-sm text-ink placeholder:text-ink-muted focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:text-[0.9375rem]"
            />

            {!isEmpty && !isProcessing && (
              <button
                type="button"
                onClick={onClear}
                aria-label="Clear URL"
                className="absolute right-1.5 inline-flex h-7 w-7 items-center justify-center rounded text-ink-muted transition-colors hover:bg-paper-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 4l8 8M12 4l-8 8"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={isDisabled}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded border border-transparent bg-ink px-5 text-sm font-medium tracking-[0.01em] text-surface transition-colors hover:bg-ink-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:cursor-not-allowed disabled:border-rule disabled:bg-paper-muted disabled:text-ink-muted sm:px-6"
          >
            {isProcessing ? "Summarizing..." : "Summarize"}
          </button>
        </div>

        <div className="mt-2.5 min-h-[1.25rem]">
          {error ? (
            <p
              id="url-error"
              role="alert"
              className="flex items-center gap-1.5 text-sm text-error"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <circle
                  cx="8"
                  cy="8"
                  r="6.25"
                  stroke="currentColor"
                  strokeWidth="1.35"
                />
                <path
                  d="M8 4.75v3.75M8 11.25h.01"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              <span>{error}</span>
            </p>
          ) : (
            <div
              id="url-help"
              className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-muted"
            >
              <span>Enter an http:// or https:// webpage address.</span>
              <span aria-hidden="true" className="hidden text-rule-strong sm:inline">
                |
              </span>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span>Try a sample:</span>
                {sampleOptions.map((sample) => (
                  <button
                    key={sample.url}
                    type="button"
                    disabled={isProcessing}
                    onClick={() => onSelectSample(sample.url)}
                    className="underline decoration-rule-strong underline-offset-3 transition-colors hover:text-ink hover:decoration-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:pointer-events-none disabled:opacity-50"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </form>
    </section>
  );
}
