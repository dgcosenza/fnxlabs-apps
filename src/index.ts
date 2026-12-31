/* FNX Labs Unified Cloudflare Worker Entrypoint
 * Host-based routing for 10 custom-domain web apps, APIs, D1 persistence, and 15-min Cron monitor.
 * Attribution: Daniel G. Cosenza from FNX Labs.
 */

import { handleAuditPrecheck, handleAuditSubmit } from "./api/audit";
import { handleCatalog, handleReleases } from "./api/catalog";
import { handleCheck, type HttpProbeResult } from "./api/check";
import { handleRoadmapGet, handleRoadmapSuggest, handleRoadmapVote } from "./api/roadmap";
import { jsonResponse } from "./api/security";
import { handleStatus, runStatusSweep } from "./api/status";

export const HOST_TO_APP: Readonly<Record<string, string>> = Object.freeze({
  "check.fnxlabs.net.ar": "check",
  "status.fnxlabs.net.ar": "status",
  "ignis-demo.fnxlabs.net.ar": "ignis",
  "audit.fnxlabs.net.ar": "audit",
  "compose.fnxlabs.net.ar": "compose",
  "korvus.fnxlabs.net.ar": "korvus",
  "cupo.fnxlabs.net.ar": "cupo",
  "roadmap.fnxlabs.net.ar": "roadmap",
  "links.fnxlabs.net.ar": "links",
  "retro.danielcosenza.com": "retro"
});

export const VALID_APP_SLUGS = new Set(Object.values(HOST_TO_APP));

const STRICT_CSP =
  "default-src 'none'; " +
  "script-src 'self'; " +
  "style-src 'self'; " +
  "img-src 'self' data:; " +
  "font-src 'self'; " +
  "connect-src 'self'; " +
  "manifest-src 'self'; " +
  "base-uri 'self'; " +
  "form-action 'self'; " +
  "frame-ancestors 'none'; " +
  "object-src 'none'; " +
  "upgrade-insecure-requests";

const DIRECT_ASSET_EXACT = new Set(["/favicon.svg", "/favicon.ico", "/robots.txt"]);

function isLocalDevHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

export function resolveAppSlug(url: URL, refererHeader?: string | null): string | null {
  const host = url.hostname.toLowerCase();
  const mapped = HOST_TO_APP[host];
  if (mapped) {
    return mapped;
  }

  if (isLocalDevHost(host)) {
    const queryApp = (url.searchParams.get("app") ?? "").trim().toLowerCase();
    if (queryApp && VALID_APP_SLUGS.has(queryApp)) {
      return queryApp;
    }
    if (refererHeader) {
      try {
        const refUrl = new URL(refererHeader);
        const refApp = (refUrl.searchParams.get("app") ?? "").trim().toLowerCase();
        if (refApp && VALID_APP_SLUGS.has(refApp)) {
          return refApp;
        }
      } catch {
        // Ignore invalid referer
      }
    }
  }

  return null;
}

export function buildAssetPath(appSlug: string, pathname: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  if (decoded.includes("..") || decoded.includes("\\") || decoded.includes("\0")) {
    return null;
  }

  const cleanPath = decoded.startsWith("/") ? decoded : "/" + decoded;
  if (cleanPath === "/") {
    return "/apps/" + appSlug + "/index.html";
  }
  if (cleanPath.endsWith("/")) {
    return "/apps/" + appSlug + cleanPath + "index.html";
  }
  return "/apps/" + appSlug + cleanPath;
}

function applySecurityAndCacheHeaders(
  response: Response,
  pathname: string,
  isSharedOrIcon: boolean
): Response {
  const headers = new Headers(response.headers);
  const contentType = (headers.get("content-type") ?? "").toLowerCase();
  const isHtml = contentType.includes("text/html") || pathname.endsWith(".html");

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");

  if (isHtml) {
    headers.set("Content-Security-Policy", STRICT_CSP);
    headers.set("X-Frame-Options", "DENY");
    headers.set("Cross-Origin-Opener-Policy", "same-origin");
    headers.set(
      "Permissions-Policy",
      "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()"
    );
    headers.set("Cache-Control", "no-cache");
  } else if (isSharedOrIcon) {
    headers.set("Cache-Control", "public, max-age=86400");
  } else {
    headers.set("Cache-Control", "public, max-age=3600");
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

async function handleApiRoute(
  request: Request,
  url: URL,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const path = url.pathname;

  if (path === "/api/health") {
    return jsonResponse(
      { ok: true, service: "fnxlabs-apps", time: new Date().toISOString() },
      { cacheControl: "no-store" }
    );
  }
  if (path === "/api/check") {
    const selfProbe = async (domain: string): Promise<HttpProbeResult | null> => {
      const slug = HOST_TO_APP[domain.toLowerCase()];
      if (!slug) return null;
      const started = Date.now();
      const targetPath = "/apps/" + slug + "/index.html";
      const assetRes = await env.ASSETS.fetch(new Request("https://" + domain + targetPath, { method: "HEAD" }));
      const secured = applySecurityAndCacheHeaders(assetRes, targetPath, false);
      const headerMap: Record<string, string> = {};
      secured.headers.forEach((value, key) => {
        headerMap[key.toLowerCase()] = value;
      });
      if (!headerMap["server"]) {
        headerMap["server"] = "cloudflare";
      }
      await secured.body?.cancel();
      return {
        reachable: secured.status >= 200 && secured.status < 400,
        finalUrl: "https://" + domain + "/",
        httpStatus: secured.status,
        redirects: 0,
        latencyMs: Math.max(1, Date.now() - started),
        headers: headerMap,
        error: ""
      };
    };
    return handleCheck(request, env, selfProbe);
  }
  if (path === "/api/status") {
    return handleStatus(request, env);
  }
  if (path === "/api/catalog") {
    return handleCatalog(request, ctx);
  }
  if (path === "/api/releases") {
    return handleReleases(request, ctx);
  }
  if (path === "/api/audit/precheck") {
    return handleAuditPrecheck(request, env);
  }
  if (path === "/api/audit/submit") {
    return handleAuditSubmit(request, env);
  }
  if (path === "/api/roadmap") {
    return handleRoadmapGet(request, env);
  }
  if (path === "/api/roadmap/vote") {
    return handleRoadmapVote(request, env);
  }
  if (path === "/api/roadmap/suggest") {
    return handleRoadmapSuggest(request, env);
  }

  return jsonResponse({ error: "API endpoint not found." }, { status: 404, cacheControl: "no-store" });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    try {
      // 1. API dispatch
      if (pathname.startsWith("/api/")) {
        return await handleApiRoute(request, url, env, ctx);
      }

      // Static routes only accept GET or HEAD
      if (request.method !== "GET" && request.method !== "HEAD") {
        return jsonResponse({ error: "Method not allowed." }, { status: 405 });
      }

      // 2. Shared assets, icons, robots.txt, and direct /apps/* paths
      const isSharedOrIcon =
        pathname.startsWith("/shared/") || DIRECT_ASSET_EXACT.has(pathname);
      if (isSharedOrIcon || pathname.startsWith("/apps/")) {
        let decodedPath: string;
        try {
          decodedPath = decodeURIComponent(pathname);
        } catch {
          return jsonResponse({ error: "Invalid asset path." }, { status: 400, cacheControl: "no-store" });
        }
        if (decodedPath.includes("..") || decodedPath.includes("\\") || decodedPath.includes("\0")) {
          return jsonResponse({ error: "Invalid asset path." }, { status: 400, cacheControl: "no-store" });
        }
        let assetReq = request;
        if (url.search) {
          const cleanUrl = new URL(url.toString());
          cleanUrl.search = "";
          assetReq = new Request(cleanUrl.toString(), {
            method: request.method,
            headers: request.headers
          });
        }
        const assetRes = await env.ASSETS.fetch(assetReq);
        return applySecurityAndCacheHeaders(assetRes, pathname, isSharedOrIcon);
      }

      // 3. Host-based app routing (plus ?app=<slug> on localhost)
      const appSlug = resolveAppSlug(url, request.headers.get("referer"));
      if (!appSlug) {
        return jsonResponse(
          { error: "Unknown FNX Labs application host." },
          { status: 404, cacheControl: "no-store" }
        );
      }

      const targetPath = buildAssetPath(appSlug, pathname);
      if (!targetPath) {
        return jsonResponse(
          { error: "Invalid asset path." },
          { status: 400, cacheControl: "no-store" }
        );
      }

      const rewrittenUrl = new URL(url.toString());
      rewrittenUrl.pathname = targetPath;
      rewrittenUrl.search = "";

      const assetReq = new Request(rewrittenUrl.toString(), {
        method: request.method,
        headers: request.headers
      });
      const assetRes = await env.ASSETS.fetch(assetReq);
      return applySecurityAndCacheHeaders(assetRes, targetPath, false);
    } catch (err) {
      console.error(
        JSON.stringify({
          message: "unhandled worker error",
          method: request.method,
          path: pathname,
          error: err instanceof Error ? err.message : String(err)
        })
      );
      return jsonResponse(
        { error: "Internal server error." },
        { status: 500, cacheControl: "no-store" }
      );
    }
  },

  async scheduled(
    controller: ScheduledController,
    env: Env,
    ctx: ExecutionContext
  ): Promise<void> {
    console.log(
      JSON.stringify({
        message: "cron trigger fired",
        cron: controller.cron,
        scheduled_time: new Date(controller.scheduledTime).toISOString()
      })
    );
    ctx.waitUntil(runStatusSweep(env));
  }
} satisfies ExportedHandler<Env>;
