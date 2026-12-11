import { extractDomain } from "@/lib/utils/url";

interface ErrorStateProps {
  stage: "scrape" | "summarize";
  targetUrl: string;
  message: string;
  onRetry: () => void;
  onDismiss: () => void;
}

export function ErrorState({
  stage,
  targetUrl,
  message,
  onRetry,
  onDismiss,
}: ErrorStateProps) {
  const domain = extractDomain(targetUrl);

  return (
    <section
      id="brief-output"
      role="alert"
      aria-live="assertive"
      className="rounded-md border border-rule bg-surface shadow-[0_1px_3px_rgba(23,22,20,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-6 py-4 sm:px-9">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-error">
            {stage === "scrape" ? "Extraction Failed" : "Summarization Failed"}
          </span>
          <span aria-hidden="true" className="h-3 w-px bg-rule-strong" />
          <span className="truncate font-mono text-xs text-ink-secondary">
            {domain}
          </span>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-medium text-ink-muted underline decoration-rule-strong underline-offset-3 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          View sample brief
        </button>
      </div>

      <div className="px-6 py-7 sm:px-9 sm:py-8">
        <h2 className="font-serif text-[1.5rem] font-normal leading-[1.25] tracking-[-0.02em] text-ink sm:text-[1.75rem]">
          {stage === "scrape"
            ? "Could not retrieve webpage content"
            : "Could not generate AI summary"}
        </h2>

        <p className="mt-3 max-w-[64ch] text-[0.96875rem] leading-[1.65] text-ink-secondary">
          {message}
        </p>

        <p className="mt-2 truncate font-mono text-xs text-ink-muted">
          {targetUrl}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-rule pt-5">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-9 items-center justify-center rounded border border-transparent bg-ink px-4 text-xs font-medium tracking-[0.01em] text-surface transition-colors hover:bg-ink-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Try again
          </button>

          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex h-9 items-center justify-center rounded border border-rule-strong bg-paper px-4 text-xs font-medium text-ink transition-colors hover:border-ink hover:bg-paper-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            Reset
          </button>
        </div>
      </div>
    </section>
  );
}
