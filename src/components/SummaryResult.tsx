"use client";

import { useEffect, useRef, useState } from "react";
import type { BriefSummary } from "@/types/brief";

interface SummaryResultProps {
  brief: BriefSummary;
}

function formatSummaryForClipboard(brief: BriefSummary): string {
  const takeawaysBlock = brief.takeaways
    .map((item, index) => `${index + 1}. ${item}`)
    .join("\n");

  return [
    brief.title,
    `Source: ${brief.domain} (${brief.sourceUrl})`,
    "",
    brief.summaryHeading,
    brief.summary,
    "",
    "Key Takeaways",
    takeawaysBlock,
  ].join("\n");
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy copy fallback.
    }
  }

  if (typeof document === "undefined") {
    return false;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }

  document.body.removeChild(textarea);
  return copied;
}

export function SummaryResult({ brief }: SummaryResultProps) {
  const [copiedBriefId, setCopiedBriefId] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const copied = copiedBriefId === brief.id;

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    const formatted = formatSummaryForClipboard(brief);
    const ok = await copyTextToClipboard(formatted);
    if (!ok) return;

    const targetId = brief.id;
    setCopiedBriefId(targetId);
    if (copyTimerRef.current) {
      clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = setTimeout(() => {
      setCopiedBriefId((current) => (current === targetId ? null : current));
      copyTimerRef.current = null;
    }, 2000);
  }

  return (
    <article
      id="brief-output"
      aria-labelledby="brief-title"
      className="rounded-md border border-rule bg-surface shadow-[0_1px_3px_rgba(23,22,20,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-6 py-4 sm:px-9">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-accent">
            {brief.isSample ? "Sample Brief" : "AI Brief"}
          </span>
          <span aria-hidden="true" className="h-3 w-px bg-rule-strong" />
          <a
            href={brief.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-w-0 items-center gap-1.5 font-mono text-xs text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          >
            <span className="truncate">{brief.domain}</span>
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="shrink-0 text-ink-muted"
            >
              <path
                d="M6.5 3.5h6v6M12.5 3.5L5 11"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </a>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-live="polite"
          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
            copied
              ? "border-success/30 bg-success/8 text-success"
              : "border-rule-strong bg-paper text-ink hover:border-ink hover:bg-paper-muted"
          }`}
        >
          {copied ? (
            <>
              <svg
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M3.5 8.5l3 3 6-6.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span>Copied</span>
            </>
          ) : (
            <>
              <svg
                width="13"
                height="13"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="5.5"
                  y="5.5"
                  width="7.5"
                  height="8"
                  rx="1"
                  stroke="currentColor"
                  strokeWidth="1.35"
                />
                <path
                  d="M10.5 5.5V3.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h2"
                  stroke="currentColor"
                  strokeWidth="1.35"
                />
              </svg>
              <span>Copy summary</span>
            </>
          )}
        </button>
      </div>

      <div className="px-6 py-7 sm:px-9 sm:py-9">
        <h2
          id="brief-title"
          className="font-serif text-[1.625rem] font-normal leading-[1.2] tracking-[-0.02em] text-ink sm:text-[2rem]"
        >
          {brief.title}
        </h2>

        <p className="mt-2 truncate font-mono text-xs text-ink-muted">
          {brief.sourceUrl}
        </p>

        <section aria-labelledby="summary-heading" className="mt-7 border-t border-rule pt-6">
          <h3
            id="summary-heading"
            className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted"
          >
            {brief.summaryHeading}
          </h3>
          <p className="mt-3 max-w-[66ch] text-[1.03125rem] leading-[1.72] text-ink-secondary">
            {brief.summary}
          </p>
        </section>

        <section aria-labelledby="takeaways-heading" className="mt-8">
          <h3
            id="takeaways-heading"
            className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted"
          >
            Key Takeaways
          </h3>
          <ol className="mt-3 divide-y divide-rule border-t border-b border-rule">
            {brief.takeaways.map((takeaway, index) => (
              <li
                key={`${index}-${takeaway}`}
                className="grid grid-cols-[1.75rem_1fr] items-baseline gap-3 py-3.5 sm:grid-cols-[2.25rem_1fr]"
              >
                <span className="font-mono text-xs font-medium text-accent">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="text-[0.96875rem] leading-[1.6] text-ink">
                  {takeaway}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </article>
  );
}
