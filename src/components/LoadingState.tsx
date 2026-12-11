import { extractDomain } from "@/lib/utils/url";
import type { ProcessingPhase } from "@/types/brief";

interface LoadingStateProps {
  phase: Extract<ProcessingPhase, "extracting" | "summarizing">;
  targetUrl: string;
  onCancel: () => void;
}

export function LoadingState({
  phase,
  targetUrl,
  onCancel,
}: LoadingStateProps) {
  const domain = extractDomain(targetUrl);
  const isSummarizing = phase === "summarizing";

  return (
    <section
      id="brief-output"
      aria-live="polite"
      aria-busy="true"
      aria-label="Processing webpage"
      className="rounded-md border border-rule bg-surface shadow-[0_1px_3px_rgba(23,22,20,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-6 py-4 sm:px-9">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-accent animate-pulse"
          />
          <p className="text-sm font-medium text-ink">
            {isSummarizing
              ? "Summarizing extracted content..."
              : "Extracting readable webpage content..."}
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-medium text-ink-muted underline decoration-rule-strong underline-offset-3 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          Cancel
        </button>
      </div>

      <div className="px-6 py-7 sm:px-9 sm:py-8">
        <div className="mb-7 flex flex-col gap-2.5 border-b border-rule pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 font-mono text-xs text-ink-secondary">
            <span className="uppercase tracking-[0.12em] text-ink-muted">
              Source
            </span>
            <span aria-hidden="true" className="text-rule-strong">
              /
            </span>
            <span className="truncate">{domain}</span>
          </div>

          <ol className="flex flex-wrap items-center gap-4 text-xs">
            <li className="flex items-center gap-1.5 text-ink">
              <span className="font-mono text-[11px] text-accent">
                {isSummarizing ? "Done" : "01"}
              </span>
              <span className={isSummarizing ? "text-ink-muted" : "font-medium"}>
                Extract content
              </span>
            </li>
            <li aria-hidden="true" className="text-rule-strong">
              /
            </li>
            <li
              className={`flex items-center gap-1.5 ${
                isSummarizing ? "font-medium text-ink" : "text-ink-muted"
              }`}
            >
              <span className="font-mono text-[11px] text-accent">02</span>
              <span>Generate brief</span>
            </li>
          </ol>
        </div>

        <div aria-hidden="true" className="space-y-6 animate-pulse">
          <div className="space-y-2.5">
            <div className="h-7 w-4/5 rounded-sm bg-paper-muted" />
            <div className="h-7 w-3/5 rounded-sm bg-paper-muted" />
          </div>

          <div className="space-y-2.5 border-t border-rule pt-6">
            <div className="h-3 w-20 rounded-sm bg-paper-muted" />
            <div className="h-4 w-full rounded-sm bg-paper-muted" />
            <div className="h-4 w-11/12 rounded-sm bg-paper-muted" />
            <div className="h-4 w-5/6 rounded-sm bg-paper-muted" />
          </div>

          <div className="space-y-3 pt-2">
            <div className="h-3 w-28 rounded-sm bg-paper-muted" />
            <div className="h-4 w-full rounded-sm bg-paper-muted" />
            <div className="h-4 w-10/12 rounded-sm bg-paper-muted" />
            <div className="h-4 w-9/12 rounded-sm bg-paper-muted" />
          </div>
        </div>
      </div>
    </section>
  );
}
