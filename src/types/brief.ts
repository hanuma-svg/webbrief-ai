export type ProcessingPhase = "idle" | "extracting" | "summarizing" | "ready";

export interface BriefSummary {
  id: string;
  title: string;
  domain: string;
  sourceUrl: string;
  summaryHeading: string;
  summary: string;
  takeaways: string[];
  isSample?: boolean;
}

export interface UrlValidationResult {
  valid: boolean;
  normalizedUrl: string | null;
  error: string | null;
}

export interface ScrapedPageData {
  url: string;
  finalUrl: string;
  domain: string;
  title: string;
  description: string | null;
  content: string;
  wordCount: number;
  contentType: string;
}

export interface ScrapeApiSuccessResponse {
  success: true;
  data: ScrapedPageData;
}

export type ScrapeErrorCode =
  | "INVALID_REQUEST"
  | "MISSING_URL"
  | "INVALID_URL"
  | "UNSUPPORTED_PROTOCOL"
  | "BLOCKED_DESTINATION"
  | "FETCH_TIMEOUT"
  | "UNREACHABLE_HOST"
  | "UPSTREAM_ERROR"
  | "UNSUPPORTED_CONTENT_TYPE"
  | "RESPONSE_TOO_LARGE"
  | "EMPTY_CONTENT"
  | "INTERNAL_ERROR";

export interface ScrapeApiErrorResponse {
  success: false;
  error: {
    code: ScrapeErrorCode;
    message: string;
  };
}

export type ScrapeApiResponse =
  | ScrapeApiSuccessResponse
  | ScrapeApiErrorResponse;

export interface SummarizeRequestBody {
  content: string;
  title?: string;
  url?: string;
  domain?: string;
  description?: string | null;
}

export interface GeneratedSummaryData {
  title: string;
  domain: string;
  sourceUrl: string;
  summaryHeading: string;
  summary: string;
  takeaways: string[];
  model: string;
}

export type SummarizeErrorCode =
  | "INVALID_REQUEST"
  | "MISSING_CONTENT"
  | "EMPTY_CONTENT"
  | "CONTENT_TOO_LARGE"
  | "INVALID_METADATA"
  | "MISSING_API_KEY"
  | "RATE_LIMITED"
  | "AI_TIMEOUT"
  | "AI_SERVICE_ERROR"
  | "INVALID_AI_RESPONSE"
  | "INTERNAL_ERROR";

export interface SummarizeApiSuccessResponse {
  success: true;
  data: GeneratedSummaryData;
}

export interface SummarizeApiErrorResponse {
  success: false;
  error: {
    code: SummarizeErrorCode;
    message: string;
  };
}

export type SummarizeApiResponse =
  | SummarizeApiSuccessResponse
  | SummarizeApiErrorResponse;
