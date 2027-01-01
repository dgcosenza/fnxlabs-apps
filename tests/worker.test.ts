import { describe, expect, it } from "vitest";
import worker, { HOST_TO_APP, buildAssetPath, resolveAppSlug } from "../src/index";
import { FALLBACK_PROJECTS } from "../src/api/catalog";
import { analyzeManifest } from "../src/api/audit";
import {
  computeCheckReport,
  evaluateEmailAndDns,
  evaluateSecurityHeaders,
  hasBlockedDnsAnswers,
  scoreToGrade,
  validateRedirectTarget
} from "../src/api/check";
import { STATUS_TARGETS } from "../src/api/status";
import {
  hashClientIp,
  isBlockedIpAddress,
  isSafeTargetHostname,
  limitReadText,
  validateDomain
} from "../src/api/security";

function createMockEnv() {
  const rateCounts = new Map<string, { count: number; resetAt: number }>();
  const roadmapItems: Array<{
    id: number;
    slug: string;
    project: string;
    title: string;
    description: string;
    status: string;
    votes: number;
    created_at: string;
  }> = [
    {
      id: 1,
      slug: "caddy-docker",
      project: "Catalog",
      title: "Caddy hardened image",
      description: "Multi-arch rootless Debian 13 Caddy container image.",
      status: "planned",
      votes: 14,
      created_at: "2026-12-26T22:00:00Z"
    }
  ];
  const roadmapVotes = new Set<string>();
  const auditRequests: Array<Record<string, unknown>> = [];

  function runQuery(sql: string, params: unknown[]) {
    if (sql.includes("INSERT INTO rate_limits")) {
      const bucket = String(params[0]);
      const nextReset = Number(params[1]);
      const nowSec = Number(params[2]);
      const prev = rateCounts.get(bucket);
      const next =
        !prev || prev.resetAt <= nowSec
          ? { count: 1, resetAt: nextReset }
          : { count: prev.count + 1, resetAt: prev.resetAt };
      rateCounts.set(bucket, next);
      return { results: [{ count: next.count, reset_at: next.resetAt }], success: true };
    }

    if (sql.includes("FROM roadmap_items ORDER BY")) {
      return { results: roadmapItems.slice(), success: true };
    }

    if (sql.includes("SELECT item_id FROM roadmap_votes WHERE voter_hash")) {
      const hash = String(params[0]);
      const rows: Array<{ item_id: number }> = [];
      for (const key of roadmapVotes) {
        const parts = key.split(":");
        if (parts[1] === hash) {
          rows.push({ item_id: Number(parts[0]) });
        }
      }
      return { results: rows, success: true };
    }

    if (sql.includes("SELECT id, votes FROM roadmap_items WHERE id = ?1")) {
      const id = Number(params[0]);
      const found = roadmapItems.find((item) => item.id === id);
      return { results: found ? [{ id: found.id, votes: found.votes }] : [], success: true };
    }

    if (sql.includes("SELECT votes FROM roadmap_items WHERE id = ?1")) {
      const id = Number(params[0]);
      const found = roadmapItems.find((item) => item.id === id);
      return { results: found ? [{ votes: found.votes }] : [], success: true };
    }

    if (sql.includes("SELECT item_id FROM roadmap_votes WHERE item_id = ?1")) {
      const key = String(params[0]) + ":" + String(params[1]);
      return { results: roadmapVotes.has(key) ? [{ item_id: Number(params[0]) }] : [], success: true };
    }

    if (sql.includes("INSERT OR IGNORE INTO roadmap_votes")) {
      const key = String(params[0]) + ":" + String(params[1]);
      if (roadmapVotes.has(key)) {
        return { results: [], success: true };
      }
      roadmapVotes.add(key);
      return { results: [{ item_id: Number(params[0]) }], success: true };
    }

    if (sql.includes("DELETE FROM roadmap_votes")) {
      const key = String(params[0]) + ":" + String(params[1]);
      if (!roadmapVotes.has(key)) {
        return { results: [], success: true };
      }
      roadmapVotes.delete(key);
      return { results: [{ item_id: Number(params[0]) }], success: true };
    }

    if (sql.includes("SET votes = votes + 1")) {
      const id = Number(params[0]);
      const found = roadmapItems.find((item) => item.id === id);
      if (found) found.votes += 1;
      return { results: [], success: true };
    }

    if (sql.includes("SET votes = CASE WHEN votes > 0")) {
      const id = Number(params[0]);
      const found = roadmapItems.find((item) => item.id === id);
      if (found && found.votes > 0) found.votes -= 1;
      return { results: [], success: true };
    }

    if (sql.includes("INSERT INTO roadmap_items")) {
      const row = {
        id: roadmapItems.length + 1,
        slug: String(params[0]),
        project: String(params[1]),
        title: String(params[2]),
        description: String(params[3]),
        status: "considering",
        votes: 1,
        created_at: String(params[4])
      };
      roadmapItems.push(row);
      return { results: [row], success: true };
    }

    if (sql.includes("INSERT INTO audit_requests")) {
      auditRequests.push({
        id: params[0],
        name: params[1],
        email: params[2],
        scope: params[4],
        precheck_score: params[7]
      });
      return { results: [], success: true };
    }

    return { results: [], success: true };
  }

  function makeStmt(sql: string, bound: unknown[] = []): D1PreparedStatement {
    return {
      bind: function () {
        return makeStmt(sql, Array.from(arguments));
      },
      first: async <T = unknown>() => {
        const res = runQuery(sql, bound);
        return (res.results[0] ?? null) as T;
      },
      all: async <T = unknown>() => {
        const res = runQuery(sql, bound);
        return {
          results: res.results as T[],
          success: true,
          meta: {
            duration: 0,
            size_after: 0,
            rows_read: 0,
            rows_written: 0,
            last_row_id: 0,
            changed_db: false,
            changes: 0
          }
        };
      },
      run: async () => {
        runQuery(sql, bound);
        return {
          results: [],
          success: true,
          meta: {
            duration: 0,
            size_after: 0,
            rows_read: 0,
            rows_written: 0,
            last_row_id: 0,
            changed_db: true,
            changes: 1
          }
        };
      },
      raw: async () => []
    } as unknown as D1PreparedStatement;
  }

  const db = {
    prepare: (sql: string) => makeStmt(sql),
    batch: async (stmts: D1PreparedStatement[]) => {
      const out = [];
      for (const stmt of stmts) {
        out.push(await stmt.all());
      }
      return out;
    }
  } as unknown as D1Database;

  const assets = {
    fetch: async (input: RequestInfo | URL) => {
      const reqUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const pathname = new URL(reqUrl).pathname;
      if (pathname.endsWith(".html")) {
        return new Response("<!doctype html><html><body>" + pathname + "</body></html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" }
        });
      }
      return new Response("/* asset: " + pathname + " */", {
        status: 200,
        headers: { "Content-Type": "application/javascript; charset=utf-8" }
      });
    }
  } as unknown as Fetcher;

  const env = { DB: db, ASSETS: assets } as Env;
  const ctx = {
    waitUntil: () => {},
    passThroughOnException: () => {},
    props: {}
  } as unknown as ExecutionContext;

  return { env, ctx, auditRequests };
}

describe("SSRF domain validator", () => {
  it("accepts valid public RFC 1123 hostnames", () => {
    expect(validateDomain("fnxlabs.net.ar")).toEqual({ ok: true, domain: "fnxlabs.net.ar" });
    expect(validateDomain("  DANIELCOSENZA.COM. ")).toEqual({
      ok: true,
      domain: "danielcosenza.com"
    });
    expect(validateDomain("sub-1.example.co.uk")).toEqual({
      ok: true,
      domain: "sub-1.example.co.uk"
    });
    expect(validateDomain("xn--bcher-kva.example")).toEqual({
      ok: true,
      domain: "xn--bcher-kva.example"
    });
    expect(isSafeTargetHostname("check.fnxlabs.net.ar")).toBe(true);
  });

  it("blocks IPv4, IPv6, octal, hex, and integer IP literals", () => {
    const blockedIps = [
      "127.0.0.1",
      "10.0.0.1",
      "192.168.1.1",
      "169.254.169.254",
      "0177.0.0.1",
      "0x7f000001",
      "0x7f.0.0.1",
      "2130706433",
      "::1",
      "[::1]",
      "fe80::1"
    ];
    for (const candidate of blockedIps) {
      expect(validateDomain(candidate).ok).toBe(false);
    }
  });

  it("blocks local, internal, tailscale, onion, and metadata hostnames", () => {
    const blockedHosts = [
      "localhost",
      "sub.localhost",
      "printer.local",
      "metadata.google.internal",
      "service.internal",
      "router.lan",
      "nas.home",
      "1.0.0.127.in-addr.arpa",
      "node.tail1234.ts.net",
      "kubernetes.default.svc",
      "hidden.onion",
      "https://fnxlabs.net.ar/path",
      "fnxlabs.net.ar:443",
      "user@fnxlabs.net.ar",
      "-bad.example.com",
      "bad..example.com"
    ];
    for (const candidate of blockedHosts) {
      expect(validateDomain(candidate).ok).toBe(false);
    }
  });

  it("blocks private, loopback, CGNAT, metadata, ULA, link-local, and mapped IP addresses", () => {
    const blocked = [
      "0.0.0.0",
      "10.0.0.1",
      "100.64.0.1",
      "100.127.255.254",
      "127.0.0.1",
      "169.254.169.254",
      "172.16.0.1",
      "172.31.255.254",
      "192.168.1.1",
      "192.0.2.1",
      "198.18.0.1",
      "224.0.0.1",
      "240.0.0.1",
      "::",
      "::1",
      "::ffff:127.0.0.1",
      "::ffff:169.254.169.254",
      "::ffff:7f00:1",
      "64:ff9b::10.0.0.1",
      "64:ff9b:1::1",
      "2002:7f00:0001::1",
      "fc00::1",
      "fd7a:115c:a1e0::1",
      "fe80::1",
      "ff02::1",
      "2001:db8::1",
      "not-an-ip"
    ];
    for (const ip of blocked) {
      expect(isBlockedIpAddress(ip)).toBe(true);
    }

    const allowed = [
      "1.1.1.1",
      "8.8.8.8",
      "100.63.255.255",
      "100.128.0.1",
      "104.21.10.20",
      "172.15.255.255",
      "172.32.0.1",
      "172.67.150.10",
      "2606:4700:4700::1111",
      "2001:4860:4860::8888"
    ];
    for (const ip of allowed) {
      expect(isBlockedIpAddress(ip)).toBe(false);
    }
  });

  it("detects private IP and internal CNAME answers in DoH responses and blocks unsafe redirects", () => {
    expect(
      hasBlockedDnsAnswers(
        { Answer: [{ type: 1, data: "169.254.169.254" }] },
        null
      )
    ).toBe(true);
    expect(
      hasBlockedDnsAnswers(
        null,
        { Answer: [{ type: 28, data: "fd7a:115c:a1e0::42" }] }
      )
    ).toBe(true);
    expect(
      hasBlockedDnsAnswers(
        { Answer: [{ type: 5, data: "metadata.google.internal." }] },
        null
      )
    ).toBe(true);
    expect(
      hasBlockedDnsAnswers(
        {
          Answer: [
            { type: 5, data: "fnxlabs.net.ar." },
            { type: 1, data: "104.21.10.20" }
          ]
        },
        { Answer: [{ type: 28, data: "2606:4700:3030::ac43:960a" }] }
      )
    ).toBe(false);

    expect(validateRedirectTarget("https://www.fnxlabs.net.ar/", "https://fnxlabs.net.ar/").ok).toBe(true);
    expect(validateRedirectTarget("https://example.org:8443/admin", "https://example.org/").ok).toBe(false);
    expect(validateRedirectTarget("http://example.org:6379/", "https://example.org/").ok).toBe(false);
    expect(validateRedirectTarget("https://user:pass@example.org/", "https://example.org/").ok).toBe(false);
    expect(validateRedirectTarget("https://127.0.0.1/", "https://example.org/").ok).toBe(false);
    expect(validateRedirectTarget("gopher://example.org/", "https://example.org/").ok).toBe(false);
  });
});

describe("Security utilities", () => {
  it("hashes client IP deterministically with SHA-256 without exposing raw IP", async () => {
    const req = new Request("https://check.fnxlabs.net.ar/api/check", {
      headers: { "cf-connecting-ip": "203.0.113.42" }
    });
    const h1 = await hashClientIp(req, "test-salt");
    const h2 = await hashClientIp(req, "test-salt");
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).not.toContain("203.0.113.42");
  });

  it("caps response stream reads cleanly without unbounded buffering", async () => {
    const bigPayload = "A".repeat(120000);
    const res = new Response(bigPayload);
    const capped = await limitReadText(res, 65536);
    expect(capped.truncated).toBe(true);
    expect(capped.bytes).toBe(65536);
    expect(capped.text.length).toBe(65536);
  });
});

describe("Dockerfile & Compose static precheck analyzer", () => {
  it("detects critical and high issues in insecure Dockerfiles", () => {
    const dockerfile = [
      "FROM ubuntu:latest",
      "ENV API_KEY=supersecretkey98765",
      "RUN apt-get update && apt-get install -y curl",
      "RUN curl -fsSL https://example.com/install.sh | sh",
      "ADD app.tar.gz /app/",
      "CMD [\"/app/server\"]"
    ].join("\n");

    const res = analyzeManifest(dockerfile);
    expect(res.kind).toBe("dockerfile");
    const ids = res.findings.map((f) => f.id);
    expect(ids).toContain("floating-latest-tag");
    expect(ids).toContain("missing-nonroot-user");
    expect(ids).toContain("missing-healthcheck");
    expect(ids).toContain("apt-no-cleanup");
    expect(ids).toContain("pipe-to-shell");
    expect(ids).toContain("hardcoded-secret");
    expect(ids).toContain("add-instead-of-copy");
    expect(res.score).toBeLessThan(30);
    expect(res.grade).toBe("F");
  });

  it("awards 100 / A+ to a hardened rootless digest-pinned Dockerfile", () => {
    const dockerfile = [
      "FROM debian:13-slim@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      "RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*",
      "COPY --chown=10001:10001 app /usr/local/bin/app",
      "USER 10001:10001",
      "HEALTHCHECK --interval=30s --timeout=5s CMD /usr/local/bin/app --health",
      "ENTRYPOINT [\"/usr/local/bin/app\"]"
    ].join("\n");

    const res = analyzeManifest(dockerfile);
    expect(res.kind).toBe("dockerfile");
    expect(res.findings).toHaveLength(0);
    expect(res.score).toBe(100);
    expect(res.grade).toBe("A+");
  });

  it("detects critical and high issues in insecure docker-compose.yml", () => {
    const compose = [
      "services:",
      "  web:",
      "    image: nginx:latest",
      "    user: root",
      "    privileged: true",
      "    ports:",
      "      - \"0.0.0.0:8080:80\"",
      "    volumes:",
      "      - /var/run/docker.sock:/var/run/docker.sock",
      "    environment:",
      "      POSTGRES_PASSWORD: hardcodedPassword123"
    ].join("\n");

    const res = analyzeManifest(compose);
    expect(res.kind).toBe("compose");
    const ids = res.findings.map((f) => f.id);
    expect(ids).toContain("floating-latest-tag");
    expect(ids).toContain("running-as-root");
    expect(ids).toContain("privileged-mode");
    expect(ids).toContain("docker-socket-mount");
    expect(ids).toContain("missing-cap-drop");
    expect(ids).toContain("missing-no-new-privileges");
    expect(ids).toContain("missing-read-only");
    expect(ids).toContain("wildcard-host-bind");
    expect(ids).toContain("hardcoded-secret");
    expect(res.score).toBe(0);
    expect(res.grade).toBe("F");
  });

  it("awards 100 / A+ to a hardened FNX Labs docker-compose.yml", () => {
    const compose = [
      "services:",
      "  ignis:",
      "    image: ghcr.io/dgcosenza/ignis@sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      "    read_only: true",
      "    cap_drop:",
      "      - ALL",
      "    security_opt:",
      "      - no-new-privileges:true",
      "    ports:",
      "      - \"127.0.0.1:8080:8080\"",
      "    environment:",
      "      APP_SECRET: ${APP_SECRET:?required}",
      "      PASSWORD_FILE: /run/secrets/password",
      "    healthcheck:",
      "      test: [\"CMD\", \"wget\", \"-qO-\", \"http://127.0.0.1:8080/health\"]"
    ].join("\n");

    const res = analyzeManifest(compose);
    expect(res.kind).toBe("compose");
    expect(res.findings).toHaveLength(0);
    expect(res.score).toBe(100);
    expect(res.grade).toBe("A+");
  });
});

describe("Security headers, DNSSEC, and email scoring math", () => {
  it("computes 100 / A+ for a fully hardened domain", () => {
    const report = computeCheckReport(
      "fnxlabs.net.ar",
      {
        reachable: true,
        finalUrl: "https://www.fnxlabs.net.ar/",
        httpStatus: 200,
        redirects: 1,
        latencyMs: 42,
        headers: {
          "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
          "content-security-policy": "default-src 'none'; script-src 'self'; frame-ancestors 'none'",
          "x-content-type-options": "nosniff",
          "x-frame-options": "DENY",
          "referrer-policy": "strict-origin-when-cross-origin",
          "permissions-policy": "camera=(), microphone=()",
          "cross-origin-opener-policy": "same-origin",
          "cross-origin-resource-policy": "same-origin",
          server: "cloudflare"
        },
        error: ""
      },
      {
        dnssecValidated: true,
        dnssecStatus: "validated",
        hasAddress: true,
        spf: "v=spf1 include:_spf.mx.cloudflare.net -all",
        dmarc: "v=DMARC1; p=reject; rua=mailto:dmarc@fnxlabs.net.ar",
        mx: ["10 route1.mx.cloudflare.net."],
        caa: ['0 issue "letsencrypt.org"'],
        dkimFound: ["default"]
      }
    );

    expect(report.score).toBe(100);
    expect(report.grade).toBe("A+");
    expect(report.categories.headers).toEqual({ score: 45, max: 45 });
    expect(report.categories.dnssec).toEqual({ score: 15, max: 15 });
    expect(report.categories.email).toEqual({ score: 25, max: 25 });
    expect(report.categories.transport).toEqual({ score: 15, max: 15 });
  });

  it("flags weak headers, X-Powered-By exposure, unsigned DNSSEC, and p=none DMARC", () => {
    const headers = evaluateSecurityHeaders(
      {
        "strict-transport-security": "max-age=3600",
        "content-security-policy": "default-src 'self' 'unsafe-inline'",
        "x-powered-by": "PHP/8.3.1",
        server: "nginx/1.24.0"
      },
      true
    );
    const byId = new Map(headers.map((h) => [h.id, h]));
    expect(byId.get("hsts")?.status).toBe("warn");
    expect(byId.get("csp")?.status).toBe("warn");
    expect(byId.get("xcto")?.status).toBe("fail");
    expect(byId.get("server-exposure")?.status).toBe("warn");

    const emailEval = evaluateEmailAndDns("example.org", {
      dnssecValidated: false,
      dnssecStatus: "unsigned",
      hasAddress: true,
      spf: "v=spf1 +all",
      dmarc: "v=DMARC1; p=none;",
      mx: [],
      caa: [],
      dkimFound: []
    });
    expect(emailEval.dnssec.points).toBe(0);
    const emailById = new Map(emailEval.email.checks.map((c) => [c.id, c]));
    expect(emailById.get("spf")?.status).toBe("fail");
    expect(emailById.get("dmarc")?.status).toBe("warn");
    expect(emailById.get("dmarc")?.points).toBe(4);
    expect(scoreToGrade(95)).toBe("A+");
    expect(scoreToGrade(86)).toBe("A");
    expect(scoreToGrade(75)).toBe("B");
    expect(scoreToGrade(60)).toBe("C");
    expect(scoreToGrade(45)).toBe("D");
    expect(scoreToGrade(20)).toBe("F");
  });

  it("distinguishes script-src unsafe-inline from style-src unsafe-inline in CSP", () => {
    const strictScriptCsp = evaluateSecurityHeaders(
      {
        "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
        "content-security-policy":
          "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; script-src-attr 'none'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'"
      },
      true
    );
    const strictCspCheck = strictScriptCsp.find((h) => h.id === "csp");
    expect(strictCspCheck?.status).toBe("pass");
    expect(strictCspCheck?.points).toBe(10);

    const weakScriptCsp = evaluateSecurityHeaders(
      {
        "content-security-policy":
          "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self'; frame-ancestors 'none'"
      },
      true
    );
    const weakCspCheck = weakScriptCsp.find((h) => h.id === "csp");
    expect(weakCspCheck?.status).toBe("warn");
    expect(weakCspCheck?.points).toBe(5);

    const wildcardFrameCsp = evaluateSecurityHeaders(
      {
        "content-security-policy": "default-src 'self'; frame-ancestors *"
      },
      true
    );
    expect(wildcardFrameCsp.find((h) => h.id === "xfo")?.status).toBe("fail");

    const unreachableReport = computeCheckReport(
      "unreachable.example",
      {
        reachable: false,
        finalUrl: "https://unreachable.example/",
        httpStatus: 0,
        redirects: 0,
        latencyMs: 120,
        headers: {},
        error: "Connection refused"
      },
      {
        dnssecValidated: false,
        dnssecStatus: "unsigned",
        hasAddress: false,
        spf: "",
        dmarc: "",
        mx: [],
        caa: [],
        dkimFound: []
      }
    );
    expect(unreachableReport.categories.transport.score).toBe(0);
    expect(unreachableReport.transport.https_ok).toBe(false);
  });

  it("monitors only FNX Labs, Daniel Cosenza, and OCI registry targets", () => {
    expect(STATUS_TARGETS).toHaveLength(13);
    const allowedHosts = new Set([
      "www.fnxlabs.net.ar",
      "danielcosenza.com",
      "catalog.fnxlabs.net.ar",
      "ignis-demo.fnxlabs.net.ar",
      "portal.fnxlabs.net.ar",
      "forum.fnxlabs.net.ar",
      "bbs.fnxlabs.net.ar",
      "www.silviaotaka.net.ar",
      "dgcosenza.wordpress.com",
      "hub.docker.com",
      "github.com",
      "gitlab.com"
    ]);
    for (const target of STATUS_TARGETS) {
      const host = new URL(target.url).hostname;
      expect(allowedHosts.has(host)).toBe(true);
      expect(host).not.toBe("dgcosenza.github.io");
      expect(host).not.toBe("ignis.fnxlabs.net.ar");
      expect(host.endsWith("fnxlabs-server.net.ar")).toBe(false);
    }
  });
});

describe("Host routing map for all 10 subdomains", () => {
  it("maps every FNX Labs and retro custom domain accurately", () => {
    const expected: Array<[string, string]> = [
      ["check.fnxlabs.net.ar", "check"],
      ["status.fnxlabs.net.ar", "status"],
      ["ignis-demo.fnxlabs.net.ar", "ignis"],
      ["audit.fnxlabs.net.ar", "audit"],
      ["compose.fnxlabs.net.ar", "compose"],
      ["korvus.fnxlabs.net.ar", "korvus"],
      ["cupo.fnxlabs.net.ar", "cupo"],
      ["roadmap.fnxlabs.net.ar", "roadmap"],
      ["links.fnxlabs.net.ar", "links"],
      ["retro.danielcosenza.com", "retro"]
    ];

    expect(Object.keys(HOST_TO_APP)).toHaveLength(10);
    for (const [host, slug] of expected) {
      expect(resolveAppSlug(new URL("https://" + host + "/"))).toBe(slug);
      expect(buildAssetPath(slug, "/")).toBe("/apps/" + slug + "/index.html");
      expect(buildAssetPath(slug, "/app.js")).toBe("/apps/" + slug + "/app.js");
    }
  });

  it("supports ?app=<slug> and Referer fallback on localhost and rejects path traversal", () => {
    expect(resolveAppSlug(new URL("http://localhost:8787/?app=compose"))).toBe("compose");
    expect(
      resolveAppSlug(new URL("http://127.0.0.1:8787/app.js"), "http://127.0.0.1:8787/?app=cupo")
    ).toBe("cupo");
    expect(resolveAppSlug(new URL("https://unknown.example.com/"))).toBeNull();
    expect(resolveAppSlug(new URL("https://ignis.fnxlabs.net.ar/"))).toBeNull();
    expect(buildAssetPath("check", "/../../etc/passwd")).toBeNull();
  });
});

describe("Worker fetch integration with mock D1 and ASSETS", () => {
  it("serves mapped app HTML with strict CSP and HSTS headers", async () => {
    const { env, ctx } = createMockEnv();
    const res = await worker.fetch(new Request("https://check.fnxlabs.net.ar/"), env, ctx);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("/apps/check/index.html");
    expect(res.headers.get("content-security-policy")).toContain("script-src 'self'");
    expect(res.headers.get("content-security-policy")).toContain("connect-src 'self'");
    expect(res.headers.get("strict-transport-security")).toContain("max-age=63072000");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cache-control")).toBe("no-cache");
  });

  it("blocks SSRF attempts at /api/check with HTTP 400", async () => {
    const { env, ctx } = createMockEnv();
    const res = await worker.fetch(
      new Request("https://check.fnxlabs.net.ar/api/check?domain=169.254.169.254"),
      env,
      ctx
    );
    expect(res.status).toBe(400);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("handles /api/audit/precheck and /api/audit/submit with honeypot and D1 storage", async () => {
    const { env, ctx, auditRequests } = createMockEnv();

    const honeypotRes = await worker.fetch(
      new Request("https://audit.fnxlabs.net.ar/api/audit/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Spam Bot",
          email: "bot@example.com",
          scope: "Docker Audit",
          stack_summary: "Some stack description here",
          website: "https://spam.example"
        })
      }),
      env,
      ctx
    );
    expect(honeypotRes.status).toBe(400);

    const submitRes = await worker.fetch(
      new Request("https://audit.fnxlabs.net.ar/api/audit/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "198.51.100.12"
        },
        body: JSON.stringify({
          name: "Alex Rivera",
          email: "alex@example.org",
          company: "Example Ops",
          scope: "Container & Cloudflare Hardening",
          target_domain: "example.org",
          stack_summary: "12 Docker containers behind Cloudflare Tunnel on Debian 13.",
          manifest: "FROM ubuntu:latest\nCMD [\"/bin/sh\"]",
          website: ""
        })
      }),
      env,
      ctx
    );
    expect(submitRes.status).toBe(201);
    const body = (await submitRes.json()) as {
      ok: boolean;
      id: string;
      precheck: { score: number; grade: string };
      mailto_url: string;
    };
    expect(body.ok).toBe(true);
    expect(body.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(body.precheck.score).toBeLessThan(100);
    expect(body.mailto_url).toContain("mailto:contacto@fnxlabs.net.ar");
    expect(auditRequests).toHaveLength(1);
  });

  it("supports /api/roadmap list, toggle vote, and validated suggestion", async () => {
    const { env, ctx } = createMockEnv();
    const ipHeaders = {
      "Content-Type": "application/json",
      "cf-connecting-ip": "198.51.100.99"
    };

    const listRes = await worker.fetch(
      new Request("https://roadmap.fnxlabs.net.ar/api/roadmap", { headers: ipHeaders }),
      env,
      ctx
    );
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as { items: Array<{ id: number; votes: number }> };
    expect(listData.items[0]?.votes).toBe(14);

    const voteUp = await worker.fetch(
      new Request("https://roadmap.fnxlabs.net.ar/api/roadmap/vote", {
        method: "POST",
        headers: ipHeaders,
        body: JSON.stringify({ item_id: 1 })
      }),
      env,
      ctx
    );
    expect(voteUp.status).toBe(200);
    expect(await voteUp.json()).toEqual({ ok: true, item_id: 1, voted: true, votes: 15 });

    const voteOff = await worker.fetch(
      new Request("https://roadmap.fnxlabs.net.ar/api/roadmap/vote", {
        method: "POST",
        headers: ipHeaders,
        body: JSON.stringify({ item_id: 1 })
      }),
      env,
      ctx
    );
    expect(voteOff.status).toBe(200);
    expect(await voteOff.json()).toEqual({ ok: true, item_id: 1, voted: false, votes: 14 });

    const badProject = await worker.fetch(
      new Request("https://roadmap.fnxlabs.net.ar/api/roadmap/suggest", {
        method: "POST",
        headers: ipHeaders,
        body: JSON.stringify({
          project: "InvalidProject",
          title: "Valid proposal title",
          description: "Valid proposal description with enough characters."
        })
      }),
      env,
      ctx
    );
    expect(badProject.status).toBe(400);

    const suggestOk = await worker.fetch(
      new Request("https://roadmap.fnxlabs.net.ar/api/roadmap/suggest", {
        method: "POST",
        headers: ipHeaders,
        body: JSON.stringify({
          project: "Catalog",
          title: "Hardened Postgres 18 rootless container",
          description: "Daily rebuilt Debian 13 PostgreSQL 18 container with Cosign OIDC signatures.",
          website: ""
        })
      }),
      env,
      ctx
    );
    expect(suggestOk.status).toBe(201);
    const created = (await suggestOk.json()) as { ok: boolean; item: { project: string; votes: number } };
    expect(created.ok).toBe(true);
    expect(created.item.project).toBe("Catalog");
    expect(created.item.votes).toBe(1);
  });

  it("strips cache-busting query strings when serving /shared/* assets", async () => {
    const { env, ctx } = createMockEnv();
    let seenUrl = "";
    const origFetch = env.ASSETS.fetch;
    env.ASSETS = {
      fetch: async (input: RequestInfo | URL) => {
        seenUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
        return origFetch(input);
      }
    } as unknown as Fetcher;

    const res = await worker.fetch(
      new Request("https://check.fnxlabs.net.ar/shared/theme-init.js?v=20261227b"),
      env,
      ctx
    );
    expect(res.status).toBe(200);
    expect(seenUrl).toBe("https://check.fnxlabs.net.ar/shared/theme-init.js");
    expect(await res.text()).toContain("/shared/theme-init.js");
    expect(res.headers.get("Cache-Control")).toContain("max-age=86400");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("prevents concurrent vote race inflation, rejects /shared/ traversal, and enforces HSTS on APIs", async () => {
    const { env, ctx } = createMockEnv();
    const ipHeaders = {
      "Content-Type": "application/json",
      "cf-connecting-ip": "198.51.100.77"
    };

    // Deterministic barrier to force all 6 concurrent requests to observe the same SELECT state
    const origPrepare = env.DB.prepare.bind(env.DB);
    let barrierTarget = 6;
    let barrierArrived = 0;
    let releaseBarrier: (() => void) | null = null;
    let barrierPromise = new Promise<void>((resolve) => {
      releaseBarrier = resolve;
    });
    const resetBarrier = (n: number) => {
      barrierTarget = n;
      barrierArrived = 0;
      barrierPromise = new Promise<void>((resolve) => {
        releaseBarrier = resolve;
      });
    };

    env.DB.prepare = ((sql: string) => {
      const stmt = origPrepare(sql);
      if (!sql.includes("SELECT item_id FROM roadmap_votes WHERE item_id = ?1")) {
        return stmt;
      }
      const wrapStmt = (inner: D1PreparedStatement): D1PreparedStatement =>
        ({
          ...inner,
          bind: (...args: unknown[]) => wrapStmt(inner.bind(...args)),
          first: async <T = unknown>() => {
            const res = await inner.first<T>();
            barrierArrived += 1;
            if (barrierArrived >= barrierTarget && releaseBarrier) {
              releaseBarrier();
            } else {
              await barrierPromise;
            }
            return res;
          }
        }) as unknown as D1PreparedStatement;
      return wrapStmt(stmt);
    }) as D1Database["prepare"];

    resetBarrier(6);
    const burstUp = await Promise.all(
      Array.from({ length: 6 }, () =>
        worker.fetch(
          new Request("https://roadmap.fnxlabs.net.ar/api/roadmap/vote", {
            method: "POST",
            headers: ipHeaders,
            body: JSON.stringify({ item_id: 1 })
          }),
          env,
          ctx
        )
      )
    );
    for (const r of burstUp) {
      expect(r.status).toBe(200);
    }

    const afterUp = (await (
      await worker.fetch(new Request("https://roadmap.fnxlabs.net.ar/api/roadmap", { headers: ipHeaders }), env, ctx)
    ).json()) as { items: Array<{ id: number; votes: number }> };
    expect(afterUp.items[0]?.votes).toBe(15);

    resetBarrier(6);
    const burstDown = await Promise.all(
      Array.from({ length: 6 }, () =>
        worker.fetch(
          new Request("https://roadmap.fnxlabs.net.ar/api/roadmap/vote", {
            method: "POST",
            headers: ipHeaders,
            body: JSON.stringify({ item_id: 1 })
          }),
          env,
          ctx
        )
      )
    );
    for (const r of burstDown) {
      expect(r.status).toBe(200);
    }

    const afterDown = (await (
      await worker.fetch(new Request("https://roadmap.fnxlabs.net.ar/api/roadmap", { headers: ipHeaders }), env, ctx)
    ).json()) as { items: Array<{ id: number; votes: number }> };
    expect(afterDown.items[0]?.votes).toBe(14);

    const traversal = await worker.fetch(
      new Request("https://check.fnxlabs.net.ar/shared/..%2fapps/audit/index.html"),
      env,
      ctx
    );
    expect(traversal.status).toBe(400);

    const health = await worker.fetch(new Request("https://check.fnxlabs.net.ar/api/health"), env, ctx);
    expect(health.status).toBe(200);
    expect(health.headers.get("strict-transport-security")).toContain("max-age=63072000");
    expect(health.headers.get("cross-origin-resource-policy")).toBe("same-origin");

    const crlfAudit = await worker.fetch(
      new Request("https://audit.fnxlabs.net.ar/api/audit/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "198.51.100.88"
        },
        body: JSON.stringify({
          name: "Alex\r\nBcc: evil@example.com",
          email: "alex@example.org",
          scope: "Container\r\nHardening",
          stack_summary: "Debian 13 hardened containers behind Cloudflare edge.",
          website: ""
        })
      }),
      env,
      ctx
    );
    expect(crlfAudit.status).toBe(201);
    const crlfData = (await crlfAudit.json()) as { mailto_url: string };
    expect(crlfData.mailto_url).not.toContain("%0D");
    expect(crlfData.mailto_url).toContain("Container%20Hardening");
  });

  it("keeps Ignis fallback release metadata pinned to v1.4.1", () => {
    expect(FALLBACK_PROJECTS.ignis.version).toBe("v1.4.1");
    expect(FALLBACK_PROJECTS.ignis.tag).toBe("v1.4.1");
    expect(FALLBACK_PROJECTS.ignis.name).toBe("Ignis v1.4.1");
    expect(FALLBACK_PROJECTS.ignis.release_url).toBe("https://github.com/dgcosenza/ignis/releases/tag/v1.4.1");
  });
});
