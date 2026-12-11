import type { BriefSummary } from "@/types/brief";

/**
 * Initial sample brief shown on first load before a user submits a URL,
 * plus real sample URLs users can test against the live backend pipeline.
 */

export const SAMPLE_BRIEF: BriefSummary = {
  id: "sample-design-systems",
  title: "Why Quiet Interfaces Outlast Trend-Driven Software Design",
  domain: "journal.editorialcraft.org",
  sourceUrl: "https://journal.editorialcraft.org/essays/quiet-interfaces",
  summaryHeading: "Summary",
  summary:
    "Modern digital tools often equate visual density and motion with capability, yet readers and professionals consistently stay longer with interfaces anchored by typography, clear hierarchy, and predictable structure. Drawing from print broadsheets and reference manuals, the essay argues that restraint reduces cognitive friction and lets substantive content take precedence over chrome.",
  takeaways: [
    "Typographic contrast and deliberate spacing carry hierarchy more reliably than decorative containers or heavy elevation.",
    "Consistent, understated interaction patterns shorten the time users spend orienting themselves across new screens.",
    "Limiting color to functional ink roles and a single restrained accent improves long-form reading comprehension.",
    "Removing non-essential badges and visual noise increases trust in information-heavy workflows.",
  ],
  isSample: true,
};

export interface SampleUrlOption {
  label: string;
  url: string;
}

export const SAMPLE_URL_OPTIONS: SampleUrlOption[] = [
  {
    label: "Example Domain",
    url: "https://example.com/",
  },
  {
    label: "IANA Reserved Domains",
    url: "https://www.iana.org/domains/reserved",
  },
  {
    label: "Moby-Dick Excerpt",
    url: "https://httpbin.org/html",
  },
];
