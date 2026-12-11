import { NextResponse } from "next/server";
import { extractContentFromHtml } from "@/lib/scraper/extract-content";
import { fetchPage } from "@/lib/scraper/fetch-page";
import { ScrapeValidationError } from "@/lib/scraper/validate-url";
import { extractDomain } from "@/lib/utils/url";
import type { ScrapeApiErrorResponse, ScrapeApiSuccessResponse } from "@/types/brief";

function errorResponse(
  code: ScrapeApiErrorResponse["error"]["code"],
  message: string,
  status: number,
) {
  return NextResponse.json<ScrapeApiErrorResponse>(
    {
      success: false,
      error: { code, message },
    },
    { status },
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(
      "INVALID_REQUEST",
      "Request body must be valid JSON.",
      400,
    );
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return errorResponse(
      "INVALID_REQUEST",
      "Request body must be a JSON object containing a url field.",
      400,
    );
  }

  const rawUrl = (body as { url?: unknown }).url;
  if (rawUrl === undefined || rawUrl === null) {
    return errorResponse("MISSING_URL", "A webpage URL is required.", 400);
  }

  if (typeof rawUrl !== "string") {
    return errorResponse(
      "INVALID_URL",
      "The url field must be a string.",
      400,
    );
  }

  if (!rawUrl.trim()) {
    return errorResponse("MISSING_URL", "A webpage URL is required.", 400);
  }

  try {
    const fetched = await fetchPage(rawUrl);
    const extracted = extractContentFromHtml(fetched.html, fetched.finalUrl);

    return NextResponse.json<ScrapeApiSuccessResponse>(
      {
        success: true,
        data: {
          url: fetched.requestedUrl,
          finalUrl: fetched.finalUrl,
          domain: extractDomain(fetched.finalUrl),
          title: extracted.title,
          description: extracted.description,
          content: extracted.content,
          wordCount: extracted.wordCount,
          contentType: fetched.contentType,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof ScrapeValidationError) {
      return errorResponse(error.code, error.message, error.status);
    }

    return errorResponse(
      "INTERNAL_ERROR",
      "An unexpected error occurred while processing the webpage.",
      500,
    );
  }
}
