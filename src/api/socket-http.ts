/* Direct TLS HTTP/1.1 fallback over cloudflare:sockets
 * Used when zone origin_pqe settings trigger HTTP 525 against non-PQC external origins.
 * Attribution: Daniel G. Cosenza from FNX Labs.
 */

import { isSafeTargetHostname } from "./security";

export interface SocketHttpResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

interface CloudflareSocket {
  opened: Promise<unknown>;
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
  close(): Promise<void>;
}

type ConnectFn = (
  address: { hostname: string; port: number },
  options: { secureTransport: "on" | "off" | "starttls"; allowHalfOpen?: boolean }
) => CloudflareSocket;

async function loadConnect(): Promise<ConnectFn | null> {
  try {
    const mod = (await import("cloudflare:sockets")) as { connect?: ConnectFn };
    return typeof mod.connect === "function" ? mod.connect : null;
  } catch {
    return null;
  }
}

function decodeChunkedBody(raw: string): string {
  let out = "";
  let pos = 0;
  const len = raw.length;
  while (pos < len) {
    const lineEnd = raw.indexOf("\r\n", pos);
    if (lineEnd === -1) break;
    const sizeToken = raw.slice(pos, lineEnd).split(";")[0]?.trim() ?? "";
    const chunkSize = Number.parseInt(sizeToken, 16);
    if (!Number.isFinite(chunkSize) || chunkSize <= 0) break;
    const dataStart = lineEnd + 2;
    out += raw.slice(dataStart, dataStart + chunkSize);
    pos = dataStart + chunkSize + 2;
  }
  return out;
}

function parseHttpResponse(raw: string, method: "GET" | "HEAD"): SocketHttpResponse | null {
  const sepIdx = raw.indexOf("\r\n\r\n");
  if (sepIdx === -1) return null;

  const headBlock = raw.slice(0, sepIdx);
  const bodyRaw = method === "HEAD" ? "" : raw.slice(sepIdx + 4);
  const headLines = headBlock.split("\r\n");
  const statusLine = headLines[0] ?? "";
  const statusMatch = /^HTTP\/\d(?:\.\d)?\s+(\d{3})\b/.exec(statusLine);
  if (!statusMatch) return null;

  const status = Number.parseInt(statusMatch[1] ?? "0", 10);
  const headers: Record<string, string> = {};
  for (let i = 1; i < headLines.length; i += 1) {
    const line = headLines[i] ?? "";
    const colon = line.indexOf(":");
    if (colon <= 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const val = line.slice(colon + 1).trim();
    if (!key) continue;
    headers[key] = headers[key] ? headers[key] + ", " + val : val;
  }

  let body = bodyRaw;
  if (method !== "HEAD" && (headers["transfer-encoding"] ?? "").toLowerCase().includes("chunked")) {
    body = decodeChunkedBody(bodyRaw);
  }

  return { status, headers, body };
}

export async function socketHttpsRequest(
  method: "GET" | "HEAD",
  urlString: string,
  extraHeaders: Record<string, string> = {},
  timeoutMs = 5500,
  maxBytes = 131072
): Promise<SocketHttpResponse | null> {
  const connect = await loadConnect();
  if (!connect) return null;

  let parsed: URL;
  try {
    parsed = new URL(urlString);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;

  const hostname = parsed.hostname;
  if (!isSafeTargetHostname(hostname)) return null;
  const port = parsed.port ? Number.parseInt(parsed.port, 10) : 443;
  if (port !== 443) return null;

  const pathWithQuery = (parsed.pathname || "/") + (parsed.search || "");
  if (/[\r\n\s\x00-\x1f\x7f]/.test(pathWithQuery) || /[\r\n\s\x00-\x1f\x7f]/.test(parsed.host)) {
    return null;
  }
  const headerLines = [
    method + " " + pathWithQuery + " HTTP/1.1",
    "Host: " + parsed.host,
    "Accept-Encoding: identity",
    "Connection: close"
  ];
  let hasUa = false;
  for (const [key, val] of Object.entries(extraHeaders)) {
    const cleanKey = key.replace(/[\r\n:]/g, "").trim();
    const cleanVal = val.replace(/[\r\n]/g, "").trim();
    if (!cleanKey) continue;
    if (cleanKey.toLowerCase() === "user-agent") hasUa = true;
    if (
      cleanKey.toLowerCase() === "host" ||
      cleanKey.toLowerCase() === "connection" ||
      cleanKey.toLowerCase() === "accept-encoding"
    ) {
      continue;
    }
    headerLines.push(cleanKey + ": " + cleanVal);
  }
  if (!hasUa) {
    headerLines.push("User-Agent: fnxlabs-apps-worker/1.0 (+https://www.fnxlabs.net.ar/)");
  }
  const reqPayload = headerLines.join("\r\n") + "\r\n\r\n";

  let socket: CloudflareSocket | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  try {
    socket = connect({ hostname, port }, { secureTransport: "on", allowHalfOpen: false });
    const sock = socket;

    const work = (async (): Promise<SocketHttpResponse | null> => {
      await sock.opened;

      const writer = sock.writable.getWriter();
      try {
        await writer.write(new TextEncoder().encode(reqPayload));
      } finally {
        writer.releaseLock();
      }

      const reader = sock.readable.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      const cap = Math.max(8192, maxBytes + 16384);

      try {
        while (total < cap) {
          const step = await reader.read();
          if (step.done) break;
          const chunk = step.value;
          if (!chunk || chunk.byteLength === 0) continue;
          const take = Math.min(chunk.byteLength, cap - total);
          chunks.push(take === chunk.byteLength ? chunk : chunk.subarray(0, take));
          total += take;
          if (method === "HEAD") {
            const probeStr = new TextDecoder("latin1").decode(
              chunks.length === 1 ? chunks[0] : concatBytes(chunks, total)
            );
            if (probeStr.includes("\r\n\r\n")) {
              await reader.cancel().catch(() => {});
              break;
            }
          }
        }
      } finally {
        try {
          reader.releaseLock();
        } catch {
          // Ignore lock release errors
        }
      }

      const rawText = new TextDecoder("utf-8", { fatal: false }).decode(concatBytes(chunks, total));
      return parseHttpResponse(rawText, method);
    })();

    const timeoutPromise = new Promise<null>((resolve) => {
      timer = setTimeout(() => {
        sock.close().catch(() => {});
        resolve(null);
      }, timeoutMs);
    });

    return await Promise.race([work, timeoutPromise]);
  } catch {
    return null;
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
    if (socket) {
      socket.close().catch(() => {});
    }
  }
}

function concatBytes(chunks: Uint8Array[], total: number): Uint8Array {
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const part of chunks) {
    merged.set(part, offset);
    offset += part.byteLength;
  }
  return merged;
}
