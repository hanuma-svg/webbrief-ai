export function Footer() {
  return (
    <footer className="mt-auto border-t border-rule bg-paper">
      <div className="mx-auto flex max-w-4xl flex-col items-start justify-between gap-2 px-5 py-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:px-8">
        <div className="flex items-baseline gap-2">
          <span className="font-serif text-sm font-medium text-ink">
            WebBrief AI
          </span>
          <span aria-hidden="true" className="text-rule-strong">
            ·
          </span>
          <span>Editorial web content summarization</span>
        </div>
        <p>© 2026 WebBrief AI. All rights reserved.</p>
      </div>
    </footer>
  );
}
