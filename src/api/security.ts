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
  ".invalid"
];

const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const TLD_RE = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/;
const IPV4_OR_NUMERIC_SEGMENT_RE = /^(?:0x[0-9a-f]+|0[0-7]+|\d+)$/i;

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
    "Referrer-Policy": "strict-origin-when-cross-origin"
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
