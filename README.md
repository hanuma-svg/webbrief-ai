# WebBrief AI

**WebBrief AI** is a full-stack AI web scraper and summarization application built with Next.js (App Router), Cheerio, and the Google Gemini API. It is designed to fetch web pages on the server, extract structured content, and generate concise AI summaries without exposing API credentials to the client.

## Technology Stack

- **Framework:** Next.js `16.5.1` (App Router)
- **UI & Styling:** React `19.3.1`, Tailwind CSS `4.3.3`
- **Language:** TypeScript
- **Linting:** ESLint (`eslint-config-next`)
- **Web Scraping:** Cheerio (`cheerio`)
- **AI Summarization:** Google Gen AI SDK (`@google/genai`)
- **Runtime & Package Manager:** Node.js, npm

## Project Structure

```text
src/
├── app/
│   ├── api/            # App Router API endpoints (server-side route handlers)
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/         # Frontend React components
└── lib/
    ├── ai/             # Google Gemini API integration (server-side only)
    ├── scraper/        # Cheerio web scraping logic (server-side only)
    └── utils/          # Shared utility and helper functions
```

## Installation

1. Navigate to the project directory:

   ```bash
   cd webbrief-ai
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

## Environment Configuration (`.env.local`)

1. Copy `.env.example` to `.env.local`:

   ```bash
   cp .env.example .env.local
   ```

   On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env.local
   ```

2. Open `.env.local` and replace `your_gemini_api_key_here` with your actual Google Gemini API key:

   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key
   ```

> **Security Note:** `.env.local` is ignored by Git (via `.gitignore`). Keep `GEMINI_API_KEY` strictly server-side—never prefix it with `NEXT_PUBLIC_` or reference it in client components.

## Running the Development Server

Start the Next.js development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.

## Available Scripts

- `npm run dev` — Start the development server
- `npm run build` — Create an optimized production build
- `npm run start` — Start the production server after building
- `npm run lint` — Run ESLint checks
- `npx tsc --noEmit` — Run TypeScript type checking
