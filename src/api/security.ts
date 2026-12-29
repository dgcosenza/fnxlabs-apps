/* Security, SSRF validation, IP hashing, bounded stream reading, and D1 rate limiting.
 * Attribution: Daniel G. Cosenza from FNX Labs.
 */

const BLOCKED_EXACT_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "broadcasthost",
  "instance-data",
  "metadata",
  "metadata.google.internal",
  "metadata.goog"
]);

const BLOCKED_SUFFIXES = [
  ".local",
  ".localhost",
  ".internal",
  ".lan",
  ".home",
  ".arpa",
  ".ts.net",
  ".onion",
  ".localdomain",
  ".intranet",
  ".corp",
  ".private",
  ".invalid",
  ".svc"
];

const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const TLD_RE = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/;
const IPV4_OR_NUMERIC_SEGMENT_RE = /^(?:0x[0-9a-f]+|0[0-7]+|\d+)$/i;

export function isBlockedHostname(rawHost: string): boolean {
  const host = rawHost.trim().toLowerCase().replace(/\.$/, "");
  if (!host) return true;
  if (BLOCKED_EXACT_HOSTS.has(host)) return true;
  for (const suffix of BLOCKED_SUFFIXES) {
    if (host.endsWith(suffix)) {
      return true;
    }
  }
  return false;
}

function parseIpv4Octets(ip: string): [number, number, number, number] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith("0")) return null;
    const n = Number.parseInt(part, 10);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    nums.push(n);
  }
  return [nums[0] ?? 0, nums[1] ?? 0, nums[2] ?? 0, nums[3] ?? 0];
}

function isBlockedIpv4Octets(octets: [number, number, number, number]): boolean {
  const [a, b, c] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 RFC 1918
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT & Tailscale
  if (a === 127) return true; // 127.0.0.0/8 Loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 Link-local & Cloud Metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 RFC 1918
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // 192.0.0.0/24 & TEST-NET-1
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 RFC 1918
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 Benchmarking
  if (a === 198 && b === 51 && c === 100) return true; // 198.51.100.0/24 TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // 203.0.113.0/24 TEST-NET-3
  if (a >= 224) return true; // 224.0.0.0/4 Multicast & 240.0.0.0/4 Reserved/Broadcast
  return false;
}

function parseIpv6Groups(raw: string): number[] | null {
  let addr = raw.toLowerCase();
  const zoneIdx = addr.indexOf("%");
  if (zoneIdx !== -1) {
    addr = addr.slice(0, zoneIdx);
  }
  if (!addr.includes(":")) return null;

  // Handle embedded IPv4 suffix (for example ::ffff:127.0.0.1)
  const lastColon = addr.lastIndexOf(":");
  const tail = addr.slice(lastColon + 1);
  if (tail.includes(".")) {
    const octets = parseIpv4Octets(tail);
    if (!octets) return null;
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    addr = addr.slice(0, lastColon + 1) + hi + ":" + lo;
  }

  const halves = addr.split("::");
  if (halves.length > 2) return null;

  const parseHalf = (segment: string): number[] | null => {
    if (!segment) return [];
    const tokens = segment.split(":");
    const out: number[] = [];
    for (const tok of tokens) {
      if (!/^[0-9a-f]{1,4}$/.test(tok)) return null;
      out.push(Number.parseInt(tok, 16));
    }
    return out;
  };

  if (halves.length === 1) {
    const groups = parseHalf(halves[0] ?? "");
    return groups && groups.length === 8 ? groups : null;
  }

  const left = parseHalf(halves[0] ?? "");
  const right = parseHalf(halves[1] ?? "");
  if (!left || !right) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;
  return left.concat(new Array<number>(missing).fill(0), right);
}

export function isBlockedIpAddress(rawIp: string): boolean {
  if (typeof rawIp !== "string") return true;
  let trimmed = rawIp.trim().toLowerCase();
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    trimmed = trimmed.slice(1, -1);
  }
  if (!trimmed) return true;

  const ipv4 = parseIpv4Octets(trimmed);
  if (ipv4) {
    return isBlockedIpv4Octets(ipv4);
  }

  const g = parseIpv6Groups(trimmed);
  if (!g) {
    // Fail closed on malformed IP values
    return true;
  }

  const g0 = g[0] ?? 0;
  const g1 = g[1] ?? 0;
  const g2 = g[2] ?? 0;
  const g3 = g[3] ?? 0;
  const g4 = g[4] ?? 0;
  const g5 = g[5] ?? 0;
  const g6 = g[6] ?? 0;
  const g7 = g[7] ?? 0;

  // ::/96 (includes :: unspecified, ::1 loopback, and deprecated IPv4-compatible)
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
    return true;
  }
  // ::ffff:0:0/96 IPv4-mapped IPv6
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) {
    return true;
  }
  // 64:ff9b::/96 NAT64 well-known prefix (check embedded IPv4)
  if (g0 === 0x0064 && g1 === 0xff9b && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
    return isBlockedIpv4Octets([(g6 >> 8) & 0xff, g6 & 0xff, (g7 >> 8) & 0xff, g7 & 0xff]);
  }
  // 64:ff9b:1::/48 NAT64 local-use
  if (g0 === 0x0064 && g1 === 0xff9b && g2 === 0x0001) {
    return true;
  }
  // 100::/64 Discard-Only
  if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) {
    return true;
  }
  // 2001:db8::/32 Documentation & 2001:2::/48 Benchmarking
  if (g0 === 0x2001 && (g1 === 0x0db8 || (g1 === 0x0002 && g2 === 0))) {
    return true;
  }
  // 2002::/16 6to4 (check embedded IPv4)
  if (g0 === 0x2002) {
    return isBlockedIpv4Octets([(g1 >> 8) & 0xff, g1 & 0xff, (g2 >> 8) & 0xff, g2 & 0xff]);
  }
  // fc00::/7 Unique Local Address (includes Tailscale IPv6)
  if ((g0 & 0xfe00) === 0xfc00) {
    return true;
  }
  // fe80::/10 Link-Local & fec0::/10 Deprecated Site-Local
  if ((g0 & 0xffc0) === 0xfe80 || (g0 & 0xffc0) === 0xfec0) {
    return true;
  }
  // ff00::/8 Multicast
  if ((g0 & 0xff00) === 0xff00) {
    return true;
  }

  return false;
}

export type DomainValidationResult =
  | { ok: true; domain: string }
  | { ok: false; error: string };

export function validateDomain(rawInput: string): DomainValidationResult {
  if (typeof rawInput !== "string") {
    return { ok: false, error: "Domain must be a string." };
  }

  const trimmed = rawInput.trim().toLowerCase().replace(/\.$/, "");
  if (!trimmed) {
    return { ok: false, error: "Domain is required." };
  }

  if (trimmed.length > 253) {
    return { ok: false, error: "Domain exceeds maximum RFC 1123 length of 253 characters." };
  }

  if (/[\s/:?#@[\]\\]/.test(trimmed)) {
    return { ok: false, error: "Provide a bare hostname without protocol, port, or path." };
  }

  if (trimmed.includes("..")) {
    return { ok: false, error: "Domain contains an empty label." };
  }

  if (BLOCKED_EXACT_HOSTS.has(trimmed)) {
    return { ok: false, error: "Local and metadata hostnames are not permitted." };
  }

  for (const suffix of BLOCKED_SUFFIXES) {
    if (trimmed.endsWith(suffix)) {
      return { ok: false, error: "Private or reserved domain suffix is not permitted." };
    }
  }

  const labels = trimmed.split(".");
  if (labels.length < 2) {
    return { ok: false, error: "Domain must include a public top-level domain." };
  }

  // Reject dotted IPv4, octal IPv4, hex IPv4, or numeric-only labels
  if (labels.every((part) => IPV4_OR_NUMERIC_SEGMENT_RE.test(part))) {
    return { ok: false, error: "IP address literals are not permitted." };
  }

  for (const label of labels) {
    if (!LABEL_RE.test(label)) {
      return { ok: false, error: "Domain contains an invalid RFC 1123 label." };
    }
  }

  const tld = labels[labels.length - 1] ?? "";
  if (!TLD_RE.test(tld)) {
    return { ok: false, error: "Domain top-level label must be alphabetic or valid punycode." };
  }

  return { ok: true, domain: trimmed };
}

export function isSafeTargetHostname(hostname: string): boolean {
  return validateDomain(hostname).ok;
}

export function extractClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp && cfIp.trim()) {
    return cfIp.trim();
  }
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0];
    if (first && first.trim()) {
      return first.trim();
    }
  }
  return "unknown";
}

export async function hashClientIp(request: Request, salt: string): Promise<string> {
  const ip = extractClientIp(request);
  const input = new TextEncoder().encode(salt + ":" + ip);
  const digest = await crypto.subtle.digest("SHA-256", input);
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < bytes.length; i += 1) {
    hex += (bytes[i] ?? 0).toString(16).padStart(2, "0");
  }
  return hex;
}

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  remaining: number;
  resetAt: number;
}

export async function checkRateLimit(
  db: D1Database,
  bucket: string,
  maxCount: number,
  windowSec: number
): Promise<RateLimitResult> {
  const nowSec = Math.floor(Date.now() / 1000);
  const nextReset = nowSec + windowSec;

  const row = await db
    .prepare(
      "INSERT INTO rate_limits (bucket, count, reset_at) VALUES (?1, 1, ?2) " +
        "ON CONFLICT(bucket) DO UPDATE SET " +
        "count = CASE WHEN rate_limits.reset_at <= ?3 THEN 1 ELSE rate_limits.count + 1 END, " +
        "reset_at = CASE WHEN rate_limits.reset_at <= ?3 THEN ?2 ELSE rate_limits.reset_at END " +
        "RETURNING count, reset_at"
    )
    .bind(bucket, nextReset, nowSec)
    .first<{ count: number; reset_at: number }>();

  const count = row ? Number(row.count) : 1;
  const resetAt = row ? Number(row.reset_at) : nextReset;
  const allowed = count <= maxCount;
  const remaining = allowed ? Math.max(0, maxCount - count) : 0;

  return { allowed, count, remaining, resetAt };
}

export interface BoundedReadResult {
  text: string;
  truncated: boolean;
  bytes: number;
}

export async function limitReadText(
  source: Response | Request,
  maxBytes: number
): Promise<BoundedReadResult> {
  if (!source.body) {
    return { text: "", truncated: false, bytes: 0 };
  }

  const reader = source.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;

  try {
    while (true) {
      const step = await reader.read();
      if (step.done) {
        break;
      }
      const chunk = step.value;
      if (!chunk || chunk.byteLength === 0) {
        continue;
      }
      if (total + chunk.byteLength > maxBytes) {
        const remaining = Math.max(0, maxBytes - total);
        if (remaining > 0) {
          chunks.push(chunk.subarray(0, remaining));
          total += remaining;
        }
        truncated = true;
        await reader.cancel();
        break;
      }
      chunks.push(chunk);
      total += chunk.byteLength;
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Lock already released
    }
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const part of chunks) {
    merged.set(part, offset);
    offset += part.byteLength;
  }

  const text = new TextDecoder("utf-8", { fatal: false }).decode(merged);
  return { text, truncated, bytes: total };
}

export type JsonBodyResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string };

export async function readJsonBody<T = Record<string, unknown>>(
  request: Request,
  maxBytes: number
): Promise<JsonBodyResult<T>> {
  const lenHeader = request.headers.get("content-length");
  if (lenHeader) {
    const parsedLen = Number.parseInt(lenHeader, 10);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return { ok: false, status: 413, error: "Request body exceeds maximum allowed size." };
    }
  }

  const read = await limitReadText(request, maxBytes);
  if (read.truncated) {
    return { ok: false, status: 413, error: "Request body exceeds maximum allowed size." };
  }

  if (!read.text.trim()) {
    return { ok: false, status: 400, error: "Request body must be valid JSON." };
  }

  try {
    const parsed: unknown = JSON.parse(read.text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: "JSON payload must be an object." };
    }
    return { ok: true, data: parsed as T };
  } catch {
    return { ok: false, status: 400, error: "Malformed JSON request body." };
  }
}

export function jsonResponse(
  payload: unknown,
  options?: {
    status?: number;
    cacheControl?: string;
    headers?: Record<string, string>;
  }
): Response {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": options?.cacheControl ?? "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    "Cross-Origin-Resource-Policy": "same-origin"
  });

  if (options?.headers) {
    for (const [key, value] of Object.entries(options.headers)) {
      headers.set(key, value);
    }
  }

  return new Response(JSON.stringify(payload), {
    status: options?.status ?? 200,
    headers
  });
}

export function getIpSalt(env: Env): string {
  const maybe = env as Env & { IP_HASH_SALT?: string };
  if (typeof maybe.IP_HASH_SALT === "string" && maybe.IP_HASH_SALT.length > 0) {
    return maybe.IP_HASH_SALT;
  }
  return "fnxlabs-apps-2026-v1";
}
