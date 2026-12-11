import type { LookupAddress, LookupAllOptions, LookupOneOptions } from "node:dns";
import { lookup } from "node:dns/promises";
import { isIP, type LookupFunction } from "node:net";
import type { ScrapeErrorCode } from "@/types/brief";

export class ScrapeValidationError extends Error {
  readonly code: ScrapeErrorCode;
  readonly status: number;

  constructor(code: ScrapeErrorCode, message: string, status = 400) {
    super(message);
    this.name = "ScrapeValidationError";
    this.code = code;
    this.status = status;
  }
}

export interface ResolvedAddress {
  address: string;
  family: 4 | 6;
}

export interface ValidatedTarget {
  url: URL;
  hostname: string;
  addresses: ResolvedAddress[];
}

export type DnsLookupFn = (
  hostname: string,
  options: { all: true; verbatim: true },
) => Promise<Array<{ address: string; family: number }>>;

const BLOCKED_EXACT_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata",
  "metadata.google.internal",
]);

const BLOCKED_HOSTNAME_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".localdomain",
];

function ipv4ToUint32(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;

  let value = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const octet = Number(part);
    if (!Number.isInteger(octet) || octet < 0 || octet > 255) return null;
    value = (value * 256) + octet;
  }
  return value >>> 0;
}

function isBlockedIpv4(ip: string): boolean {
  const num = ipv4ToUint32(ip);
  if (num === null) return true;

  const first = (num >>> 24) & 0xff;
  const second = (num >>> 16) & 0xff;
  const third = (num >>> 8) & 0xff;

  if (first === 0) return true; // 0.0.0.0/8 (this network)
  if (first === 10) return true; // 10.0.0.0/8 (RFC 1918)
  if (first === 100 && second >= 64 && second <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (first === 127) return true; // 127.0.0.0/8 (loopback)
  if (first === 169 && second === 254) return true; // 169.254.0.0/16 (link-local / metadata)
  if (first === 172 && second >= 16 && second <= 31) return true; // 172.16.0.0/12 (RFC 1918)
  if (first === 192 && second === 0 && third === 0) return true; // 192.0.0.0/24
  if (first === 192 && second === 0 && third === 2) return true; // 192.0.2.0/24 (TEST-NET-1)
  if (first === 192 && second === 168) return true; // 192.168.0.0/16 (RFC 1918)
  if (first === 198 && (second === 18 || second === 19)) return true; // 198.18.0.0/15
  if (first === 198 && second === 51 && third === 100) return true; // 198.51.100.0/24 (TEST-NET-2)
  if (first === 203 && second === 0 && third === 113) return true; // 203.0.113.0/24 (TEST-NET-3)
  if (first >= 224) return true; // 224.0.0.0/4 multicast & 240.0.0.0/4 reserved/broadcast

  return false;
}

function expandIpv6Hextets(ip: string): number[] | null {
  const withoutZone = ip.split("%")[0].toLowerCase();
  const doubleColonParts = withoutZone.split("::");
  if (doubleColonParts.length > 2) return null;

  const parseSide = (side: string): number[] | null => {
    if (!side) return [];
    const tokens = side.split(":");
    const result: number[] = [];

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.includes(".")) {
        if (i !== tokens.length - 1) return null;
        const v4 = ipv4ToUint32(token);
        if (v4 === null) return null;
        result.push((v4 >>> 16) & 0xffff, v4 & 0xffff);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(token)) return null;
        result.push(Number.parseInt(token, 16));
      }
    }
    return result;
  };

  if (doubleColonParts.length === 1) {
    const groups = parseSide(doubleColonParts[0]);
    return groups && groups.length === 8 ? groups : null;
  }

  const left = parseSide(doubleColonParts[0]);
  const right = parseSide(doubleColonParts[1]);
  if (!left || !right) return null;

  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;

  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

function isBlockedIpv6(ip: string): boolean {
  const groups = expandIpv6Hextets(ip);
  if (!groups) return true;

  const isAllZeroPrefix =
    groups[0] === 0 &&
    groups[1] === 0 &&
    groups[2] === 0 &&
    groups[3] === 0 &&
    groups[4] === 0;

  // Unspecified (::) and loopback (::1)
  if (
    isAllZeroPrefix &&
    groups[5] === 0 &&
    groups[6] === 0 &&
    (groups[7] === 0 || groups[7] === 1)
  ) {
    return true;
  }

  // IPv4-mapped (::ffff:0:0/96) and IPv4-compatible (::/96)
  if (isAllZeroPrefix && (groups[5] === 0xffff || groups[5] === 0)) {
    const mappedIpv4 = [
      (groups[6] >>> 8) & 0xff,
      groups[6] & 0xff,
      (groups[7] >>> 8) & 0xff,
      groups[7] & 0xff,
    ].join(".");
    return isBlockedIpv4(mappedIpv4);
  }

  // NAT64 well-known prefix (64:ff9b::/96) & local-use (64:ff9b:1::/48)
  if (groups[0] === 0x0064 && groups[1] === 0xff9b) {
    return true;
  }

  // Discard-only prefix (100::/64)
  if (
    groups[0] === 0x0100 &&
    groups[1] === 0 &&
    groups[2] === 0 &&
    groups[3] === 0
  ) {
    return true;
  }

  // Teredo (2001::/32), benchmarking (2001:2::/48), and documentation (2001:db8::/32)
  if (
    groups[0] === 0x2001 &&
    (groups[1] === 0x0000 ||
      (groups[1] === 0x0002 && groups[2] === 0x0000) ||
      groups[1] === 0x0db8)
  ) {
    return true;
  }

  // 6to4 deprecated transition prefix (2002::/16)
  if (groups[0] === 0x2002) {
    return true;
  }

  // Unique local addresses (fc00::/7)
  if ((groups[0] & 0xfe00) === 0xfc00) {
    return true;
  }

  // Link-local (fe80::/10) and deprecated site-local (fec0::/10)
  if ((groups[0] & 0xffc0) === 0xfe80 || (groups[0] & 0xffc0) === 0xfec0) {
    return true;
  }

  // Multicast (ff00::/8)
  if ((groups[0] & 0xff00) === 0xff00) {
    return true;
  }

  return false;
}

export function isPrivateOrReservedIp(rawAddress: string): boolean {
  const cleaned = rawAddress.replace(/^\[|\]$/g, "").split("%")[0];
  const version = isIP(cleaned);

  if (version === 4) {
    return isBlockedIpv4(cleaned);
  }
  if (version === 6) {
    return isBlockedIpv6(cleaned);
  }
  return true;
}

function normalizeHostname(hostname: string): string {
  return hostname.replace(/^\[|\]$/g, "").replace(/\.+$/, "").toLowerCase();
}

function isBlockedHostname(hostname: string): boolean {
  if (!hostname) return true;
  if (BLOCKED_EXACT_HOSTNAMES.has(hostname)) return true;
  if (BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => hostname.endsWith(suffix))) {
    return true;
  }
  return false;
}

/**
 * Returns a Node.js `net.LookupFunction` pinned strictly to the validated IP
 * addresses for `expectedHostname`, preventing a second OS DNS lookup at
 * socket connect time (DNS rebinding / TOCTOU).
 */
export function createPinnedLookup(
  expectedHostname: string,
  addresses: ResolvedAddress[],
): LookupFunction {
  const normalizedExpected = normalizeHostname(expectedHostname);

  return function pinnedLookup(
    hostname: string,
    options: LookupOneOptions | LookupAllOptions,
    callback: (
      err: NodeJS.ErrnoException | null,
      address: string | LookupAddress[],
      family?: number,
    ) => void,
  ): void {
    process.nextTick(() => {
      if (normalizeHostname(hostname) !== normalizedExpected) {
        callback(
          new Error("Blocked connection attempt to unvalidated hostname."),
          "",
        );
        return;
      }

      const requestedFamily =
        typeof options === "object" && options !== null
          ? options.family
          : undefined;

      const matching =
        requestedFamily === 4 || requestedFamily === 6
          ? addresses.filter((entry) => entry.family === requestedFamily)
          : addresses;

      if (matching.length === 0) {
        const err = new Error(
          "No validated IP address available for requested address family.",
        ) as NodeJS.ErrnoException;
        err.code = "ENOTFOUND";
        callback(err, "");
        return;
      }

      if (typeof options === "object" && options !== null && options.all) {
        callback(
          null,
          matching.map((entry) => ({
            address: entry.address,
            family: entry.family,
          })),
        );
        return;
      }

      callback(null, matching[0].address, matching[0].family);
    });
  };
}

/**
 * Parses and validates a URL strictly for server-side fetching, resolving any
 * hostname via DNS, rejecting localhost/private/internal targets, and returning
 * the validated IP addresses so connections can be pinned without re-lookup.
 */
export async function validateScrapeTargetUrl(
  rawUrl: string,
  lookupFn: DnsLookupFn = lookup,
): Promise<ValidatedTarget> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new ScrapeValidationError(
      "MISSING_URL",
      "A webpage URL is required.",
      400,
    );
  }

  if (/\s/.test(trimmed)) {
    throw new ScrapeValidationError(
      "INVALID_URL",
      "The provided URL is invalid.",
      400,
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ScrapeValidationError(
      "INVALID_URL",
      "The provided URL is not a valid HTTP or HTTPS address.",
      400,
    );
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ScrapeValidationError(
      "UNSUPPORTED_PROTOCOL",
      "Only http:// and https:// URLs are supported.",
      400,
    );
  }

  if (parsed.username || parsed.password) {
    throw new ScrapeValidationError(
      "INVALID_URL",
      "URLs containing embedded credentials are not allowed.",
      400,
    );
  }

  const hostname = normalizeHostname(parsed.hostname);
  if (isBlockedHostname(hostname)) {
    throw new ScrapeValidationError(
      "BLOCKED_DESTINATION",
      "Requests to localhost or internal network destinations are not allowed.",
      400,
    );
  }

  const literalFamily = isIP(hostname);
  if (literalFamily !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new ScrapeValidationError(
        "BLOCKED_DESTINATION",
        "Requests to private or reserved IP addresses are not allowed.",
        400,
      );
    }
    return {
      url: parsed,
      hostname,
      addresses: [{ address: hostname, family: literalFamily as 4 | 6 }],
    };
  }

  let resolvedAddresses: Array<{ address: string; family: number }>;
  try {
    resolvedAddresses = await lookupFn(hostname, { all: true, verbatim: true });
  } catch {
    throw new ScrapeValidationError(
      "UNREACHABLE_HOST",
      "Could not resolve the target website hostname.",
      502,
    );
  }

  if (resolvedAddresses.length === 0) {
    throw new ScrapeValidationError(
      "UNREACHABLE_HOST",
      "Could not resolve any IP address for the target website.",
      502,
    );
  }

  const validatedAddresses: ResolvedAddress[] = [];
  const seen = new Set<string>();

  for (const record of resolvedAddresses) {
    const cleaned = record.address.replace(/^\[|\]$/g, "").split("%")[0];
    if (isPrivateOrReservedIp(cleaned)) {
      throw new ScrapeValidationError(
        "BLOCKED_DESTINATION",
        "Target hostname resolves to a private or internal IP address.",
        400,
      );
    }

    const family = isIP(cleaned);
    if ((family === 4 || family === 6) && !seen.has(cleaned)) {
      seen.add(cleaned);
      validatedAddresses.push({ address: cleaned, family });
    }
  }

  if (validatedAddresses.length === 0) {
    throw new ScrapeValidationError(
      "UNREACHABLE_HOST",
      "Could not resolve a valid public IP address for the target website.",
      502,
    );
  }

  return {
    url: parsed,
    hostname,
    addresses: validatedAddresses,
  };
}
