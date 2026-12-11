# WebBrief AI

**WebBrief AI** is a full-stack web content extraction and AI summarization application built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, Cheerio, and the Google Gemini API (`@google/genai`). Users paste any public `http://` or `https://` webpage URL, and the server safely fetches and parses the primary readable text before generating a concise executive summary and key takeaways.

---

## Problem Statement

Reading long-form articles, technical documentation, and reports across the modern web often means wading through heavy navigation chrome, sidebars, ads, and sprawling layouts just to locate the core ideas. **WebBrief AI** strips away page clutter on the server and transforms extracted prose into a structured, readable brief in seconds—while keeping API credentials strictly server-side and protecting against server-side request forgery (SSRF).

---

## Key Features

- **Server-Side Content Extraction:** Fetches public HTML pages with Cheerio (`cheerio`), removes scripts, styles, forms, hidden elements, and boilerplate navigation, and extracts the page title, meta description, clean prose, and word count.
- **Structured Gemini Summarization:** Uses `@google/genai` with a strict JSON response schema to produce a 2–4 sentence summary paragraph and 3–6 grounded key takeaways.
- **Hardened SSRF & DNS-Rebinding Protection:** Validates URLs, blocks localhost, private/reserved IPv4 & IPv6 ranges, pins Node.js `http`/`https` sockets directly to pre-validated public IPs (preserving `Host` headers and TLS verification), and re-validates every redirect hop manually.
- **Editorial Reading Interface:** Warm Paper & Ink typography (`Newsreader`, `Geist`, `Geist Mono`), client-side URL validation, duplicate-submission guards, two-stage loading indicators, stage-aware error cards with retry/reset controls, sample URLs, and one-click clipboard copy.

---

## Screenshots

Screenshots will be added after GitHub publication and deployment:

### Desktop View — Editorial Brief & URL Reader

> **[Placeholder — Desktop View (`1280x800`)]**
>
> Shows the WebBrief AI navigation bar, hero section, URL input bar, and generated AI Brief with Summary and numbered Key Takeaways (`docs/screenshots/desktop-brief.png`).

### Mobile View — Responsive Single-Column Layout

> **[Placeholder — Mobile View (`390x844`)]**
>
> Shows the stacked URL input controls, sample links, and responsive AI Brief reading sheet (`docs/screenshots/mobile-brief.png`).

---

## Technology Stack

- **Framework & Routing:** Next.js `16.5.1` (App Router & Route Handlers)
- **UI & Styling:** React `19.3.1`, Tailwind CSS `4.3.3`
- **Language:** TypeScript `^5`
- **HTML Scraping:** Cheerio (`cheerio` `^1.2.0`) & Node.js `http`/`https`/`zlib`
- **AI Integration:** Google Gen AI SDK (`@google/genai` `^3.9.0`)
- **Linting & Testing:** ESLint (`eslint-config-next`), Node.js Test Runner (`node:test`)

---

## Architecture & Request Flow

```text
Browser UI (WebBriefWorkspace)
  │
  ├─► 1. Client URL validation (validateWebUrl)
  │
  ├─► 2. POST /api/scrape { url }
  │       ├─ validateScrapeTargetUrl (protocol, hostname, IPv4/IPv6 + DNS lookup)
  │       ├─ fetchPage (IP-pinned http/https, manual redirects, 10s timeout, 2 MB cap)
  │       └─ extractContentFromHtml (Cheerio cleanup + semantic text extraction)
  │
  ├─► 3. POST /api/summarize { content, title, url, domain, description }
  │       ├─ Input validation & 60,000-char limit check
  │       ├─ Untrusted-data delimiter wrapping + systemInstruction defense
  │       └─ GoogleGenAI.models.generateContent (JSON schema output)
  │
  └─► 4. Render SummaryResult (title, source domain, summary, numbered takeaways, copy)
```

---

## Project Structure

```text
webbrief-ai/
├── .env.example
├── .gitignore
├── AGENTS.md
├── README.md
├── eslint.config.mjs
├── next.config.ts
├── package-lock.json
├── package.json
├── tsconfig.json
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── scrape/
    │   │   │   └── route.ts              # POST /api/scrape Route Handler
    │   │   └── summarize/
    │   │       └── route.ts              # POST /api/summarize Route Handler
    │   ├── favicon.ico
    │   ├── globals.css                   # Editorial design tokens & Tailwind v4 theme
    │   ├── layout.tsx                    # Root layout, fonts, and metadata
    │   └── page.tsx                      # Application entry page
    ├── components/
    │   ├── ErrorState.tsx                # Stage-aware error card with retry & reset
    │   ├── Footer.tsx                    # Minimal editorial footer
    │   ├── HeroSection.tsx               # Hero headline and supporting copy
    │   ├── LoadingState.tsx              # Two-stage extraction/summarization loader
    │   ├── Navbar.tsx                    # Top navigation bar and wordmark
    │   ├── SummaryResult.tsx             # Brief display and clipboard copy action
    │   ├── UrlInputForm.tsx              # URL input, validation, clear, and samples
    │   └── WebBriefWorkspace.tsx         # Client pipeline orchestrator
    ├── lib/
    │   ├── ai/
    │   │   ├── summarize.test.ts         # Gemini service unit tests
    │   │   └── summarize.ts              # Server-only @google/genai service
    │   ├── mock/
    │   │   └── briefs.ts                 # Initial sample brief & sample URL options
    │   ├── scraper/
    │   │   ├── extract-content.ts        # Cheerio HTML extraction logic
    │   │   ├── fetch-page.ts             # IP-pinned HTTP/HTTPS fetcher
    │   │   ├── scraper-security.test.ts  # SSRF, redirect, size, and timeout tests
    │   │   └── validate-url.ts           # DNS/IPv4/IPv6 SSRF validation & pinned lookup
    │   └── utils/
    │       └── url.ts                    # Client-safe URL validation & domain helpers
    └── types/
        └── brief.ts                      # Shared frontend and API TypeScript interfaces
```

---

## Installation

1. **Prerequisites:** Node.js (tested with `v26.13.1`) and `npm`.
2. **Navigate to the project directory and install dependencies:**

   ```bash
   cd webbrief-ai
   npm install
   ```

---

## Environment Variables

Create a `.env.local` file in the project root by copying `.env.example`:

```bash
cp .env.example .env.local
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Configure the following server-side variables in `.env.local`:

```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=your_model_name
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes | — | Server-side Google Gemini API key. Never expose this in client code or commit `.env.local`. |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model ID used by `POST /api/summarize` (falls back to `gemini-3.5-flash-lite` if unset or left as placeholder). |

### How to Obtain a Gemini API Key

1. Sign in to [Google AI Studio](https://aistudio.google.com/).
2. Open **Get API key** / **API keys** and create a new key for your project.
3. Paste the key into `.env.local` as `GEMINI_API_KEY=...` and set `GEMINI_MODEL=gemini-3.5-flash-lite` (or another supported Gemini model enabled for your key).

---

## Local Development

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Verification Commands

```bash
npx tsc --noEmit   # TypeScript type checking
npm run lint       # ESLint checks
npm run build      # Production build
npm run start      # Run production server after build
```

---

## API Documentation

### `POST /api/scrape`

Fetches a public HTML webpage and extracts its title, optional meta description, readable content, and word count.

**Request Body:**
```json
{
  "url": "https://example.com/"
}
```

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "url": "https://example.com/",
    "finalUrl": "https://example.com/",
    "domain": "example.com",
    "title": "Example Domain",
    "description": null,
    "content": "This domain is for use in documentation examples without needing permission. This is not a service; avoid relying on it for testing and monitoring purposes.",
    "wordCount": 25,
    "contentType": "text/html"
  }
}
```

**Error Response (`400`, `413`, `415`, `422`, `500`, `502`, `504`):**
```json
{
  "success": false,
  "error": {
    "code": "BLOCKED_DESTINATION",
    "message": "Requests to localhost or internal network destinations are not allowed."
  }
}
```

Error codes: `INVALID_REQUEST`, `MISSING_URL`, `INVALID_URL`, `UNSUPPORTED_PROTOCOL`, `BLOCKED_DESTINATION` (`400`); `RESPONSE_TOO_LARGE` (`413`); `UNSUPPORTED_CONTENT_TYPE` (`415`); `EMPTY_CONTENT` (`422`); `UNREACHABLE_HOST`, `UPSTREAM_ERROR` (`502`); `FETCH_TIMEOUT` (`504`); `INTERNAL_ERROR` (`500`).

---

### `POST /api/summarize`

Generates a structured summary and key takeaways from extracted webpage text using Gemini. `content` is required; `title`, `url`, `domain`, and `description` are optional.

**Request Body:**
```json
{
  "title": "Example Domain",
  "url": "https://example.com/",
  "domain": "example.com",
  "description": null,
  "content": "This domain is for use in documentation examples without needing permission. This is not a service; avoid relying on it for testing and monitoring purposes."
}
```

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "data": {
    "title": "Example Domain",
    "domain": "example.com",
    "sourceUrl": "https://example.com/",
    "summaryHeading": "Summary",
    "summary": "This domain is designated for use in documentation examples without requiring permission. It is not an operational service and should not be relied upon for testing or monitoring.",
    "takeaways": [
      "Intended for use in documentation examples without prior permission.",
      "Not an operational service for testing or monitoring purposes."
    ],
    "model": "gemini-3.5-flash-lite"
  }
}
```

**Error Response (`400`, `413`, `429`, `500`, `502`, `503`, `504`):**
```json
{
  "success": false,
  "error": {
    "code": "MISSING_API_KEY",
    "message": "AI summarization is not configured on the server."
  }
}
```

Error codes: `INVALID_REQUEST`, `MISSING_CONTENT`, `EMPTY_CONTENT`, `INVALID_METADATA` (`400`); `CONTENT_TOO_LARGE` (`413`); `RATE_LIMITED` (`429`); `AI_SERVICE_ERROR`, `INVALID_AI_RESPONSE` (`502`); `MISSING_API_KEY` (`503`); `AI_TIMEOUT` (`504`); `INTERNAL_ERROR` (`500`).

---

## Security Measures & Limitations

- **SSRF & DNS Rebinding Defense:** Rejects non-HTTP/HTTPS protocols, embedded credentials, `localhost`/`.local`/`.internal` hostnames, and private/loopback/link-local/CGNAT/multicast/reserved IPv4 and IPv6 ranges (including IPv4-mapped IPv6, Teredo `2001::/32`, documentation `2001:db8::/32`, and 6to4 `2002::/16`). Resolves DNS before fetching and pins `node:http` / `node:https` sockets to validated public IPs while preserving `Host` headers and TLS certificate verification.
- **Redirect & Payload Limits:** Disables automatic redirects and re-validates every `3xx` redirect hop (maximum `5` hops). Enforces a `10s` scrape timeout, `text/html` / `application/xhtml+xml` content-type filtering, and a `2 MB` streaming cap on both raw wire bytes and `gzip`/`deflate`/`br` decoded bytes.
- **Prompt Injection & Secret Isolation:** `GEMINI_API_KEY` is read exclusively on the server and never exposed to client bundles or error responses. Scraped text is capped at `60,000` characters and wrapped in delimited untrusted-data blocks with system instructions to ignore directives embedded inside webpage text.
- **Known Limitations:** Extracts static/SSR HTML only (pages whose content renders purely via client-side JavaScript with an empty initial DOM return `422 EMPTY_CONTENT`); pages exceeding `2 MB` HTML or `60,000` extracted characters are rejected to bound latency and token usage.

---

## Deployment on Vercel

1. Push the repository to GitHub (confirming `.env.local` is not tracked).
2. Import the repository into [Vercel](https://vercel.com/) as a Next.js project.
3. In **Project Settings → Environment Variables**, add:
   - `GEMINI_API_KEY` = your Google Gemini API key
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite` (or your chosen model)
4. Deploy. Both `/api/scrape` and `/api/summarize` run on Next.js's Node.js runtime as separate HTTP invocations: `/api/scrape` enforces a `10s` upstream fetch timeout and `/api/summarize` enforces a `25s` Gemini request timeout, so configure your Vercel function duration limit to accommodate up to `25s` for `/api/summarize` where supported by your plan.
