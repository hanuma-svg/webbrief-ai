import http from "node:http";
import https from "node:https";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";
import type { Transform } from "node:stream";
import {
  createPinnedLookup,
  ScrapeValidationError,
  validateScrapeTargetUrl,
  type DnsLookupFn,
  type ValidatedTarget,
} from "@/lib/scraper/validate-url";

export const DEFAULT_FETCH_TIMEOUT_MS = 10_000;
export const DEFAULT_MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_REDIRECT_HOPS = 5;

const ALLOWED_CONTENT_TYPES = new Set([
  "text/html",
  "application/xhtml+xml",
]);

export interface FetchPageOptions {
  timeoutMs?: number;
  maxBytes?: number;
  lookupFn?: DnsLookupFn;
  httpRequest?: typeof http.request;
  httpsRequest?: typeof https.request;
}

export interface FetchedPageResult {
  requestedUrl: string;
  finalUrl: string;
  contentType: string;
  html: string;
}

function getHeaderString(
  value: string | string[] | undefined,
): string | null {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && value.length > 0) return value[0] ?? null;
  return null;
}

function parseMimeType(contentTypeHeader: string | null): string {
  if (!contentTypeHeader) return "";
  return contentTypeHeader.split(";")[0]?.trim().toLowerCase() ?? "";
}

function parseCharset(contentTypeHeader: string | null): string {
  if (!contentTypeHeader) return "utf-8";
  const match = /charset\s*=\s*["']?([^;"'\s]+)/i.exec(contentTypeHeader);
  return match?.[1]?.trim().toLowerCase() || "utf-8";
}

function decodeHtmlBytes(
  chunks: Uint8Array[],
  totalBytes: number,
  charset: string,
): string {
  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return new TextDecoder(charset, { fatal: false }).decode(combined);
  } catch {
    return new TextDecoder("utf-8", { fatal: false }).decode(combined);
  }
}

function createContentDecoder(
  contentEncoding: string | null,
): Transform | null | "unsupported" {
  const normalized = contentEncoding?.trim().toLowerCase() ?? "";
  if (!normalized || normalized === "identity") {
    return null;
  }
  if (normalized === "gzip" || normalized === "x-gzip") {
    return createGunzip();
  }
  if (normalized === "deflate") {
    return createInflate();
  }
  if (normalized === "br") {
    return createBrotliDecompress();
  }
  return "unsupported";
}

function sendPinnedRequest(
  target: ValidatedTarget,
  signal: AbortSignal,
  httpRequest: typeof http.request,
  httpsRequest: typeof https.request,
): Promise<http.IncomingMessage> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(
        new ScrapeValidationError(
          "FETCH_TIMEOUT",
          "The request to the target webpage timed out.",
          504,
        ),
      );
      return;
    }

    let settled = false;
    const requestFn =
      target.url.protocol === "https:" ? httpsRequest : httpRequest;

    const req = requestFn(
      target.url,
      {
        method: "GET",
        agent: false,
        lookup: createPinnedLookup(target.hostname, target.addresses),
        signal,
        headers: {
          "User-Agent": "WebBriefAI/1.0",
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
          "Accept-Language": "en-US,en;q=0.9",
          "Accept-Encoding": "gzip, deflate, br",
        },
      },
      (res) => {
        if (settled) {
          res.destroy();
          return;
        }
        settled = true;
        resolve(res);
      },
    );

    req.on("error", (error) => {
      if (settled) return;
      settled = true;

      if (signal.aborted || error.name === "AbortError") {
        reject(
          new ScrapeValidationError(
            "FETCH_TIMEOUT",
            "The request to the target webpage timed out.",
            504,
          ),
        );
        return;
      }

      reject(
        new ScrapeValidationError(
          "UPSTREAM_ERROR",
          "Unable to connect to the target website.",
          502,
        ),
      );
    });

    req.end();
  });
}

function readIncomingResponse(
  res: http.IncomingMessage,
  maxBytes: number,
  charset: string,
  signal: AbortSignal,
): Promise<string> {
  const contentLengthHeader = getHeaderString(res.headers["content-length"]);
  if (contentLengthHeader) {
    const declaredSize = Number(contentLengthHeader);
    if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
      res.destroy();
      return Promise.reject(
        new ScrapeValidationError(
          "RESPONSE_TOO_LARGE",
          "The target webpage exceeds the maximum allowed size of 2 MB.",
          413,
        ),
      );
    }
  }

  const contentEncoding = getHeaderString(res.headers["content-encoding"]);
  const decoder = createContentDecoder(contentEncoding);
  if (decoder === "unsupported") {
    res.destroy();
    return Promise.reject(
      new ScrapeValidationError(
        "UPSTREAM_ERROR",
        "Target webpage returned an unsupported content encoding.",
        502,
      ),
    );
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let wireBytes = 0;
    let decodedBytes = 0;
    const chunks: Uint8Array[] = [];

    const cleanup = () => {
      signal.removeEventListener("abort", onAbort);
    };

    const fail = (error: ScrapeValidationError) => {
      if (settled) return;
      settled = true;
      cleanup();
      res.destroy();
      decoder?.destroy();
      reject(error);
    };

    const onAbort = () => {
      fail(
        new ScrapeValidationError(
          "FETCH_TIMEOUT",
          "The request to the target webpage timed out.",
          504,
        ),
      );
    };

    if (signal.aborted) {
      onAbort();
      return;
    }

    signal.addEventListener("abort", onAbort, { once: true });

    res.on("data", (chunk: Buffer | Uint8Array) => {
      wireBytes += chunk.byteLength;
      if (wireBytes > maxBytes) {
        fail(
          new ScrapeValidationError(
            "RESPONSE_TOO_LARGE",
            "The target webpage exceeds the maximum allowed size of 2 MB.",
            413,
          ),
        );
      }
    });

    res.on("error", () => {
      if (signal.aborted) {
        onAbort();
        return;
      }
      fail(
        new ScrapeValidationError(
          "UPSTREAM_ERROR",
          "Failed while reading the webpage response.",
          502,
        ),
      );
    });

    res.on("close", () => {
      if (!settled && !res.complete) {
        if (signal.aborted) {
          onAbort();
        } else {
          fail(
            new ScrapeValidationError(
              "UPSTREAM_ERROR",
              "Connection closed before the webpage finished transferring.",
              502,
            ),
          );
        }
      }
    });

    const outputStream: NodeJS.ReadableStream = decoder ? res.pipe(decoder) : res;

    if (decoder) {
      decoder.on("error", () => {
        fail(
          new ScrapeValidationError(
            "UPSTREAM_ERROR",
            "Failed while decoding the webpage response.",
            502,
          ),
        );
      });
    }

    outputStream.on("data", (chunk: Buffer | Uint8Array) => {
      if (settled) return;
      decodedBytes += chunk.byteLength;
      if (decodedBytes > maxBytes) {
        fail(
          new ScrapeValidationError(
            "RESPONSE_TOO_LARGE",
            "The target webpage exceeds the maximum allowed size of 2 MB.",
            413,
          ),
        );
        return;
      }
      chunks.push(chunk);
    });

    outputStream.on("end", () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(decodeHtmlBytes(chunks, decodedBytes, charset));
    });
  });
}

/**
 * Fetches an external HTML webpage safely using Node.js HTTP/HTTPS with IP
 * pinning via a custom `lookup` callback (preventing DNS rebinding / TOCTOU
 * while preserving original Host header and TLS certificate verification),
 * strict SSRF validation on the initial target and every redirect hop, bounded
 * timeout, content-type verification, and streaming byte-size enforcement.
 */
export async function fetchPage(
  rawUrl: string,
  options: FetchPageOptions = {},
): Promise<FetchedPageResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_FETCH_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
  const lookupFn = options.lookupFn;
  const httpRequest = options.httpRequest ?? http.request;
  const httpsRequest = options.httpsRequest ?? https.request;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  let currentUrl = rawUrl;

  try {
    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
      const target = await validateScrapeTargetUrl(currentUrl, lookupFn);
      const res = await sendPinnedRequest(
        target,
        controller.signal,
        httpRequest,
        httpsRequest,
      );

      const status = res.statusCode ?? 0;

      if (status >= 300 && status < 400) {
        const location = getHeaderString(res.headers.location);
        res.destroy();

        if (!location) {
          throw new ScrapeValidationError(
            "UPSTREAM_ERROR",
            "Target website returned an incomplete redirect response.",
            502,
          );
        }

        if (hop === MAX_REDIRECT_HOPS) {
          throw new ScrapeValidationError(
            "UPSTREAM_ERROR",
            "Target website exceeded the maximum number of redirects.",
            502,
          );
        }

        try {
          currentUrl = new URL(location, target.url).toString();
        } catch {
          throw new ScrapeValidationError(
            "UPSTREAM_ERROR",
            "Target website returned an invalid redirect location.",
            502,
          );
        }
        continue;
      }

      if (status < 200 || status >= 300) {
        res.destroy();
        throw new ScrapeValidationError(
          "UPSTREAM_ERROR",
          `The target webpage returned HTTP ${status}.`,
          502,
        );
      }

      const rawContentType = getHeaderString(res.headers["content-type"]);
      const mimeType = parseMimeType(rawContentType);
      if (!ALLOWED_CONTENT_TYPES.has(mimeType)) {
        res.destroy();
        throw new ScrapeValidationError(
          "UNSUPPORTED_CONTENT_TYPE",
          "Target URL did not return an HTML webpage.",
          415,
        );
      }

      const charset = parseCharset(rawContentType);
      const html = await readIncomingResponse(
        res,
        maxBytes,
        charset,
        controller.signal,
      );

      return {
        requestedUrl: rawUrl.trim(),
        finalUrl: target.url.toString(),
        contentType: mimeType,
        html,
      };
    }

    throw new ScrapeValidationError(
      "UPSTREAM_ERROR",
      "Target website exceeded the maximum number of redirects.",
      502,
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
