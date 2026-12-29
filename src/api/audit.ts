/* Hardening Pre-Check & Async Written Audit Intake (/api/audit/precheck, /api/audit/submit)
 * Attribution: Daniel G. Cosenza from FNX Labs.
 */

import { scoreToGrade } from "./check";
import {
  checkRateLimit,
  getIpSalt,
  hashClientIp,
  jsonResponse,
  readJsonBody,
  validateDomain
} from "./security";

export type AuditSeverity = "critical" | "high" | "medium" | "low";

export interface AuditFinding {
  id: string;
  severity: AuditSeverity;
  title: string;
  detail: string;
  fix: string;
  line?: number;
}

export interface PrecheckResult {
  score: number;
  grade: "A+" | "A" | "B" | "C" | "D" | "F";
  kind: "dockerfile" | "compose" | "unknown";
  summary: string;
  findings: AuditFinding[];
}

const SEVERITY_PENALTY: Record<AuditSeverity, number> = {
  critical: 25,
  high: 15,
  medium: 8,
  low: 4
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function detectKind(content: string, kindHint?: string): "dockerfile" | "compose" | "unknown" {
  const hint = (kindHint ?? "").trim().toLowerCase();
  if (hint === "dockerfile" || hint === "docker") return "dockerfile";
  if (hint === "compose" || hint === "docker-compose" || hint === "yaml") return "compose";

  const hasFrom = /^\s*FROM\s+\S+/im.test(content);
  const hasDockerCmds = /^\s*(?:RUN|COPY|ADD|WORKDIR|ENTRYPOINT|CMD|USER|HEALTHCHECK)\s+/im.test(
    content
  );
  const hasServices = /^\s*services\s*:/im.test(content);
  const hasComposeKeys = /^\s*(?:image|ports|volumes|cap_drop|security_opt|privileged|read_only)\s*:/im.test(
    content
  );

  if (hasServices || (hasComposeKeys && !hasFrom)) return "compose";
  if (hasFrom || hasDockerCmds) return "dockerfile";
  return "unknown";
}

function findFirstMatchingLine(lines: string[], pattern: RegExp): number | undefined {
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    if (/^\s*#/.test(line)) continue;
    if (pattern.test(line)) {
      return i + 1;
    }
  }
  return undefined;
}

export function analyzeManifest(content: string, kindHint?: string): PrecheckResult {
  const normalized = content.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const kind = detectKind(normalized, kindHint);
  const findings: AuditFinding[] = [];

  const nonCommentLines = lines.map((line) => (/^\s*#/.test(line) ? "" : line));
  const activeText = nonCommentLines.join("\n");

  // 1. Floating latest / unpinned tags
  if (kind === "dockerfile" || kind === "unknown") {
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i] ?? "";
      const match = /^\s*FROM\s+(?:--platform=\S+\s+)?(\S+)/i.exec(line);
      if (!match) continue;
      const imageRef = (match[1] ?? "").trim();
      if (!imageRef || imageRef.toLowerCase() === "scratch") continue;
      if (/:latest$/i.test(imageRef) || (!imageRef.includes(":") && !imageRef.includes("@sha256:"))) {
        findings.push({
          id: "floating-latest-tag",
          severity: "high",
          title: "Floating or unversioned base image tag",
          detail: "FROM " + imageRef + " can pull unexpected base image updates across rebuilds.",
          fix: "Pin an explicit release tag and immutable SHA-256 digest (for example debian:13-slim@sha256:<digest>).",
          line: i + 1
        });
        break;
      }
      if (!imageRef.includes("@sha256:")) {
        findings.push({
          id: "unpinned-digest",
          severity: "low",
          title: "Base image is not pinned to a SHA-256 digest",
          detail: "Mutable tag " + imageRef + " can change upstream without changing the Dockerfile.",
          fix: "Append @sha256:<digest> to guarantee reproducible builds.",
          line: i + 1
        });
        break;
      }
    }
  }

  if (kind === "compose") {
    let flaggedFloating = false;
    let flaggedDigest = false;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i] ?? "";
      if (/^\s*#/.test(line)) continue;
      const match = /^\s*image\s*:\s*['"]?([^\s'"#]+)['"]?/i.exec(line);
      if (!match) continue;
      const ref = (match[1] ?? "").trim();
      if (!ref || ref.includes("${")) continue;
      if (!flaggedFloating && (/:latest$/i.test(ref) || (!ref.includes(":") && !ref.includes("@sha256:")))) {
        flaggedFloating = true;
        findings.push({
          id: "floating-latest-tag",
          severity: "high",
          title: "Service uses floating :latest or untagged image",
          detail: "Image reference " + ref + " is mutable and breaks repeatable deployments.",
          fix: "Pin an explicit version tag plus @sha256:<digest> from a signed registry.",
          line: i + 1
        });
      } else if (!flaggedDigest && !ref.includes("@sha256:")) {
        flaggedDigest = true;
        findings.push({
          id: "unpinned-digest",
          severity: "low",
          title: "Compose image is not digest-pinned",
          detail: "Image " + ref + " relies on a mutable tag instead of an immutable SHA-256 digest.",
          fix: "Use image@sha256:<digest> and verify provenance with Cosign OIDC.",
          line: i + 1
        });
      }
    }
  }

  // 2. Root user checks
  if (kind === "dockerfile") {
    let lastUser = "";
    let lastUserLine: number | undefined;
    for (let i = 0; i < lines.length; i += 1) {
      const match = /^\s*USER\s+(\S+)/i.exec(lines[i] ?? "");
      if (match) {
        lastUser = (match[1] ?? "").trim().toLowerCase();
        lastUserLine = i + 1;
      }
    }
    if (!lastUser) {
      findings.push({
        id: "missing-nonroot-user",
        severity: "high",
        title: "Missing non-root USER instruction",
        detail: "Container defaults to UID 0 (root), increasing container breakout blast radius.",
        fix: "Create a dedicated unprivileged user and end the Dockerfile with USER 10001:10001."
      });
    } else if (lastUser === "root" || lastUser === "0" || lastUser.startsWith("0:") || lastUser.startsWith("root:")) {
      findings.push({
        id: "running-as-root",
        severity: "high",
        title: "Final runtime USER is root",
        detail: "The final USER instruction runs the workload as UID 0.",
        fix: "Switch to an unprivileged numeric UID/GID (for example USER 10001:10001).",
        line: lastUserLine
      });
    }
  }

  if (kind === "compose") {
    const rootUserLine = findFirstMatchingLine(
      lines,
      /^\s*user\s*:\s*['"]?(?:root|0(?::0)?)['"]?\s*$/i
    );
    if (rootUserLine !== undefined) {
      findings.push({
        id: "running-as-root",
        severity: "high",
        title: "Compose service explicitly runs as root",
        detail: "Running containers as UID 0 grants root inside the container namespace.",
        fix: 'Set user: "10001:10001" or use a rootless FNX Labs container image.',
        line: rootUserLine
      });
    }

    // 3. Privileged mode
    const privLine = findFirstMatchingLine(lines, /^\s*privileged\s*:\s*true\b/i);
    if (privLine !== undefined) {
      findings.push({
        id: "privileged-mode",
        severity: "critical",
        title: "Privileged container mode enabled",
        detail: "privileged: true grants near-total host kernel and device access.",
        fix: "Remove privileged: true, drop all capabilities, and grant only minimal required capabilities or device paths.",
        line: privLine
      });
    }

    // 4. Docker socket mount
    const sockLine = findFirstMatchingLine(lines, /\/var\/run\/docker\.sock/i);
    if (sockLine !== undefined) {
      findings.push({
        id: "docker-socket-mount",
        severity: "critical",
        title: "Host Docker socket mounted into container",
        detail: "Mounting /var/run/docker.sock gives root-equivalent control over the Docker host.",
        fix: "Remove the docker.sock mount or isolate read-only API access behind a restricted socket proxy.",
        line: sockLine
      });
    }

    // 5. Missing cap_drop: ALL
    const hasCapDropAll =
      /^[ \t]*cap_drop[ \t]*:[ \t]*\[[^\]]*\bALL\b[^\]]*\]/im.test(activeText) ||
      /^[ \t]*cap_drop[ \t]*:[ \t]*\n(?:[ \t]*-[ \t]*[^\s\n]+[ \t]*\n)*[ \t]*-[ \t]*['"]?ALL['"]?[ \t]*$/im.test(activeText);
    if (!hasCapDropAll) {
      findings.push({
        id: "missing-cap-drop",
        severity: "high",
        title: "Linux capabilities are not dropped (cap_drop: [ALL])",
        detail: "Default Docker capabilities include unnecessary privileges such as NET_RAW and CHOWN.",
        fix: "Add cap_drop: [ALL] and only add back strictly necessary capabilities with cap_add."
      });
    }

    // 6. Missing no-new-privileges
    if (!/no-new-privileges\s*:\s*true/i.test(activeText)) {
      findings.push({
        id: "missing-no-new-privileges",
        severity: "medium",
        title: "Missing security_opt: no-new-privileges:true",
        detail: "Processes inside the container could gain extra privileges via setuid or setgid binaries.",
        fix: "Add security_opt: [no-new-privileges:true] to every service."
      });
    }

    // 7. Missing read_only rootfs
    if (!/^\s*read_only\s*:\s*true\b/im.test(activeText)) {
      findings.push({
        id: "missing-read-only",
        severity: "medium",
        title: "Writable container root filesystem",
        detail: "A writable root filesystem allows attackers to drop binaries or modify runtime files.",
        fix: "Set read_only: true and pair with bounded tmpfs mounts (for example /tmp:rw,noexec,nosuid,size=64m)."
      });
    }

    // 8. Host 0.0.0.0 port binding
    const wildcardPortLine = findFirstMatchingLine(
      lines,
      /^\s*-\s*['"]?0\.0\.0\.0:\d+:\d+/
    );
    if (wildcardPortLine !== undefined) {
      findings.push({
        id: "wildcard-host-bind",
        severity: "medium",
        title: "Port published on 0.0.0.0 (all host interfaces)",
        detail: "Binding 0.0.0.0 exposes the service directly outside localhost and can bypass host firewall rules.",
        fix: 'Bind to loopback ("127.0.0.1:8080:8080") and terminate TLS via a reverse proxy or Cloudflare Tunnel.',
        line: wildcardPortLine
      });
    }

    // 9. Missing healthcheck in compose
    if (!/^\s*healthcheck\s*:/im.test(activeText)) {
      findings.push({
        id: "missing-healthcheck",
        severity: "low",
        title: "No explicit healthcheck block in Compose manifest",
        detail: "Without a healthcheck, orchestrators cannot distinguish hung processes from healthy services.",
        fix: "Define a lightweight healthcheck or use hardened images with a CI-verified built-in HEALTHCHECK."
      });
    }
  }

  // 10. Dockerfile-specific checks
  if (kind === "dockerfile") {
    if (!/^\s*HEALTHCHECK\s+/im.test(activeText)) {
      findings.push({
        id: "missing-healthcheck",
        severity: "medium",
        title: "Missing HEALTHCHECK instruction",
        detail: "Docker cannot automatically monitor application liveness without a HEALTHCHECK.",
        fix: "Add HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD curl -fsS http://127.0.0.1:8080/health || exit 1."
      });
    }

    const aptLine = findFirstMatchingLine(lines, /\bapt-get\s+install\b/i);
    if (aptLine !== undefined) {
      const hasCleanup = /rm\s+-rf\s+\/var\/lib\/apt\/lists\/\*/i.test(activeText);
      const hasNoRecommends = /--no-install-recommends/i.test(activeText);
      if (!hasCleanup || !hasNoRecommends) {
        findings.push({
          id: "apt-no-cleanup",
          severity: "medium",
          title: "apt-get install without cleanup or --no-install-recommends",
          detail: "Leaving APT package lists or installing recommended packages bloats image layers and CVE surface.",
          fix: "Combine apt-get update && apt-get install -y --no-install-recommends <pkgs> && rm -rf /var/lib/apt/lists/* in one RUN layer.",
          line: aptLine
        });
      }
    }

    const addLine = findFirstMatchingLine(lines, /^\s*ADD\s+(?!https?:\/\/)/i);
    if (addLine !== undefined) {
      findings.push({
        id: "add-instead-of-copy",
        severity: "low",
        title: "Use COPY instead of ADD for local files",
        detail: "ADD implicitly extracts archives and can introduce unexpected behavior compared to COPY.",
        fix: "Replace ADD with COPY unless tar extraction is explicitly needed.",
        line: addLine
      });
    }
  }

  // 11. Universal: curl/wget pipe to shell
  const pipeLine = findFirstMatchingLine(
    lines,
    /\b(?:curl|wget)\b[^|\n]*\|\s*(?:sudo\s+)?(?:ba|da|z|a|k)?sh\b/i
  );
  if (pipeLine !== undefined) {
    findings.push({
      id: "pipe-to-shell",
      severity: "high",
      title: "Remote script piped directly to shell",
      detail: "Piping curl or wget directly into sh/bash executes unverified remote code during build or startup.",
      fix: "Download the pinned release artifact, verify its SHA-256 checksum or Cosign signature, then execute it.",
      line: pipeLine
    });
  }

  // 12. Universal: hardcoded secret keywords
  const secretLine = findFirstMatchingLine(
    lines,
    /\b(?:PASSWORD|PASSWD|DB_PASS|SECRET|API_KEY|ACCESS_TOKEN|AUTH_TOKEN|PRIVATE_KEY|AWS_SECRET_ACCESS_KEY|POSTGRES_PASSWORD|MYSQL_ROOT_PASSWORD|MARIADB_ROOT_PASSWORD)\s*[:=]\s*['"]?(?!\$\{?|\s*$)(?!changeme|example|placeholder|your[_-]|null|false|true)([A-Za-z0-9_/+@!#%^&*.-]{6,})['"]?/i
  );
  if (secretLine !== undefined) {
    findings.push({
      id: "hardcoded-secret",
      severity: "critical",
      title: "Potential hardcoded secret or credential detected",
      detail: "Plaintext passwords, API keys, or tokens inside manifests leak via image layers and version control.",
      fix: "Inject secrets at runtime via environment variable interpolation (${SECRET:?required}) or Docker/Kubernetes secrets.",
      line: secretLine
    });
  }

  let score = 100;
  for (const finding of findings) {
    score -= SEVERITY_PENALTY[finding.severity];
  }
  score = Math.max(0, Math.min(100, score));
  const grade = scoreToGrade(score);

  const summary =
    findings.length === 0
      ? "No static hardening issues detected in this " + kind + " snippet (score " + String(score) + "/100, grade " + grade + ")."
      : "Detected " +
        String(findings.length) +
        " hardening finding(s) in this " +
        kind +
        " manifest (score " +
        String(score) +
        "/100, grade " +
        grade +
        ").";

  return {
    score,
    grade,
    kind,
    summary,
    findings
  };
}

function cleanText(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "").trim();
}

function cleanSingleLine(raw: unknown): string {
  return cleanText(raw).replace(/[\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

export async function handleAuditPrecheck(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, { status: 405 });
  }

  const ipHash = await hashClientIp(request, getIpSalt(env));
  const limit = await checkRateLimit(env.DB, "audit-precheck:" + ipHash, 30, 60);
  if (!limit.allowed) {
    return jsonResponse(
      { error: "Rate limit exceeded. Wait one minute before running more prechecks." },
      { status: 429 }
    );
  }

  const body = await readJsonBody<{
    content?: unknown;
    manifest?: unknown;
    dockerfile?: unknown;
    compose?: unknown;
    snippet?: unknown;
    kind?: unknown;
  }>(request, 65536);

  if (!body.ok) {
    return jsonResponse({ error: body.error }, { status: body.status });
  }

  const contentCandidate =
    body.data.content ??
    body.data.manifest ??
    body.data.dockerfile ??
    body.data.compose ??
    body.data.snippet;

  const content = typeof contentCandidate === "string" ? contentCandidate.trim() : "";
  if (content.length < 8) {
    return jsonResponse(
      { error: "Provide a Dockerfile or docker-compose.yml snippet (at least 8 characters)." },
      { status: 400 }
    );
  }

  if (content.length > 48000) {
    return jsonResponse(
      { error: "Snippet exceeds maximum length of 48,000 characters." },
      { status: 413 }
    );
  }

  const kindHint = typeof body.data.kind === "string" ? body.data.kind : undefined;
  const result = analyzeManifest(content, kindHint);

  return jsonResponse(result, { cacheControl: "no-store" });
}

export async function handleAuditSubmit(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, { status: 405 });
  }

  const body = await readJsonBody<{
    name?: unknown;
    email?: unknown;
    company?: unknown;
    scope?: unknown;
    target_domain?: unknown;
    stack_summary?: unknown;
    summary?: unknown;
    manifest?: unknown;
    content?: unknown;
    snippet?: unknown;
    kind?: unknown;
    website?: unknown;
  }>(request, 65536);

  if (!body.ok) {
    return jsonResponse({ error: body.error }, { status: body.status });
  }

  // Honeypot anti-spam trap
  if (typeof body.data.website === "string" && body.data.website.trim().length > 0) {
    return jsonResponse({ error: "Submission rejected." }, { status: 400 });
  }

  const name = cleanSingleLine(body.data.name);
  const email = cleanSingleLine(body.data.email);
  const company = cleanSingleLine(body.data.company);
  const scope = cleanSingleLine(body.data.scope);
  const targetDomainRaw = cleanSingleLine(body.data.target_domain);
  const stackSummary = cleanText(body.data.stack_summary ?? body.data.summary);
  const manifestRaw = cleanText(body.data.manifest ?? body.data.content ?? body.data.snippet);

  if (manifestRaw.length > 48000) {
    return jsonResponse(
      { error: "Attached manifest exceeds maximum length of 48,000 characters." },
      { status: 413 }
    );
  }

  if (name.length < 2 || name.length > 120) {
    return jsonResponse({ error: "Name must be between 2 and 120 characters." }, { status: 400 });
  }

  if (!email || email.length > 160 || !EMAIL_RE.test(email)) {
    return jsonResponse({ error: "A valid email address is required." }, { status: 400 });
  }

  if (company.length > 120) {
    return jsonResponse({ error: "Company name must be 120 characters or fewer." }, { status: 400 });
  }

  if (scope.length < 2 || scope.length > 120) {
    return jsonResponse({ error: "Audit scope must be between 2 and 120 characters." }, { status: 400 });
  }

  let normalizedDomain: string | null = null;
  if (targetDomainRaw) {
    if (targetDomainRaw.length > 253) {
      return jsonResponse({ error: "Target domain or repository exceeds 253 characters." }, { status: 400 });
    }
    const cleanedHost =
      targetDomainRaw
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .split("/")[0] ?? "";
    const domCheck = validateDomain(cleanedHost);
    if (!domCheck.ok) {
      return jsonResponse({ error: "Target domain: " + domCheck.error }, { status: 400 });
    }
    normalizedDomain = targetDomainRaw.includes("/") ? targetDomainRaw : domCheck.domain;
  }

  if (stackSummary.length < 10 || stackSummary.length > 8000) {
    return jsonResponse(
      { error: "Stack summary must be between 10 and 8,000 characters." },
      { status: 400 }
    );
  }

  const ipHash = await hashClientIp(request, getIpSalt(env));
  const limit = await checkRateLimit(env.DB, "audit-submit:" + ipHash, 5, 3600);
  if (!limit.allowed) {
    return jsonResponse(
      { error: "Submission rate limit reached (5 requests per hour)." },
      { status: 429 }
    );
  }

  let precheck: PrecheckResult | null = null;
  const snippetToAnalyze = manifestRaw || stackSummary;
  const detectedKind = detectKind(
    snippetToAnalyze,
    typeof body.data.kind === "string" ? body.data.kind : undefined
  );
  if (manifestRaw.length >= 8 || detectedKind !== "unknown") {
    precheck = analyzeManifest(snippetToAnalyze, detectedKind);
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  await env.DB.prepare(
    "INSERT INTO audit_requests " +
      "(id, name, email, company, scope, target_domain, stack_summary, precheck_score, precheck_findings, created_at, status) " +
      "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 'new')"
  )
    .bind(
      id,
      name,
      email,
      company || null,
      scope,
      normalizedDomain,
      stackSummary,
      precheck ? precheck.score : null,
      precheck ? JSON.stringify(precheck.findings) : null,
      createdAt
    )
    .run();

  const mailSubject = "[FNX Labs Written Audit] " + scope + " (" + id.slice(0, 8) + ")";
  const mailBodyLines = [
    "Audit Request ID: " + id,
    "Name: " + name,
    "Email: " + email,
    company ? "Company: " + company : "",
    "Scope: " + scope,
    normalizedDomain ? "Target Domain: " + normalizedDomain : "",
    precheck ? "Automated Pre-Check: " + String(precheck.score) + "/100 (" + precheck.grade + ")" : "",
    "",
    "Stack Summary:",
    stackSummary.slice(0, 1200)
  ].filter((line) => line !== "");

  const mailtoUrl =
    "mailto:contacto@fnxlabs.net.ar?subject=" +
    encodeURIComponent(mailSubject) +
    "&body=" +
    encodeURIComponent(mailBodyLines.join("\n"));

  return jsonResponse(
    {
      ok: true,
      id,
      precheck,
      mailto_url: mailtoUrl
    },
    { status: 201, cacheControl: "no-store" }
  );
}
