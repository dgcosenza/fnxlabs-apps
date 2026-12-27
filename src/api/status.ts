/* Out-of-Band Status Monitor (/api/status and Cron sweep)
 * Attribution: Daniel G. Cosenza from FNX Labs.
 */

import { jsonResponse } from "./security";

export interface MonitorTarget {
  id: string;
  name: string;
  url: string;
  category: "websites" | "registries";
}

export const STATUS_TARGETS: readonly MonitorTarget[] = [
  {
    id: "fnxlabs",
    name: "fnxlabs.net.ar",
    url: "https://www.fnxlabs.net.ar/",
    category: "websites"
  },
  {
    id: "danielcosenza",
    name: "danielcosenza.com",
    url: "https://danielcosenza.com/",
    category: "websites"
  },
  {
    id: "catalog",
    name: "dgcosenza.github.io",
    url: "https://dgcosenza.github.io/",
    category: "websites"
  },
  {
    id: "silviaotaka",
    name: "silviaotaka.net.ar",
    url: "https://www.silviaotaka.net.ar/",
    category: "websites"
  },
  {
    id: "estudiograppiolo",
    name: "estudiograppiolo.com.ar",
    url: "https://www.estudiograppiolo.com.ar/",
    category: "websites"
  },
  {
    id: "wordpress",
    name: "dgcosenza.wordpress.com",
    url: "https://dgcosenza.wordpress.com/",
    category: "websites"
  },
  {
    id: "dockerhub",
    name: "Docker Hub",
    url: "https://hub.docker.com/v2/repositories/dgcosenza/ignis/",
    category: "registries"
  },
  {
    id: "ghcr",
    name: "GHCR / GitHub",
    url: "https://api.github.com/users/dgcosenza",
    category: "registries"
  },
  {
    id: "gitlab",
    name: "GitLab Registry",
    url: "https://gitlab.com/api/v4/projects/dgcosenza%2Fcontainers",
    category: "registries"
  }
];

interface ProbeSample {
  target: MonitorTarget;
  ok: boolean;
  httpStatus: number;
  latencyMs: number;
  checkedAt: string;
  error: string | null;
}

interface StatusCheckRow {
  target_id: string;
  target_name: string;
  target_url: string;
  category: string;
  ok: number;
  http_status: number;
  latency_ms: number;
  checked_at: string;
  error: string | null;
}

async function probeTarget(target: MonitorTarget): Promise<ProbeSample> {
  const started = Date.now();
  const checkedAt = new Date().toISOString();

  try {
    const headers: Record<string, string> = {
      "User-Agent": "fnxlabs-status-monitor/1.0 (+https://status.fnxlabs.net.ar/)"
    };
    if (target.id === "ghcr") {
      headers["Accept"] = "application/vnd.github+json";
    }

    const res = await fetch(target.url, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
      headers
    });

    const latencyMs = Math.max(1, Date.now() - started);
    const httpStatus = res.status;
    await res.body?.cancel();

    const ok = httpStatus >= 200 && httpStatus < 400;
    return {
      target,
      ok,
      httpStatus,
      latencyMs,
      checkedAt,
      error: ok ? null : "HTTP " + String(httpStatus)
    };
  } catch (err) {
    return {
      target,
      ok: false,
      httpStatus: 0,
      latencyMs: Math.max(1, Date.now() - started),
      checkedAt,
      error: err instanceof Error ? err.message.slice(0, 240) : "Request failed"
    };
  }
}

export async function runStatusSweep(env: Env): Promise<{
  checked: number;
  operational: number;
  checked_at: string;
}> {
  const checkedAt = new Date().toISOString();
  const settled = await Promise.allSettled(STATUS_TARGETS.map((target) => probeTarget(target)));

  const samples: ProbeSample[] = [];
  for (let i = 0; i < STATUS_TARGETS.length; i += 1) {
    const target = STATUS_TARGETS[i];
    if (!target) continue;
    const result = settled[i];
    if (result && result.status === "fulfilled") {
      samples.push(result.value);
    } else {
      samples.push({
        target,
        ok: false,
        httpStatus: 0,
        latencyMs: 0,
        checkedAt,
        error: "Probe execution rejected"
      });
    }
  }

  const cutoffIso = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
  const statements: D1PreparedStatement[] = samples.map((sample) =>
    env.DB.prepare(
      "INSERT INTO status_checks (target_id, target_name, target_url, category, ok, http_status, latency_ms, checked_at, error) " +
        "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)"
    ).bind(
      sample.target.id,
      sample.target.name,
      sample.target.url,
      sample.target.category,
      sample.ok ? 1 : 0,
      sample.httpStatus,
      sample.latencyMs,
      sample.checkedAt,
      sample.error
    )
  );

  statements.push(
    env.DB.prepare("DELETE FROM status_checks WHERE checked_at < ?1").bind(cutoffIso)
  );

  await env.DB.batch(statements);

  const operational = samples.filter((s) => s.ok).length;
  console.log(
    JSON.stringify({
      message: "status sweep completed",
      checked: samples.length,
      operational,
      checked_at: checkedAt
    })
  );

  return { checked: samples.length, operational, checked_at: checkedAt };
}

export async function handleStatus(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed." }, { status: 405 });
  }

  const countRow = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM status_checks").first<{
    cnt: number;
  }>();

  if (!countRow || Number(countRow.cnt) === 0) {
    await runStatusSweep(env);
  }

  const queryRes = await env.DB.prepare(
    "SELECT target_id, target_name, target_url, category, ok, http_status, latency_ms, checked_at, error " +
      "FROM (" +
      "  SELECT target_id, target_name, target_url, category, ok, http_status, latency_ms, checked_at, error, " +
      "         ROW_NUMBER() OVER (PARTITION BY target_id ORDER BY checked_at DESC, id DESC) AS rn " +
      "  FROM status_checks" +
      ") WHERE rn <= 48 ORDER BY target_id ASC, checked_at ASC"
  ).all<StatusCheckRow>();

  const rows = queryRes.results ?? [];
  const byTarget = new Map<string, StatusCheckRow[]>();
  for (const row of rows) {
    const existing = byTarget.get(row.target_id);
    if (existing) {
      existing.push(row);
    } else {
      byTarget.set(row.target_id, [row]);
    }
  }

  let latestOverallTs = "";
  let downCount = 0;
  let totalUptimeSum = 0;
  let uptimeMeasured = 0;
  let totalLatencySum = 0;
  let latencyMeasured = 0;

  const targets = STATUS_TARGETS.map((def) => {
    const historyRows = byTarget.get(def.id) ?? [];
    const history = historyRows.map((row) => ({
      ok: Number(row.ok) === 1,
      http_status: Number(row.http_status),
      latency_ms: Number(row.latency_ms),
      checked_at: row.checked_at,
      error: row.error
    }));

    const latest = history.length > 0 ? history[history.length - 1] : null;
    const currentOk = latest ? latest.ok : null;
    if (currentOk === false) {
      downCount += 1;
    }

    if (latest && latest.checked_at > latestOverallTs) {
      latestOverallTs = latest.checked_at;
    }

    let okCount = 0;
    let latencySum = 0;
    for (const entry of history) {
      if (entry.ok) okCount += 1;
      latencySum += entry.latency_ms;
    }

    const uptimePct =
      history.length > 0 ? Math.round((okCount / history.length) * 10000) / 100 : null;
    const avgLatencyMs =
      history.length > 0 ? Math.round(latencySum / history.length) : null;

    if (uptimePct !== null) {
      totalUptimeSum += uptimePct;
      uptimeMeasured += 1;
    }
    if (latest) {
      totalLatencySum += latest.latency_ms;
      latencyMeasured += 1;
    }

    const status =
      currentOk === null ? "degraded" : currentOk ? "operational" : "outage";

    return {
      id: def.id,
      name: def.name,
      url: def.url,
      category: def.category,
      status,
      ok: currentOk,
      current_ok: currentOk,
      http_status: latest ? latest.http_status : null,
      latency_ms: latest ? latest.latency_ms : null,
      avg_latency_ms: avgLatencyMs,
      uptime_pct: uptimePct,
      last_checked_at: latest ? latest.checked_at : null,
      error: latest ? latest.error : null,
      history
    };
  });

  let overall: "operational" | "degraded" | "outage" = "operational";
  if (downCount >= Math.ceil(targets.length / 2)) {
    overall = "outage";
  } else if (downCount > 0) {
    overall = "degraded";
  }

  const updatedAt = latestOverallTs || new Date().toISOString();

  return jsonResponse(
    {
      overall,
      updated_at: updatedAt,
      checked_at: updatedAt,
      summary: {
        total: targets.length,
        operational: targets.filter((t) => t.current_ok === true).length,
        outage: downCount,
        avg_uptime_pct:
          uptimeMeasured > 0
            ? Math.round((totalUptimeSum / uptimeMeasured) * 100) / 100
            : null,
        avg_latency_ms:
          latencyMeasured > 0 ? Math.round(totalLatencySum / latencyMeasured) : null
      },
      targets
    },
    { cacheControl: "public, max-age=60" }
  );
}
