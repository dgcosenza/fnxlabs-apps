/* Live Security Headers, DNSSEC, and Email Auth Auditor (/api/check)
 * Attribution: Daniel G. Cosenza from FNX Labs.
 */

import {
  checkRateLimit,
  getIpSalt,
  hashClientIp,
  isBlockedHostname,
  isBlockedIpAddress,
  isSafeTargetHostname,
  jsonResponse,
  limitReadText,
  validateDomain
} from "./security";
import { socketHttpsRequest } from "./socket-http";

export type CheckStatus = "pass" | "warn" | "fail";

export interface CheckItem {
  id: string;
  name: string;
  status: CheckStatus;
  value: string;
  detail: string;
  fix: string;
  points: number;
  max_points: number;
}

export interface HttpProbeResult {
  reachable: boolean;
  finalUrl: string;
  httpStatus: number;
  redirects: number;
  latencyMs: number;
  headers: Record<string, string>;
  error: string;
}

export interface DnsJsonAnswer {
  name?: string;
  type?: number;
  TTL?: number;
  data?: string;
}

export interface DnsJsonResponse {
  Status?: number;
  AD?: boolean;
  Answer?: DnsJsonAnswer[];
}

export interface EmailDnsSnapshot {
  dnssecValidated: boolean;
  dnssecStatus: "validated" | "unsigned" | "invalid" | "unknown";
  hasAddress: boolean;
  spf: string;
  dmarc: string;
  mx: string[];
  caa: string[];
  dkimFound: string[];
}

export interface SecurityScoreSummary {
  score: number;
  grade: "A+" | "A" | "B" | "C" | "D" | "F";
  categories: {
    headers: { score: number; max: number };
    dnssec: { score: number; max: number };
    email: { score: number; max: number };
    transport: { score: number; max: number };
  };
  headers: CheckItem[];
  dnssec: {
    validated: boolean;
    status: "validated" | "unsigned" | "invalid" | "unknown";
    detail: string;
    fix: string;
    points: number;
    max_points: number;
  };
  email: {
    spf: string;
    dmarc: string;
    mx: string[];
    caa: string[];
    dkim_found: string[];
    checks: CheckItem[];
  };
  transport: {
    https_ok: boolean;
    final_url: string;
    http_status: number;
    redirects: number;
    server: string;
    latency_ms: number;
    checks: CheckItem[];
  };
}

const DKIM_SELECTORS = [
  "default",
  "google",
  "brevo1",
  "brevo2",
  "selector1",
  "selector2",
  "mail",
  "k1"
];

const ONE_YEAR_SECONDS = 31536000;
const MAX_REDIRECT_HOPS = 5;

export function scoreToGrade(score: number): "A+" | "A" | "B" | "C" | "D" | "F" {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  if (clamped >= 93) return "A+";
  if (clamped >= 85) return "A";
  if (clamped >= 72) return "B";
  if (clamped >= 58) return "C";
  if (clamped >= 42) return "D";
  return "F";
}

function unquoteTxt(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed
      .slice(1, -1)
      .replace(/"\s+"/g, "")
      .replace(/\\"/g, '"');
  }
  return trimmed;
}

function parseCspDirectives(csp: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const directives = csp.split(";");
  for (const rawDir of directives) {
    const tokens = rawDir.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    const name = (tokens[0] ?? "").toLowerCase();
    if (!map.has(name)) {
      map.set(name, tokens.slice(1).map((tok) => tok.toLowerCase()));
    }
  }
  return map;
}

function directiveHasUnsafeInlineWithoutNonceOrHash(tokens: string[]): boolean {
  if (!tokens.includes("'unsafe-inline'")) return false;
  // Per CSP3, 'unsafe-inline' is ignored when a nonce, hash, or 'strict-dynamic' is present
  const hasMitigation = tokens.some(
    (tok) =>
      tok === "'strict-dynamic'" ||
      tok.startsWith("'nonce-") ||
      tok.startsWith("'sha256-") ||
      tok.startsWith("'sha384-") ||
      tok.startsWith("'sha512-")
  );
  return !hasMitigation;
}

export function evaluateSecurityHeaders(
  headers: Record<string, string>,
  reachable: boolean
): CheckItem[] {
  const checks: CheckItem[] = [];

  if (!reachable) {
    return [
      {
        id: "http-unreachable",
        name: "HTTPS Response",
        status: "fail",
        value: "",
        detail: "Could not retrieve HTTP headers over HTTPS from target host.",
        fix: "Verify DNS resolution, port 443 reachability, and a valid TLS certificate.",
        points: 0,
        max_points: 45
      }
    ];
  }

  // 1. Strict-Transport-Security (9 pts)
  const hsts = (headers["strict-transport-security"] ?? "").trim();
  if (!hsts) {
    checks.push({
      id: "hsts",
      name: "Strict-Transport-Security",
      status: "fail",
      value: "",
      detail: "Missing HSTS header leaves first-hop connections vulnerable to SSL stripping.",
      fix: "Strict-Transport-Security: max-age=63072000; includeSubDomains; preload",
      points: 0,
      max_points: 9
    });
  } else {
    const maxAgeMatch = /max-age\s*=\s*(\d+)/i.exec(hsts);
    const maxAge = maxAgeMatch ? Number.parseInt(maxAgeMatch[1] ?? "0", 10) : 0;
    const hasSub = /includesubdomains/i.test(hsts);
    const hasPreload = /\bpreload\b/i.test(hsts);
    if (maxAge >= ONE_YEAR_SECONDS && hasSub) {
      checks.push({
        id: "hsts",
        name: "Strict-Transport-Security",
        status: "pass",
        value: hsts,
        detail: hasPreload
          ? "Strong HSTS policy with at least 1 year max-age, includeSubDomains, and preload."
          : "Strong HSTS policy with at least 1 year max-age and includeSubDomains.",
        fix: hasPreload ? "" : "Strict-Transport-Security: max-age=63072000; includeSubDomains; preload",
        points: 9,
        max_points: 9
      });
    } else {
      checks.push({
        id: "hsts",
        name: "Strict-Transport-Security",
        status: "warn",
        value: hsts,
        detail: "HSTS is present, but max-age should be at least 31536000 seconds with includeSubDomains.",
        fix: "Strict-Transport-Security: max-age=63072000; includeSubDomains; preload",
        points: 5,
        max_points: 9
      });
    }
  }

  // 2. Content-Security-Policy (10 pts)
  const csp = (headers["content-security-policy"] ?? "").trim();
  if (!csp) {
    checks.push({
      id: "csp",
      name: "Content-Security-Policy",
      status: "fail",
      value: "",
      detail: "Missing Content-Security-Policy allows injected scripts and unauthorized origins.",
      fix: "Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
      points: 0,
      max_points: 10
    });
  } else {
    const directives = parseCspDirectives(csp);
    const defaultSrc = directives.get("default-src") ?? [];
    const scriptSrc = directives.get("script-src") ?? defaultSrc;
    const scriptElemSrc = directives.get("script-src-elem") ?? scriptSrc;
    const scriptAttrSrc = directives.get("script-src-attr") ?? [];
    const styleSrc = directives.get("style-src") ?? defaultSrc;

    const hasScriptUnsafeInline =
      directiveHasUnsafeInlineWithoutNonceOrHash(scriptSrc) ||
      directiveHasUnsafeInlineWithoutNonceOrHash(scriptElemSrc) ||
      directiveHasUnsafeInlineWithoutNonceOrHash(scriptAttrSrc);
    const hasScriptUnsafeEval =
      scriptSrc.includes("'unsafe-eval'") || scriptElemSrc.includes("'unsafe-eval'");
    const hasScriptWildcard =
      scriptSrc.includes("*") ||
      scriptElemSrc.includes("*") ||
      defaultSrc.includes("*");
    const hasStyleUnsafeInline = styleSrc.includes("'unsafe-inline'");

    if (hasScriptUnsafeInline || hasScriptUnsafeEval || hasScriptWildcard) {
      const reasons: string[] = [];
      if (hasScriptUnsafeInline) reasons.push("unsafe-inline in script-src");
      if (hasScriptUnsafeEval) reasons.push("unsafe-eval in script-src");
      if (hasScriptWildcard) reasons.push("wildcard source");
      checks.push({
        id: "csp",
        name: "Content-Security-Policy",
        status: "warn",
        value: csp,
        detail: "CSP is present but script execution is weakened by: " + reasons.join(", ") + ".",
        fix: "Remove unsafe-inline, unsafe-eval, and wildcards from script-src/default-src by using external scripts, hashes, or nonces.",
        points: 5,
        max_points: 10
      });
    } else {
      checks.push({
        id: "csp",
        name: "Content-Security-Policy",
        status: "pass",
        value: csp,
        detail: hasStyleUnsafeInline
          ? "Strict script execution CSP enforced without unsafe-inline, unsafe-eval, or wildcard script sources (inline styles permitted in style-src)."
          : "Strict Content-Security-Policy enforced without unsafe-inline, unsafe-eval, or wildcard script sources.",
        fix: "",
        points: 10,
        max_points: 10
      });
    }
  }

  // 3. X-Content-Type-Options (6 pts)
  const xcto = (headers["x-content-type-options"] ?? "").trim();
  if (xcto.toLowerCase() === "nosniff") {
    checks.push({
      id: "xcto",
      name: "X-Content-Type-Options",
      status: "pass",
      value: xcto,
      detail: "MIME type sniffing protection is enabled with nosniff.",
      fix: "",
      points: 6,
      max_points: 6
    });
  } else {
    checks.push({
      id: "xcto",
      name: "X-Content-Type-Options",
      status: "fail",
      value: xcto,
      detail: "Missing X-Content-Type-Options: nosniff allows MIME confusion attacks.",
      fix: "X-Content-Type-Options: nosniff",
      points: 0,
      max_points: 6
    });
  }

  // 4. X-Frame-Options / CSP frame-ancestors (6 pts)
  const xfo = (headers["x-frame-options"] ?? "").trim();
  const cspDirectives = csp ? parseCspDirectives(csp) : new Map<string, string[]>();
  const frameAncestorsTokens = cspDirectives.get("frame-ancestors") ?? [];
  const hasFrameAncestors = frameAncestorsTokens.length > 0 && !frameAncestorsTokens.includes("*");
  const xfoUpper = xfo.toUpperCase();
  if (xfoUpper === "DENY" || xfoUpper === "SAMEORIGIN" || hasFrameAncestors) {
    checks.push({
      id: "xfo",
      name: "X-Frame-Options",
      status: "pass",
      value: xfo || "Covered by CSP frame-ancestors",
      detail: "Clickjacking framing protection is enforced.",
      fix: "",
      points: 6,
      max_points: 6
    });
  } else {
    checks.push({
      id: "xfo",
      name: "X-Frame-Options",
      status: "fail",
      value: xfo,
      detail: "Neither X-Frame-Options nor CSP frame-ancestors restricts framing.",
      fix: "X-Frame-Options: DENY",
      points: 0,
      max_points: 6
    });
  }

  // 5. Referrer-Policy (4 pts)
  const rp = (headers["referrer-policy"] ?? "").trim();
  const strongReferrer = [
    "no-referrer",
    "same-origin",
    "strict-origin",
    "strict-origin-when-cross-origin"
  ];
  if (rp && strongReferrer.includes(rp.toLowerCase())) {
    checks.push({
      id: "referrer-policy",
      name: "Referrer-Policy",
      status: "pass",
      value: rp,
      detail: "Privacy-preserving Referrer-Policy is active.",
      fix: "",
      points: 4,
      max_points: 4
    });
  } else if (rp) {
    checks.push({
      id: "referrer-policy",
      name: "Referrer-Policy",
      status: "warn",
      value: rp,
      detail: "Referrer-Policy is set, but a stricter value is recommended.",
      fix: "Referrer-Policy: strict-origin-when-cross-origin",
      points: 2,
      max_points: 4
    });
  } else {
    checks.push({
      id: "referrer-policy",
      name: "Referrer-Policy",
      status: "fail",
      value: "",
      detail: "Missing Referrer-Policy can leak sensitive URL paths across origins.",
      fix: "Referrer-Policy: strict-origin-when-cross-origin",
      points: 0,
      max_points: 4
    });
  }

  // 6. Permissions-Policy (3 pts)
  const pp = (headers["permissions-policy"] ?? "").trim();
  if (pp) {
    checks.push({
      id: "permissions-policy",
      name: "Permissions-Policy",
      status: "pass",
      value: pp,
      detail: "Permissions-Policy restricts powerful browser features.",
      fix: "",
      points: 3,
      max_points: 3
    });
  } else {
    checks.push({
      id: "permissions-policy",
      name: "Permissions-Policy",
      status: "warn",
      value: "",
      detail: "Permissions-Policy header is not set.",
      fix: "Permissions-Policy: camera=(), geolocation=(), microphone=(), payment=()",
      points: 0,
      max_points: 3
    });
  }

  // 7. Cross-Origin-Opener-Policy (3 pts)
  const coop = (headers["cross-origin-opener-policy"] ?? "").trim();
  if (coop.toLowerCase() === "same-origin" || coop.toLowerCase() === "same-origin-allow-popups") {
    checks.push({
      id: "coop",
      name: "Cross-Origin-Opener-Policy",
      status: "pass",
      value: coop,
      detail: "Cross-Origin-Opener-Policy isolates browsing context groups.",
      fix: "",
      points: 3,
      max_points: 3
    });
  } else {
    checks.push({
      id: "coop",
      name: "Cross-Origin-Opener-Policy",
      status: "warn",
      value: coop,
      detail: "Cross-Origin-Opener-Policy is not set to same-origin.",
      fix: "Cross-Origin-Opener-Policy: same-origin",
      points: 0,
      max_points: 3
    });
  }

  // 8. Cross-Origin-Resource-Policy (2 pts)
  const corp = (headers["cross-origin-resource-policy"] ?? "").trim();
  if (
    corp.toLowerCase() === "same-origin" ||
    corp.toLowerCase() === "same-site" ||
    corp.toLowerCase() === "cross-origin"
  ) {
    checks.push({
      id: "corp",
      name: "Cross-Origin-Resource-Policy",
      status: "pass",
      value: corp,
      detail: "Cross-Origin-Resource-Policy declares explicit resource sharing boundaries.",
      fix: "",
      points: 2,
      max_points: 2
    });
  } else {
    checks.push({
      id: "corp",
      name: "Cross-Origin-Resource-Policy",
      status: "warn",
      value: corp,
      detail: "Cross-Origin-Resource-Policy header is not set.",
      fix: "Cross-Origin-Resource-Policy: same-origin",
      points: 0,
      max_points: 2
    });
  }

  // 9. Server / X-Powered-By Exposure (2 pts)
  const server = (headers["server"] ?? "").trim();
  const poweredBy = (headers["x-powered-by"] ?? "").trim();
  const exposesVersion = /\/\d+\.\d+/.test(server);
  if (poweredBy || exposesVersion) {
    const exposedValue = [
      server ? "Server: " + server : "",
      poweredBy ? "X-Powered-By: " + poweredBy : ""
    ]
      .filter(Boolean)
      .join(" | ");
    checks.push({
      id: "server-exposure",
      name: "Server / X-Powered-By Exposure",
      status: "warn",
      value: exposedValue,
      detail: "Response headers disclose runtime or web server version fingerprints.",
      fix: "Disable server_tokens in NGINX and remove X-Powered-By at the application or edge layer.",
      points: 0,
      max_points: 2
    });
  } else {
    checks.push({
      id: "server-exposure",
      name: "Server / X-Powered-By Exposure",
      status: "pass",
      value: server || "Hidden",
      detail: "No X-Powered-By header or verbose server version string exposed.",
      fix: "",
      points: 2,
      max_points: 2
    });
  }

  return checks;
}

export function evaluateEmailAndDns(domain: string, dns: EmailDnsSnapshot): {
  dnssec: SecurityScoreSummary["dnssec"];
  email: SecurityScoreSummary["email"];
} {
  const dnssecPoints = dns.dnssecValidated ? 15 : 0;
  const dnssec: SecurityScoreSummary["dnssec"] = {
    validated: dns.dnssecValidated,
    status: dns.dnssecStatus,
    detail: dns.dnssecValidated
      ? "DNSSEC chain validated (AD flag set) over Cloudflare DNS-over-HTTPS."
      : dns.dnssecStatus === "invalid"
        ? "DNSSEC validation failed (SERVFAIL). Check DS records and zone signatures immediately."
        : "DNSSEC is not signed or validated for this domain.",
    fix: dns.dnssecValidated
      ? ""
      : "Enable DNSSEC in your DNS provider and publish the DS record at your domain registrar.",
    points: dnssecPoints,
    max_points: 15
  };

  const checks: CheckItem[] = [];

  // SPF (8 pts)
  if (!dns.spf) {
    checks.push({
      id: "spf",
      name: "SPF",
      status: "fail",
      value: "",
      detail: "No SPF TXT record found at apex.",
      fix: 'TXT @ "v=spf1 include:_spf.yourmail.example -all"',
      points: 0,
      max_points: 8
    });
  } else if (/\+all\b/i.test(dns.spf)) {
    checks.push({
      id: "spf",
      name: "SPF",
      status: "fail",
      value: dns.spf,
      detail: "SPF record uses +all which authorizes any host on the internet to send mail.",
      fix: 'Replace +all with -all (hardfail) or ~all (softfail) in your SPF TXT record.',
      points: 0,
      max_points: 8
    });
  } else if (/(?:-all|~all)\b/i.test(dns.spf)) {
    checks.push({
      id: "spf",
      name: "SPF",
      status: "pass",
      value: dns.spf,
      detail: /-all\b/i.test(dns.spf)
        ? "SPF record enforces strict hardfail (-all)."
        : "SPF record enforces softfail (~all) for unauthorized senders.",
      fix: "",
      points: 8,
      max_points: 8
    });
  } else {
    checks.push({
      id: "spf",
      name: "SPF",
      status: "warn",
      value: dns.spf,
      detail: "SPF record is present but lacks a clear -all or ~all terminal mechanism.",
      fix: 'End your SPF record with -all or ~all.',
      points: 4,
      max_points: 8
    });
  }

  // DMARC (9 pts)
  if (!dns.dmarc) {
    checks.push({
      id: "dmarc",
      name: "DMARC",
      status: "fail",
      value: "",
      detail: "No DMARC TXT record found at _dmarc." + domain + ".",
      fix: 'TXT _dmarc "v=DMARC1; p=quarantine; rua=mailto:dmarc@' + domain + '; adkim=s; aspf=s"',
      points: 0,
      max_points: 9
    });
  } else {
    const policyMatch = /\bp\s*=\s*(reject|quarantine|none)\b/i.exec(dns.dmarc);
    const policy = (policyMatch?.[1] ?? "none").toLowerCase();
    if (policy === "reject") {
      checks.push({
        id: "dmarc",
        name: "DMARC",
        status: "pass",
        value: dns.dmarc,
        detail: "DMARC enforces p=reject to block spoofed messages.",
        fix: "",
        points: 9,
        max_points: 9
      });
    } else if (policy === "quarantine") {
      checks.push({
        id: "dmarc",
        name: "DMARC",
        status: "pass",
        value: dns.dmarc,
        detail: "DMARC enforces p=quarantine for unauthenticated senders.",
        fix: "Consider upgrading p=quarantine to p=reject after verifying legitimate senders.",
        points: 8,
        max_points: 9
      });
    } else {
      checks.push({
        id: "dmarc",
        name: "DMARC",
        status: "warn",
        value: dns.dmarc,
        detail: "DMARC record is in monitoring-only mode (p=none) and does not block spoofing.",
        fix: 'TXT _dmarc "v=DMARC1; p=quarantine; rua=mailto:dmarc@' + domain + '; adkim=s; aspf=s"',
        points: 4,
        max_points: 9
      });
    }
  }

  // DKIM (3 pts)
  if (dns.dkimFound.length > 0) {
    checks.push({
      id: "dkim",
      name: "DKIM",
      status: "pass",
      value: dns.dkimFound.join(", "),
      detail: "Detected active DKIM public key record(s) for standard selectors.",
      fix: "",
      points: 3,
      max_points: 3
    });
  } else {
    checks.push({
      id: "dkim",
      name: "DKIM",
      status: "warn",
      value: "",
      detail: "No DKIM key found under common selectors (custom selector names may still be in use).",
      fix: "Publish DKIM TXT/CNAME records from your mail provider and align with DMARC.",
      points: 0,
      max_points: 3
    });
  }

  // MX (2 pts)
  if (dns.mx.length > 0) {
    checks.push({
      id: "mx",
      name: "MX",
      status: "pass",
      value: dns.mx.join(", "),
      detail: "Mail exchanger records published for inbound delivery.",
      fix: "",
      points: 2,
      max_points: 2
    });
  } else {
    checks.push({
      id: "mx",
      name: "MX",
      status: "warn",
      value: "",
      detail: "No MX records published (acceptable for web-only domains that publish v=spf1 -all).",
      fix: 'For non-mail domains, publish SPF "v=spf1 -all" and DMARC "v=DMARC1; p=reject;".',
      points: 1,
      max_points: 2
    });
  }

  // CAA (3 pts)
  if (dns.caa.length > 0) {
    checks.push({
      id: "caa",
      name: "CAA",
      status: "pass",
      value: dns.caa.join(", "),
      detail: "CAA records restrict which Certificate Authorities may issue TLS certificates.",
      fix: "",
      points: 3,
      max_points: 3
    });
  } else {
    checks.push({
      id: "caa",
      name: "CAA",
      status: "warn",
      value: "",
      detail: "No CAA record restricts certificate issuance to approved authorities.",
      fix: 'CAA @ 0 issue "letsencrypt.org"',
      points: 0,
      max_points: 3
    });
  }

  return {
    dnssec,
    email: {
      spf: dns.spf,
      dmarc: dns.dmarc,
      mx: dns.mx,
      caa: dns.caa,
      dkim_found: dns.dkimFound,
      checks
    }
  };
}

export function computeCheckReport(
  domain: string,
  probe: HttpProbeResult,
  dns: EmailDnsSnapshot
): SecurityScoreSummary {
  const headerChecks = evaluateSecurityHeaders(probe.headers, probe.reachable);
  const { dnssec, email } = evaluateEmailAndDns(domain, dns);

  const transportChecks: CheckItem[] = [];
  const httpsReachable = probe.reachable && probe.httpStatus > 0;
  const finalIsHttps = httpsReachable && probe.finalUrl.startsWith("https://");

  transportChecks.push({
    id: "https-reachable",
    name: "HTTPS Reachability",
    status: httpsReachable ? "pass" : "fail",
    value: httpsReachable ? "HTTP " + String(probe.httpStatus) + " (" + String(probe.latencyMs) + " ms)" : probe.error || "Unreachable",
    detail: httpsReachable
      ? "Target answered over HTTPS from Cloudflare edge."
      : "HTTPS request did not complete successfully.",
    fix: httpsReachable ? "" : "Ensure valid TLS termination on port 443 and public DNS records.",
    points: httpsReachable ? 10 : 0,
    max_points: 10
  });

  transportChecks.push({
    id: "https-final-scheme",
    name: "Final Destination HTTPS",
    status: finalIsHttps ? "pass" : "fail",
    value: probe.finalUrl || "https://" + domain + "/",
    detail: finalIsHttps
      ? "Redirect chain stayed securely on HTTPS (" + String(probe.redirects) + " redirect hop(s))."
      : "Target downgraded or failed to settle on an HTTPS URL.",
    fix: finalIsHttps ? "" : "Configure all redirects to use https:// destinations only.",
    points: finalIsHttps ? 5 : 0,
    max_points: 5
  });

  const headersScore = headerChecks.reduce((sum, item) => sum + item.points, 0);
  const emailScore = email.checks.reduce((sum, item) => sum + item.points, 0);
  const transportScore = transportChecks.reduce((sum, item) => sum + item.points, 0);
  const totalScore = Math.max(0, Math.min(100, headersScore + dnssec.points + emailScore + transportScore));

  return {
    score: totalScore,
    grade: scoreToGrade(totalScore),
    categories: {
      headers: { score: headersScore, max: 45 },
      dnssec: { score: dnssec.points, max: 15 },
      email: { score: emailScore, max: 25 },
      transport: { score: transportScore, max: 15 }
    },
    headers: headerChecks,
    dnssec,
    email,
    transport: {
      https_ok: httpsReachable && finalIsHttps,
      final_url: probe.finalUrl,
      http_status: probe.httpStatus,
      redirects: probe.redirects,
      server: probe.headers["server"] ?? "",
      latency_ms: probe.latencyMs,
      checks: transportChecks
    }
  };
}

export type RedirectValidationResult =
  | { ok: true; url: URL }
  | { ok: false; error: string };

export function validateRedirectTarget(
  location: string,
  currentUrl: string
): RedirectValidationResult {
  let nextUrl: URL;
  try {
    nextUrl = new URL(location, currentUrl);
  } catch {
    return { ok: false, error: "Redirect pointed to a malformed URL." };
  }
  if (nextUrl.protocol !== "https:" && nextUrl.protocol !== "http:") {
    return { ok: false, error: "Redirect pointed to non-HTTP protocol." };
  }
  if (nextUrl.username || nextUrl.password) {
    return { ok: false, error: "Redirect destination with embedded credentials is not permitted." };
  }
  if (nextUrl.port) {
    const allowedPort = nextUrl.protocol === "https:" ? "443" : "80";
    if (nextUrl.port !== allowedPort) {
      return { ok: false, error: "Redirect destination non-standard port is blocked by SSRF protection." };
    }
  }
  if (!isSafeTargetHostname(nextUrl.hostname)) {
    return { ok: false, error: "Redirect destination hostname is blocked by SSRF protection." };
  }
  return { ok: true, url: nextUrl };
}

export function hasBlockedDnsAnswers(
  aRes: DnsJsonResponse | null,
  aaaaRes: DnsJsonResponse | null
): boolean {
  const answers = (aRes?.Answer ?? []).concat(aaaaRes?.Answer ?? []);
  for (const ans of answers) {
    if (typeof ans.data !== "string") continue;
    if (ans.type === 1 || ans.type === 28) {
      if (isBlockedIpAddress(ans.data)) {
        return true;
      }
    } else if (ans.type === 5) {
      if (isBlockedHostname(ans.data)) {
        return true;
      }
    }
  }
  return false;
}

async function resolveAndCheckPublicDns(hostname: string): Promise<boolean> {
  const [aRes, aaaaRes] = await Promise.all([
    queryDoh(hostname, "A", false),
    queryDoh(hostname, "AAAA", false)
  ]);
  return !hasBlockedDnsAnswers(aRes, aaaaRes);
}

async function probeHttpsTarget(
  domain: string,
  selfProbe?: (domain: string) => Promise<HttpProbeResult | null>
): Promise<HttpProbeResult> {
  if (selfProbe) {
    const localRes = await selfProbe(domain);
    if (localRes) {
      return localRes;
    }
  }

  const start = Date.now();
  let currentUrl = "https://" + domain + "/";
  let currentHost = domain.toLowerCase();
  let redirects = 0;
  const reqHeaders = {
    "User-Agent": "fnxlabs-security-check/1.0 (+https://check.fnxlabs.net.ar/)"
  };

  try {
    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop += 1) {
      let status = 0;
      let headerMap: Record<string, string> = {};

      let response = await fetch(currentUrl, {
        method: "HEAD",
        redirect: "manual",
        signal: AbortSignal.timeout(6000),
        headers: reqHeaders
      });

      if (response.status === 405 || response.status === 501) {
        await response.body?.cancel();
        response = await fetch(currentUrl, {
          method: "GET",
          redirect: "manual",
          signal: AbortSignal.timeout(6000),
          headers: reqHeaders
        });
      }

      if (response.status === 525) {
        await response.body?.cancel();
        let sockRes = await socketHttpsRequest("HEAD", currentUrl, reqHeaders, 5500, 16384);
        if (sockRes && (sockRes.status === 405 || sockRes.status === 501)) {
          sockRes = await socketHttpsRequest("GET", currentUrl, reqHeaders, 5500, 32768);
        }
        if (sockRes && sockRes.status > 0) {
          status = sockRes.status;
          headerMap = sockRes.headers;
        } else {
          status = 525;
        }
      } else {
        status = response.status;
        response.headers.forEach((value, key) => {
          headerMap[key.toLowerCase()] = value;
        });
        await response.body?.cancel();
      }

      const location = headerMap["location"] ?? null;
      const isRedirect = status >= 300 && status < 400 && Boolean(location);

      if (isRedirect && location) {
        if (hop >= MAX_REDIRECT_HOPS) {
          break;
        }
        const redirectCheck = validateRedirectTarget(location, currentUrl);
        if (!redirectCheck.ok) {
          return {
            reachable: false,
            finalUrl: currentUrl,
            httpStatus: status,
            redirects,
            latencyMs: Date.now() - start,
            headers: {},
            error: redirectCheck.error
          };
        }
        const nextUrl = redirectCheck.url;
        const nextHost = nextUrl.hostname.toLowerCase();
        if (nextHost !== currentHost) {
          const isPublic = await resolveAndCheckPublicDns(nextHost);
          if (!isPublic) {
            return {
              reachable: false,
              finalUrl: currentUrl,
              httpStatus: status,
              redirects,
              latencyMs: Date.now() - start,
              headers: {},
              error: "Redirect destination resolves to a private or reserved IP address and is blocked by SSRF protection."
            };
          }
          currentHost = nextHost;
        }
        currentUrl = nextUrl.toString();
        redirects += 1;
        continue;
      }

      return {
        reachable: status > 0 && status < 520,
        finalUrl: currentUrl,
        httpStatus: status,
        redirects,
        latencyMs: Date.now() - start,
        headers: headerMap,
        error: status >= 520 ? "Origin TLS or edge error HTTP " + String(status) : ""
      };
    }

    return {
      reachable: false,
      finalUrl: currentUrl,
      httpStatus: 0,
      redirects,
      latencyMs: Date.now() - start,
      headers: {},
      error: "Maximum redirect limit exceeded."
    };
  } catch (err) {
    return {
      reachable: false,
      finalUrl: currentUrl,
      httpStatus: 0,
      redirects,
      latencyMs: Date.now() - start,
      headers: {},
      error: err instanceof Error ? err.message : "HTTPS probe failed."
    };
  }
}

async function queryDoh(name: string, type: string, doFlag: boolean): Promise<DnsJsonResponse | null> {
  const params = new URLSearchParams({ name, type });
  if (doFlag) {
    params.set("do", "1");
  }
  const url = "https://cloudflare-dns.com/dns-query?" + params.toString();
  try {
    const res = await fetch(url, {
      method: "GET",
      signal: AbortSignal.timeout(4500),
      headers: {
        Accept: "application/dns-json"
      }
    });
    if (!res.ok) {
      await res.body?.cancel();
      return null;
    }
    const read = await limitReadText(res, 65536);
    if (!read.text) return null;
    return JSON.parse(read.text) as DnsJsonResponse;
  } catch {
    return null;
  }
}

async function probeEmailAndDns(
  domain: string,
  prefetched?: { aRes: DnsJsonResponse | null; aaaaRes: DnsJsonResponse | null }
): Promise<EmailDnsSnapshot> {
  const baseQueries = [
    prefetched ? Promise.resolve(prefetched.aRes) : queryDoh(domain, "A", true),
    prefetched ? Promise.resolve(prefetched.aaaaRes) : queryDoh(domain, "AAAA", true),
    queryDoh(domain, "TXT", true),
    queryDoh("_dmarc." + domain, "TXT", true),
    queryDoh(domain, "MX", true),
    queryDoh(domain, "CAA", true)
  ];

  const dkimQueries = DKIM_SELECTORS.map((selector) =>
    queryDoh(selector + "._domainkey." + domain, "TXT", false).then((res) => ({
      selector,
      res
    }))
  );

  const [baseSettled, dkimSettled] = await Promise.all([
    Promise.allSettled(baseQueries),
    Promise.allSettled(dkimQueries)
  ]);

  const aRes = baseSettled[0]?.status === "fulfilled" ? baseSettled[0].value : null;
  const aaaaRes = baseSettled[1]?.status === "fulfilled" ? baseSettled[1].value : null;
  const txtRes = baseSettled[2]?.status === "fulfilled" ? baseSettled[2].value : null;
  const dmarcRes = baseSettled[3]?.status === "fulfilled" ? baseSettled[3].value : null;
  const mxRes = baseSettled[4]?.status === "fulfilled" ? baseSettled[4].value : null;
  const caaRes = baseSettled[5]?.status === "fulfilled" ? baseSettled[5].value : null;

  const dnssecValidated = Boolean(aRes?.AD === true || aaaaRes?.AD === true);
  let dnssecStatus: EmailDnsSnapshot["dnssecStatus"] = "unknown";
  if (dnssecValidated) {
    dnssecStatus = "validated";
  } else if (aRes?.Status === 2 && aaaaRes?.Status === 2) {
    dnssecStatus = "invalid";
  } else if (aRes || aaaaRes) {
    dnssecStatus = "unsigned";
  }

  const hasAddress = Boolean(
    (aRes?.Answer && aRes.Answer.length > 0) || (aaaaRes?.Answer && aaaaRes.Answer.length > 0)
  );

  const txtRecords = (txtRes?.Answer ?? [])
    .filter((rec) => rec.type === 16 && typeof rec.data === "string")
    .map((rec) => unquoteTxt(rec.data ?? ""));

  const spf = txtRecords.find((entry) => /^v=spf1\b/i.test(entry)) ?? "";

  const dmarcRecords = (dmarcRes?.Answer ?? [])
    .filter((rec) => rec.type === 16 && typeof rec.data === "string")
    .map((rec) => unquoteTxt(rec.data ?? ""));

  const dmarc = dmarcRecords.find((entry) => /^v=DMARC1\b/i.test(entry)) ?? "";

  const mx = (mxRes?.Answer ?? [])
    .filter((rec) => rec.type === 15 && typeof rec.data === "string")
    .map((rec) => (rec.data ?? "").trim())
    .filter(Boolean);

  const caa = (caaRes?.Answer ?? [])
    .filter((rec) => rec.type === 257 && typeof rec.data === "string")
    .map((rec) => (rec.data ?? "").trim())
    .filter(Boolean);

  const dkimFound: string[] = [];
  for (const item of dkimSettled) {
    if (item.status !== "fulfilled" || !item.value.res?.Answer) {
      continue;
    }
    const foundTxt = item.value.res.Answer.some((ans) => {
      if (ans.type !== 16 || typeof ans.data !== "string") return false;
      const val = unquoteTxt(ans.data);
      return /\bv=DKIM1\b/i.test(val) || /\bp=[A-Za-z0-9+/=]{16,}/.test(val);
    });
    if (foundTxt) {
      dkimFound.push(item.value.selector);
    }
  }

  return {
    dnssecValidated,
    dnssecStatus,
    hasAddress,
    spf,
    dmarc,
    mx,
    caa,
    dkimFound
  };
}

export async function handleCheck(
  request: Request,
  env: Env,
  selfProbe?: (domain: string) => Promise<HttpProbeResult | null>
): Promise<Response> {
  if (request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed." }, { status: 405 });
  }

  const url = new URL(request.url);
  const rawDomain = url.searchParams.get("domain") ?? "";
  const validation = validateDomain(rawDomain);
  if (!validation.ok) {
    return jsonResponse({ error: validation.error }, { status: 400 });
  }

  const ipHash = await hashClientIp(request, getIpSalt(env));
  const limit = await checkRateLimit(env.DB, "check:" + ipHash, 30, 60);
  if (!limit.allowed) {
    return jsonResponse(
      { error: "Rate limit exceeded. Wait a minute before running more checks." },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.max(1, limit.resetAt - Math.floor(Date.now() / 1000)))
        }
      }
    );
  }

  const domain = validation.domain;
  const [aRes, aaaaRes] = await Promise.all([
    queryDoh(domain, "A", true),
    queryDoh(domain, "AAAA", true)
  ]);

  if (hasBlockedDnsAnswers(aRes, aaaaRes)) {
    return jsonResponse(
      { error: "Target domain resolves to a private or reserved IP address and is blocked by SSRF protection." },
      { status: 400 }
    );
  }

  const [probeResult, dnsResult] = await Promise.allSettled([
    probeHttpsTarget(domain, selfProbe),
    probeEmailAndDns(domain, { aRes, aaaaRes })
  ]);

  const probe: HttpProbeResult =
    probeResult.status === "fulfilled"
      ? probeResult.value
      : {
          reachable: false,
          finalUrl: "https://" + domain + "/",
          httpStatus: 0,
          redirects: 0,
          latencyMs: 0,
          headers: {},
          error: "HTTPS probe failed."
        };

  const dns: EmailDnsSnapshot =
    dnsResult.status === "fulfilled"
      ? dnsResult.value
      : {
          dnssecValidated: false,
          dnssecStatus: "unknown",
          hasAddress: false,
          spf: "",
          dmarc: "",
          mx: [],
          caa: [],
          dkimFound: []
        };

  const report = computeCheckReport(domain, probe, dns);
  const allChecks = report.headers.concat(report.email.checks).concat(report.transport.checks);
  const passCount = allChecks.filter((c) => c.status === "pass").length + (report.dnssec.validated ? 1 : 0);
  const warnCount = allChecks.filter((c) => c.status === "warn").length;
  const failCount = allChecks.filter((c) => c.status === "fail").length + (report.dnssec.validated ? 0 : 1);

  return jsonResponse(
    {
      domain,
      checked_at: new Date().toISOString(),
      final_url: report.transport.final_url,
      http_status: report.transport.http_status,
      score: report.score,
      grade: report.grade,
      summary:
        "Scored " +
        String(report.score) +
        "/100 (" +
        report.grade +
        ") across live headers, DNSSEC, email authentication, and transport (" +
        String(passCount) +
        " passing, " +
        String(warnCount) +
        (warnCount === 1 ? " warning, " : " warnings, ") +
        String(failCount) +
        " failing).",
      categories: report.categories,
      headers: report.headers,
      dnssec: report.dnssec,
      email: report.email,
      transport: report.transport
    },
    { cacheControl: "no-store" }
  );
}
