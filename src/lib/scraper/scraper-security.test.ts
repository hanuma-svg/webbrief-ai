import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, test } from "node:test";
import { gzipSync } from "node:zlib";
import { extractContentFromHtml } from "@/lib/scraper/extract-content";
import { fetchPage } from "@/lib/scraper/fetch-page";
import {
  ScrapeValidationError,
  validateScrapeTargetUrl,
  type DnsLookupFn,
} from "@/lib/scraper/validate-url";

const SIMULATED_PUBLIC_IP = "93.184.216.34";

function createLocalLoopbackRouter(
  localPort: number,
  onHop?: (pathname: string, pinnedAddresses: string[]) => void,
): typeof http.request {
  const routedRequest = (
    urlOrOptions: string | URL | http.RequestOptions,
    optionsOrCallback?:
      | http.RequestOptions
      | ((res: http.IncomingMessage) => void),
    maybeCallback?: (res: http.IncomingMessage) => void,
  ): http.ClientRequest => {
    const url =
      urlOrOptions instanceof URL
        ? urlOrOptions
        : new URL(String(urlOrOptions));
    const options =
      typeof optionsOrCallback === "function" ? {} : (optionsOrCallback ?? {});
    const callback =
      typeof optionsOrCallback === "function" ? optionsOrCallback : maybeCallback;

    // Invoke the exact `lookup` callback supplied by fetchPage to prove which IP
    // the connection is pinned to, then route that validated IP to our local server.
    const pinnedLookup = options.lookup;
    const wrappedLookup: typeof options.lookup = (host, lookupOpts, cb) => {
      if (!pinnedLookup) {
        cb(new Error("Expected pinned lookup function on request"), "");
        return;
      }

      pinnedLookup(host, lookupOpts, (err, addressOrList, family) => {
        if (err) {
          cb(err, "");
          return;
        }

        const resolvedIps = Array.isArray(addressOrList)
          ? addressOrList.map((item) => item.address)
          : [addressOrList];

        onHop?.(url.pathname, resolvedIps);

        if (!resolvedIps.includes(SIMULATED_PUBLIC_IP)) {
          cb(
            new Error(
              `Expected pinned public IP ${SIMULATED_PUBLIC_IP}, got ${resolvedIps.join(",")}`,
            ),
            "",
          );
          return;
        }

        if (Array.isArray(addressOrList)) {
          cb(null, [{ address: "127.0.0.1", family: 4 }]);
          return;
        }
        cb(null, "127.0.0.1", family ?? 4);
      });
    };

    return http.request(
      {
        protocol: "http:",
        hostname: url.hostname,
        port: localPort,
        path: `${url.pathname}${url.search}`,
        method: options.method ?? "GET",
        agent: false,
        signal: options.signal,
        headers: {
          ...options.headers,
          Host: url.host,
        },
        lookup: wrappedLookup,
      },
      callback,
    );
  };

  return routedRequest as typeof http.request;
}

describe("WebBrief AI scraper security & SSRF protection", () => {
  let server: http.Server;
  let localPort: number;

  before(async () => {
    server = http.createServer((req, res) => {
      const reqUrl = req.url ?? "/";

      if (reqUrl === "/redirect-localhost") {
        res.writeHead(302, { Location: "http://localhost:3000/secret" });
        res.end();
        return;
      }

      if (reqUrl === "/redirect-private-ipv4") {
        res.writeHead(302, { Location: "http://10.0.0.12/admin" });
        res.end();
        return;
      }

      if (reqUrl === "/redirect-ipv6-loopback") {
        res.writeHead(302, { Location: "http://[::1]:8080/internal" });
        res.end();
        return;
      }

      if (reqUrl === "/over-2mb") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        const chunk = `<p>${"A".repeat(65536)}</p>`;
        let written = 0;
        const targetBytes = 2.5 * 1024 * 1024;
        const writeMore = () => {
          while (written < targetBytes) {
            written += Buffer.byteLength(chunk);
            if (!res.write(chunk)) {
              res.once("drain", writeMore);
              return;
            }
          }
          res.end();
        };
        writeMore();
        return;
      }

      if (reqUrl === "/rebinding-ok") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(
          "<html><head><title>Pinned Host</title></head><body><p>Loaded safely from pinned public IP.</p></body></html>",
        );
        return;
      }

      if (reqUrl === "/gzip-bomb") {
        const compressed = gzipSync(`<p>${"B".repeat(2.5 * 1024 * 1024)}</p>`);
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Encoding": "gzip",
        });
        res.end(compressed);
        return;
      }

      if (reqUrl === "/slow") {
        const timer = setTimeout(() => {
          if (!res.writableEnded) {
            res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
            res.end("<html><body><p>Delayed</p></body></html>");
          }
        }, 600);
        res.on("close", () => clearTimeout(timer));
        return;
      }

      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    localPort = (server.address() as AddressInfo).port;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  test("1. blocks redirect from a public URL to localhost", async () => {
    const hops: string[] = [];
    const lookupFn: DnsLookupFn = async () => [
      { address: SIMULATED_PUBLIC_IP, family: 4 },
    ];

    await assert.rejects(
      () =>
        fetchPage(`http://public-site.example:${localPort}/redirect-localhost`, {
          lookupFn,
          httpRequest: createLocalLoopbackRouter(localPort, (path) =>
            hops.push(path),
          ),
        }),
      (err: unknown) =>
        err instanceof ScrapeValidationError &&
        err.code === "BLOCKED_DESTINATION" &&
        err.status === 400,
    );

    assert.deepEqual(hops, ["/redirect-localhost"]);
  });

  test("2. blocks redirect to a private IPv4 address", async () => {
    const hops: string[] = [];
    const lookupFn: DnsLookupFn = async () => [
      { address: SIMULATED_PUBLIC_IP, family: 4 },
    ];

    await assert.rejects(
      () =>
        fetchPage(
          `http://public-site.example:${localPort}/redirect-private-ipv4`,
          {
            lookupFn,
            httpRequest: createLocalLoopbackRouter(localPort, (path) =>
              hops.push(path),
            ),
          },
        ),
      (err: unknown) =>
        err instanceof ScrapeValidationError &&
        err.code === "BLOCKED_DESTINATION" &&
        err.status === 400,
    );

    assert.deepEqual(hops, ["/redirect-private-ipv4"]);
  });

  test("3. blocks redirect to an IPv6 loopback address", async () => {
    const hops: string[] = [];
    const lookupFn: DnsLookupFn = async () => [
      { address: SIMULATED_PUBLIC_IP, family: 4 },
    ];

    await assert.rejects(
      () =>
        fetchPage(
          `http://public-site.example:${localPort}/redirect-ipv6-loopback`,
          {
            lookupFn,
            httpRequest: createLocalLoopbackRouter(localPort, (path) =>
              hops.push(path),
            ),
          },
        ),
      (err: unknown) =>
        err instanceof ScrapeValidationError &&
        err.code === "BLOCKED_DESTINATION" &&
        err.status === 400,
    );

    assert.deepEqual(hops, ["/redirect-ipv6-loopback"]);
  });

  test("4. rejects responses exceeding 2 MB while streaming", async () => {
    const lookupFn: DnsLookupFn = async () => [
      { address: SIMULATED_PUBLIC_IP, family: 4 },
    ];

    await assert.rejects(
      () =>
        fetchPage(`http://public-site.example:${localPort}/over-2mb`, {
          lookupFn,
          httpRequest: createLocalLoopbackRouter(localPort),
        }),
      (err: unknown) =>
        err instanceof ScrapeValidationError &&
        err.code === "RESPONSE_TOO_LARGE" &&
        err.status === 413,
    );
  });

  test("5. fetches a normal public HTTPS webpage with TLS and extracts content", async () => {
    const fetched = await fetchPage("https://example.com");
    assert.equal(fetched.contentType, "text/html");
    assert.equal(fetched.finalUrl, "https://example.com/");

    const extracted = extractContentFromHtml(fetched.html, fetched.finalUrl);
    assert.equal(extracted.title, "Example Domain");
    assert.ok(extracted.wordCount > 10);
  });

  test("6. rejects hostnames resolving to private or mixed IP addresses", async () => {
    const blockedDnsResults: Array<Array<{ address: string; family: number }>> = [
      [{ address: "127.0.0.1", family: 4 }],
      [{ address: "10.0.0.1", family: 4 }],
      [{ address: "172.16.5.4", family: 4 }],
      [{ address: "192.168.1.1", family: 4 }],
      [{ address: "169.254.169.254", family: 4 }],
      [{ address: "::1", family: 6 }],
      [{ address: "fd00::1", family: 6 }],
      [{ address: "fe80::1", family: 6 }],
      [{ address: "::ffff:127.0.0.1", family: 6 }],
      [{ address: "2001::1", family: 6 }],
      [{ address: "2001:db8::1", family: 6 }],
      [{ address: "2002:7f00:1::1", family: 6 }],
      [
        { address: SIMULATED_PUBLIC_IP, family: 4 },
        { address: "10.0.0.2", family: 4 },
      ],
    ];

    for (const records of blockedDnsResults) {
      await assert.rejects(
        () => validateScrapeTargetUrl("https://target.example", async () => records),
        (err: unknown) =>
          err instanceof ScrapeValidationError &&
          err.code === "BLOCKED_DESTINATION" &&
          err.status === 400,
      );
    }
  });

  test("7. pins connection to the validated IP even if DNS rebinds immediately", async () => {
    let lookupCalls = 0;
    const rebindingLookup: DnsLookupFn = async () => {
      lookupCalls += 1;
      if (lookupCalls === 1) {
        return [{ address: SIMULATED_PUBLIC_IP, family: 4 }];
      }
      // Simulated DNS rebinding flip after initial validation
      return [{ address: "127.0.0.1", family: 4 }];
    };

    const pinnedAddressesSeen: string[][] = [];
    const fetched = await fetchPage(
      `http://rebind.example:${localPort}/rebinding-ok`,
      {
        lookupFn: rebindingLookup,
        httpRequest: createLocalLoopbackRouter(localPort, (_path, ips) => {
          pinnedAddressesSeen.push(ips);
        }),
      },
    );

    assert.equal(lookupCalls, 1);
    assert.deepEqual(pinnedAddressesSeen, [[SIMULATED_PUBLIC_IP]]);

    const extracted = extractContentFromHtml(fetched.html, fetched.finalUrl);
    assert.equal(extracted.title, "Pinned Host");
    assert.match(extracted.content, /Loaded safely from pinned public IP/);
  });

  test("8. enforces 2 MB limit on compressed gzip payloads", async () => {
    const lookupFn: DnsLookupFn = async () => [
      { address: SIMULATED_PUBLIC_IP, family: 4 },
    ];

    await assert.rejects(
      () =>
        fetchPage(`http://public-site.example:${localPort}/gzip-bomb`, {
          lookupFn,
          httpRequest: createLocalLoopbackRouter(localPort),
        }),
      (err: unknown) =>
        err instanceof ScrapeValidationError &&
        err.code === "RESPONSE_TOO_LARGE" &&
        err.status === 413,
    );
  });

  test("9. times out slow responses with 504 FETCH_TIMEOUT", async () => {
    const lookupFn: DnsLookupFn = async () => [
      { address: SIMULATED_PUBLIC_IP, family: 4 },
    ];

    await assert.rejects(
      () =>
        fetchPage(`http://public-site.example:${localPort}/slow`, {
          timeoutMs: 100,
          lookupFn,
          httpRequest: createLocalLoopbackRouter(localPort),
        }),
      (err: unknown) =>
        err instanceof ScrapeValidationError &&
        err.code === "FETCH_TIMEOUT" &&
        err.status === 504,
    );
  });

  test("10. handles whitespace titles, hidden elements, and empty boilerplate pages", () => {
    const htmlWithWhitespaceTitle = `
      <html>
        <head><title>   </title></head>
        <body>
          <nav>Menu Home Contact</nav>
          <main>
            <h1>Real Article Heading</h1>
            <p>Visible paragraph with enough meaningful editorial content to pass extraction threshold cleanly.</p>
            <p hidden>Secret hidden trap text</p>
          </main>
        </body>
      </html>
    `;

    const extracted = extractContentFromHtml(
      htmlWithWhitespaceTitle,
      "https://example.com/post",
    );
    assert.equal(extracted.title, "Real Article Heading");
    assert.doesNotMatch(extracted.content, /Secret hidden trap text/);
    assert.doesNotMatch(extracted.content, /Menu Home Contact/);

    assert.throws(
      () =>
        extractContentFromHtml(
          "<html><head><title>Nav Only</title></head><body><nav>Home About</nav><script>var x=1;</script></body></html>",
          "https://example.com/empty",
        ),
      (err: unknown) =>
        err instanceof ScrapeValidationError &&
        err.code === "EMPTY_CONTENT" &&
        err.status === 422,
    );
  });
});
