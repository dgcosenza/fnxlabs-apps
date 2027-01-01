/* Proxied Catalog (/api/catalog) and GitHub Releases (/api/releases) endpoints
 * Attribution: Daniel G. Cosenza from FNX Labs.
 */

import { jsonResponse, limitReadText } from "./security";
import { socketHttpsRequest } from "./socket-http";

const CATALOG_UPSTREAM_URL = "https://catalog.fnxlabs.net.ar/catalog.json";
const CATALOG_CACHE_KEY = "https://cache.fnxlabs.internal/api/catalog-v2";
const RELEASES_CACHE_KEY = "https://cache.fnxlabs.internal/api/releases-v4";

interface ProjectReleaseInfo {
  repo: string;
  version: string;
  tag: string;
  name: string;
  description: string;
  published_at: string;
  stars: number;
  forks: number;
  license: string;
  url: string;
  release_url: string;
}

export const FALLBACK_PROJECTS: Record<"cupo" | "ignis" | "korvus", ProjectReleaseInfo> = {
  cupo: {
    repo: "dgcosenza/cupo",
    version: "v1.0.0",
    tag: "v1.0.0",
    name: "Cupo",
    description: "Zero-telemetry cross-platform AI quota monitor across 46+ providers on macOS, Windows, Linux, and FreeBSD.",
    published_at: "2026-12-26T00:00:00Z",
    stars: 0,
    forks: 0,
    license: "MIT",
    url: "https://github.com/dgcosenza/cupo",
    release_url: "https://github.com/dgcosenza/cupo/releases"
  },
  ignis: {
    repo: "dgcosenza/ignis",
    version: "v1.4.1",
    tag: "v1.4.1",
    name: "Ignis v1.4.1",
    description: "Hardened zero-CVE homelab startpage with native OpenSSL Argon2id + SQLite login, optional Passkeys and 2FA TOTP, configurable login branding, SSRF guard, live ping, and 10 Midnight themes.",
    published_at: "2026-12-31T22:33:44Z",
    stars: 0,
    forks: 0,
    license: "MIT",
    url: "https://github.com/dgcosenza/ignis",
    release_url: "https://github.com/dgcosenza/ignis/releases/tag/v1.4.1"
  },
  korvus: {
    repo: "dgcosenza/korvus",
    version: "v1.0.0",
    tag: "v1.0.0",
    name: "Korvus v1.0.0",
    description: "Read-only Kubernetes orphaned resource detector and Prometheus exporter.",
    published_at: "2026-12-27T00:14:16Z",
    stars: 0,
    forks: 0,
    license: "MIT",
    url: "https://github.com/dgcosenza/korvus",
    release_url: "https://github.com/dgcosenza/korvus/releases/tag/v1.0.0"
  }
};

function getDefaultCache(): Cache | null {
  try {
    if (typeof caches !== "undefined" && "default" in caches) {
      return caches.default;
    }
  } catch {
    // Cache API unavailable in unit test environment
  }
  return null;
}

export async function handleCatalog(
  request: Request,
  ctx: ExecutionContext
): Promise<Response> {
  if (request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed." }, { status: 405 });
  }

  const cache = getDefaultCache();
  const cacheReq = new Request(CATALOG_CACHE_KEY, { method: "GET" });

  if (cache) {
    const hit = await cache.match(cacheReq);
    if (hit) {
      const cloned = new Response(hit.body, hit);
      cloned.headers.set("Cache-Control", "public, max-age=300");
      cloned.headers.set("X-Content-Type-Options", "nosniff");
      cloned.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
      cloned.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
      cloned.headers.set("Cross-Origin-Resource-Policy", "same-origin");
      cloned.headers.set("X-FNX-Cache", "HIT");
      return cloned;
    }
  }

  try {
    const upstream = await fetch(CATALOG_UPSTREAM_URL, {
      method: "GET",
      signal: AbortSignal.timeout(5000),
      headers: {
        Accept: "application/json",
        "User-Agent": "fnxlabs-apps-worker/1.0 (+https://compose.fnxlabs.net.ar/)"
      }
    });

    if (!upstream.ok) {
      await upstream.body?.cancel();
      return jsonResponse(
        { error: "Upstream catalog returned HTTP " + String(upstream.status) + "." },
        { status: 502, cacheControl: "no-store" }
      );
    }

    const read = await limitReadText(upstream, 512 * 1024);
    if (read.truncated) {
      return jsonResponse(
        { error: "Upstream catalog payload exceeded 512 KB limit." },
        { status: 502, cacheControl: "no-store" }
      );
    }

    const parsed: unknown = JSON.parse(read.text);
    const bodyText = JSON.stringify(parsed);

    if (cache) {
      const toCache = new Response(bodyText, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=900"
        }
      });
      ctx.waitUntil(cache.put(cacheReq, toCache));
    }

    return new Response(bodyText, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
        "Cross-Origin-Resource-Policy": "same-origin",
        "X-FNX-Cache": "MISS"
      }
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        message: "catalog fetch failed",
        error: err instanceof Error ? err.message : String(err)
      })
    );
    return jsonResponse(
      { error: "Unable to reach upstream FNX Labs container catalog." },
      { status: 502, cacheControl: "no-store" }
    );
  }
}

interface GitHubRepoApi {
  stargazers_count?: number;
  forks_count?: number;
  description?: string;
  html_url?: string;
  license?: { spdx_id?: string } | null;
}

interface GitHubReleaseApi {
  tag_name?: string;
  name?: string;
  html_url?: string;
  published_at?: string;
}

async function fetchWithSocketFallback(
  url: string,
  headers: Record<string, string>,
  maxBytes = 65536
): Promise<{ status: number; text: string } | null> {
  try {
    const res = await fetch(url, {
      method: "GET",
      signal: AbortSignal.timeout(4500),
      headers
    });
    if (res.status === 525) {
      await res.body?.cancel();
      const sock = await socketHttpsRequest("GET", url, headers, 4500, maxBytes);
      if (!sock) return null;
      return { status: sock.status, text: sock.body };
    }
    if (!res.ok) {
      await res.body?.cancel();
      return { status: res.status, text: "" };
    }
    const read = await limitReadText(res, maxBytes);
    if (!read.text || read.truncated) {
      return { status: res.status, text: "" };
    }
    return { status: res.status, text: read.text };
  } catch {
    return null;
  }
}

async function fetchGitHubJson<T>(url: string): Promise<T | null> {
  const res = await fetchWithSocketFallback(
    url,
    {
      Accept: "application/vnd.github+json",
      "User-Agent": "fnxlabs-apps-worker/1.0 (+https://www.fnxlabs.net.ar/)"
    },
    65536
  );
  if (!res || res.status < 200 || res.status >= 300 || !res.text) {
    return null;
  }
  try {
    return JSON.parse(res.text) as T;
  } catch {
    return null;
  }
}

async function fetchGitHubAtomRelease(repoPath: string): Promise<GitHubReleaseApi | null> {
  const res = await fetchWithSocketFallback(
    "https://github.com/" + repoPath + "/releases.atom",
    {
      Accept: "application/atom+xml, application/xml, text/xml",
      "User-Agent": "fnxlabs-apps-worker/1.0 (+https://www.fnxlabs.net.ar/)"
    },
    65536
  );
  if (!res || res.status < 200 || res.status >= 300 || !res.text) {
    return null;
  }
  const entryMatch = /<entry>([\s\S]*?)<\/entry>/i.exec(res.text);
  if (!entryMatch) return null;
  const entry = entryMatch[1] ?? "";
  const linkMatch = /<link[^>]+href="([^"]+\/releases\/tag\/([^"]+))"/i.exec(entry);
  const titleMatch = /<title>([^<]+)<\/title>/i.exec(entry);
  const updatedMatch = /<updated>([^<]+)<\/updated>/i.exec(entry);
  const tag = linkMatch?.[2]?.trim() || "";
  if (!tag) return null;
  return {
    tag_name: tag,
    name: titleMatch?.[1]?.trim() || tag,
    html_url: linkMatch?.[1]?.trim() || "https://github.com/" + repoPath + "/releases/tag/" + tag,
    published_at: updatedMatch?.[1]?.trim() || ""
  };
}

async function fetchRawCupoVersion(): Promise<string | null> {
  try {
    const res = await fetch("https://raw.githubusercontent.com/dgcosenza/cupo/main/desktop/Cargo.toml", {
      method: "GET",
      signal: AbortSignal.timeout(4000),
      headers: {
        "User-Agent": "fnxlabs-apps-worker/1.0 (+https://cupo.fnxlabs.net.ar/)"
      }
    });
    if (!res.ok) {
      await res.body?.cancel();
      return null;
    }
    const read = await limitReadText(res, 16384);
    const match = /^\s*version\s*=\s*"([^"]+)"/m.exec(read.text);
    if (!match?.[1]) return null;
    const raw = match[1].trim();
    return raw.startsWith("v") ? raw : "v" + raw;
  } catch {
    return null;
  }
}

async function fetchProjectMeta(
  key: "cupo" | "ignis" | "korvus"
): Promise<{ info: ProjectReleaseInfo; live: boolean }> {
  const fallback = FALLBACK_PROJECTS[key];
  const repoPath = fallback.repo;

  const [repoResult, releaseResult] = await Promise.allSettled([
    fetchGitHubJson<GitHubRepoApi>("https://api.github.com/repos/" + repoPath),
    fetchGitHubJson<GitHubReleaseApi>("https://api.github.com/repos/" + repoPath + "/releases/latest")
  ]);

  const repoData = repoResult.status === "fulfilled" ? repoResult.value : null;
  let relData = releaseResult.status === "fulfilled" ? releaseResult.value : null;

  // Fallback to rate-limit-free GitHub Atom release feed when REST API is rate-limited or 404
  if (!relData && key !== "cupo") {
    relData = await fetchGitHubAtomRelease(repoPath);
  }

  let rawCupoTag: string | null = null;
  if (!repoData && !relData && key === "cupo") {
    rawCupoTag = await fetchRawCupoVersion();
  }

  if (!repoData && !relData && !rawCupoTag) {
    return { info: Object.assign({}, fallback), live: false };
  }

  const tag = relData?.tag_name || rawCupoTag || fallback.tag;
  const info: ProjectReleaseInfo = {
    repo: repoPath,
    version: tag,
    tag,
    name: relData?.name || fallback.name,
    description: repoData?.description || fallback.description,
    published_at: relData?.published_at || fallback.published_at,
    stars: typeof repoData?.stargazers_count === "number" ? repoData.stargazers_count : fallback.stars,
    forks: typeof repoData?.forks_count === "number" ? repoData.forks_count : fallback.forks,
    license: repoData?.license?.spdx_id || fallback.license,
    url: repoData?.html_url || fallback.url,
    release_url: relData?.html_url || fallback.release_url
  };

  return { info, live: true };
}

export async function handleReleases(
  request: Request,
  ctx: ExecutionContext
): Promise<Response> {
  if (request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed." }, { status: 405 });
  }

  const cache = getDefaultCache();
  const cacheReq = new Request(RELEASES_CACHE_KEY, { method: "GET" });

  if (cache) {
    const hit = await cache.match(cacheReq);
    if (hit) {
      const cloned = new Response(hit.body, hit);
      cloned.headers.set("Cache-Control", "public, max-age=300");
      cloned.headers.set("X-Content-Type-Options", "nosniff");
      cloned.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
      cloned.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
      cloned.headers.set("Cross-Origin-Resource-Policy", "same-origin");
      cloned.headers.set("X-FNX-Cache", "HIT");
      return cloned;
    }
  }

  const [cupoRes, ignisRes, korvusRes] = await Promise.all([
    fetchProjectMeta("cupo"),
    fetchProjectMeta("ignis"),
    fetchProjectMeta("korvus")
  ]);

  const anyLive = cupoRes.live || ignisRes.live || korvusRes.live;
  const payload = {
    fetched_at: new Date().toISOString(),
    source: anyLive ? "github" : "fallback",
    projects: {
      cupo: cupoRes.info,
      ignis: ignisRes.info,
      korvus: korvusRes.info
    }
  };

  const bodyText = JSON.stringify(payload);
  if (cache) {
    const ttl = anyLive ? 1800 : 300;
    const toCache = new Response(bodyText, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=" + String(ttl)
      }
    });
    ctx.waitUntil(cache.put(cacheReq, toCache));
  }

  return new Response(bodyText, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-FNX-Cache": "MISS"
    }
  });
}
