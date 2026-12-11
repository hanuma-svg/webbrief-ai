import { NextResponse } from "next/server";
import {
  SummarizeServiceError,
  summarizeWebpage,
} from "@/lib/ai/summarize";
import type {
  SummarizeApiErrorResponse,
  SummarizeApiSuccessResponse,
  SummarizeRequestBody,
} from "@/types/brief";

function errorResponse(
  code: SummarizeApiErrorResponse["error"]["code"],
  message: string,
  status: number,
) {
  return NextResponse.json<SummarizeApiErrorResponse>(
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
      "Request body must be a JSON object.",
      400,
    );
  }

  const payload = body as Partial<SummarizeRequestBody>;

  try {
    const summaryData = await summarizeWebpage({
      content: payload.content as string,
      title: payload.title,
      url: payload.url,
      domain: payload.domain,
      description: payload.description,
    });

    return NextResponse.json<SummarizeApiSuccessResponse>(
      {
        success: true,
        data: summaryData,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof SummarizeServiceError) {
      return errorResponse(error.code, error.message, error.status);
    }

    return errorResponse(
      "INTERNAL_ERROR",
      "An unexpected error occurred while generating the summary.",
      500,
    );
  }
}
