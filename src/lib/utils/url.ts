import type { UrlValidationResult } from "@/types/brief";

/**
 * Validates and normalizes user-entered webpage URLs on the client.
 * Accepts explicit http/https URLs or bare domains (normalizing to https://).
 */
export function validateWebUrl(rawInput: string): UrlValidationResult {
  const trimmed = rawInput.trim();

  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: null,
      error: "Enter a webpage URL to summarize.",
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      normalizedUrl: null,
      error: "URLs cannot contain spaces. Check the address and try again.",
    };
  }

  const hasProtocol = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed);

  if (hasProtocol && !/^https?:\/\//i.test(trimmed)) {
    return {
      valid: false,
      normalizedUrl: null,
      error: "Only http:// and https:// webpage addresses are supported.",
    };
  }

  const candidate = hasProtocol ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    const hostname = parsed.hostname.toLowerCase();

    const isLocalhost = hostname === "localhost";
    const hasValidDomainLabel =
      hostname.includes(".") &&
      !hostname.startsWith(".") &&
      !hostname.endsWith(".") &&
      !hostname.includes("..");
    const tld = hostname.split(".").pop() ?? "";
    const hasValidTld = /^[a-z]{2,}$/i.test(tld) || /^\d+$/.test(tld);

    if (!hostname || (!isLocalhost && (!hasValidDomainLabel || !hasValidTld))) {
      return {
        valid: false,
        normalizedUrl: null,
        error: "Enter a valid webpage URL, such as https://example.com/article.",
      };
    }

    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      error: null,
    };
  } catch {
    return {
      valid: false,
      normalizedUrl: null,
      error: "Enter a valid webpage URL, such as https://example.com/article.",
    };
  }
}

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
