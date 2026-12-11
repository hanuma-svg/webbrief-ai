export function HeroSection() {
  return (
    <section id="reader" aria-labelledby="hero-heading" className="pt-10 pb-7 sm:pt-14 sm:pb-9">
      <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-accent">
        Article Distillation
      </p>
      <h1
        id="hero-heading"
        className="mt-3 max-w-2xl font-serif text-[2.25rem] font-normal leading-[1.08] tracking-[-0.025em] text-ink sm:text-[3rem]"
      >
        Turn any webpage into a clear, structured brief.
      </h1>
      <p className="mt-4 max-w-xl text-base leading-[1.65] text-ink-secondary sm:text-[1.0625rem]">
        Paste an article, essay, or documentation URL below. WebBrief AI strips
        page clutter and organizes the core ideas into a concise summary and
        key takeaways.
      </p>
    </section>
  );
}
