import Link from "next/link";

export function Navbar() {
  return (
    <header className="sticky top-0 z-20 border-b border-rule bg-paper/95 backdrop-blur-[2px]">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <div className="flex min-w-0 items-baseline gap-3">
          <Link
            href="/"
            className="inline-flex items-baseline gap-1.5 text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            <span className="font-serif text-[1.375rem] font-medium tracking-[-0.025em]">
              WebBrief
            </span>
            <span className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.1em] text-accent">
              AI
            </span>
          </Link>
          <span
            aria-hidden="true"
            className="hidden h-3.5 w-px bg-rule-strong sm:inline-block"
          />
          <p className="hidden truncate text-xs tracking-[0.01em] text-ink-muted sm:block">
            Web content extraction &amp; summarization
          </p>
        </div>

        <nav aria-label="Primary" className="flex items-center gap-5 sm:gap-6">
          <a
            href="#reader"
            className="text-sm text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            Reader
          </a>
          <a
            href="#brief-output"
            className="text-sm text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
          >
            Brief
          </a>
        </nav>
      </div>
    </header>
  );
}
