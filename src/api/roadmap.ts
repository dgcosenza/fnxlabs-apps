/* Community Roadmap Board API (/api/roadmap, /api/roadmap/vote, /api/roadmap/suggest)
 * Attribution: Daniel G. Cosenza from FNX Labs.
 */

import {
  checkRateLimit,
  getIpSalt,
  hashClientIp,
  jsonResponse,
  readJsonBody
} from "./security";

export const ALLOWED_ROADMAP_PROJECTS = [
  "Catalog",
  "Cupo",
  "Ignis",
  "Korvus",
  "Other"
] as const;

type AllowedProject = (typeof ALLOWED_ROADMAP_PROJECTS)[number];

interface RoadmapRow {
  id: number;
  slug: string;
  project: string;
  title: string;
  description: string;
  status: string;
  votes: number;
  created_at: string;
}

function cleanControlChars(input: string): string {
  return input.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "").trim();
}

function cleanSingleLine(input: string): string {
  return cleanControlChars(input).replace(/[\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

function buildSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);
  const suffix = crypto.randomUUID().slice(0, 8);
  return (base || "proposal") + "-" + suffix;
}

export async function handleRoadmapGet(request: Request, env: Env): Promise<Response> {
  if (request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed." }, { status: 405 });
  }

  const voterHash = await hashClientIp(request, getIpSalt(env));

  const [itemsRes, votesRes] = await env.DB.batch([
    env.DB.prepare(
      "SELECT id, slug, project, title, description, status, votes, created_at " +
        "FROM roadmap_items ORDER BY votes DESC, id ASC"
    ),
    env.DB.prepare("SELECT item_id FROM roadmap_votes WHERE voter_hash = ?1").bind(voterHash)
  ]);

  const rawItems = (itemsRes?.results ?? []) as RoadmapRow[];
  const rawVotes = (votesRes?.results ?? []) as Array<{ item_id: number }>;
  const votedIds = rawVotes
    .map((r) => Number(r.item_id))
    .filter((id) => Number.isFinite(id));
  const votedSet = new Set(votedIds);

  const items = rawItems.map((item) => ({
    id: Number(item.id),
    slug: item.slug,
    project: item.project,
    title: item.title,
    description: item.description,
    status: item.status,
    votes: Number(item.votes),
    voted: votedSet.has(Number(item.id)),
    created_at: item.created_at
  }));

  return jsonResponse(
    {
      items,
      voted_ids: votedIds,
      projects: ALLOWED_ROADMAP_PROJECTS
    },
    { cacheControl: "no-store" }
  );
}

export async function handleRoadmapVote(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, { status: 405 });
  }

  const voterHash = await hashClientIp(request, getIpSalt(env));
  const limit = await checkRateLimit(env.DB, "roadmap-vote:" + voterHash, 30, 60);
  if (!limit.allowed) {
    return jsonResponse(
      { error: "Too many votes in one minute. Please slow down." },
      { status: 429 }
    );
  }

  const body = await readJsonBody<{ item_id?: unknown; id?: unknown }>(request, 4096);
  if (!body.ok) {
    return jsonResponse({ error: body.error }, { status: body.status });
  }

  const rawId = body.data.item_id !== undefined ? body.data.item_id : body.data.id;
  const itemId = Number(rawId);
  if (!Number.isInteger(itemId) || itemId <= 0) {
    return jsonResponse({ error: "A valid positive integer item_id is required." }, { status: 400 });
  }

  const item = await env.DB.prepare("SELECT id, votes FROM roadmap_items WHERE id = ?1")
    .bind(itemId)
    .first<{ id: number; votes: number }>();

  if (!item) {
    return jsonResponse({ error: "Roadmap item not found." }, { status: 404 });
  }

  const existing = await env.DB.prepare(
    "SELECT item_id FROM roadmap_votes WHERE item_id = ?1 AND voter_hash = ?2"
  )
    .bind(itemId, voterHash)
    .first<{ item_id: number }>();

  let voted: boolean;
  if (existing) {
    const deleted = await env.DB.prepare(
      "DELETE FROM roadmap_votes WHERE item_id = ?1 AND voter_hash = ?2 RETURNING item_id"
    )
      .bind(itemId, voterHash)
      .first<{ item_id: number }>();
    if (deleted) {
      await env.DB.prepare(
        "UPDATE roadmap_items SET votes = CASE WHEN votes > 0 THEN votes - 1 ELSE 0 END WHERE id = ?1"
      )
        .bind(itemId)
        .run();
    }
    voted = false;
  } else {
    const nowIso = new Date().toISOString();
    const inserted = await env.DB.prepare(
      "INSERT OR IGNORE INTO roadmap_votes (item_id, voter_hash, created_at) VALUES (?1, ?2, ?3) RETURNING item_id"
    )
      .bind(itemId, voterHash, nowIso)
      .first<{ item_id: number }>();
    if (inserted) {
      await env.DB.prepare("UPDATE roadmap_items SET votes = votes + 1 WHERE id = ?1")
        .bind(itemId)
        .run();
    }
    voted = true;
  }

  const updated = await env.DB.prepare("SELECT votes FROM roadmap_items WHERE id = ?1")
    .bind(itemId)
    .first<{ votes: number }>();

  return jsonResponse(
    {
      ok: true,
      item_id: itemId,
      voted,
      votes: updated ? Number(updated.votes) : Number(item.votes)
    },
    { cacheControl: "no-store" }
  );
}

export async function handleRoadmapSuggest(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, { status: 405 });
  }

  const body = await readJsonBody<{
    project?: unknown;
    title?: unknown;
    description?: unknown;
    website?: unknown;
  }>(request, 8192);

  if (!body.ok) {
    return jsonResponse({ error: body.error }, { status: body.status });
  }

  // Honeypot anti-spam trap
  if (typeof body.data.website === "string" && body.data.website.trim().length > 0) {
    return jsonResponse({ error: "Submission rejected." }, { status: 400 });
  }

  const projectRaw = typeof body.data.project === "string" ? body.data.project.trim() : "";
  if (!ALLOWED_ROADMAP_PROJECTS.includes(projectRaw as AllowedProject)) {
    return jsonResponse(
      { error: "Project must be one of: " + ALLOWED_ROADMAP_PROJECTS.join(", ") + "." },
      { status: 400 }
    );
  }

  const title = typeof body.data.title === "string" ? cleanSingleLine(body.data.title) : "";
  const description =
    typeof body.data.description === "string" ? cleanControlChars(body.data.description) : "";

  if (title.length < 4 || title.length > 120) {
    return jsonResponse(
      { error: "Title must be between 4 and 120 characters." },
      { status: 400 }
    );
  }

  if (description.length < 10 || description.length > 1000) {
    return jsonResponse(
      { error: "Description must be between 10 and 1000 characters." },
      { status: 400 }
    );
  }

  const voterHash = await hashClientIp(request, getIpSalt(env));
  const limit = await checkRateLimit(env.DB, "roadmap-suggest:" + voterHash, 3, 86400);
  if (!limit.allowed) {
    return jsonResponse(
      { error: "Daily suggestion limit reached (3 proposals per 24 hours)." },
      { status: 429 }
    );
  }

  const slug = buildSlug(title);
  const createdAt = new Date().toISOString();

  const inserted = await env.DB.prepare(
    "INSERT INTO roadmap_items (slug, project, title, description, status, votes, created_at) " +
      "VALUES (?1, ?2, ?3, ?4, 'considering', 1, ?5) RETURNING id, slug, project, title, description, status, votes, created_at"
  )
    .bind(slug, projectRaw, title, description, createdAt)
    .first<RoadmapRow>();

  if (!inserted) {
    return jsonResponse({ error: "Failed to save roadmap suggestion." }, { status: 500 });
  }

  await env.DB.prepare(
    "INSERT OR IGNORE INTO roadmap_votes (item_id, voter_hash, created_at) VALUES (?1, ?2, ?3)"
  )
    .bind(inserted.id, voterHash, createdAt)
    .run();

  return jsonResponse(
    {
      ok: true,
      item: {
        id: Number(inserted.id),
        slug: inserted.slug,
        project: inserted.project,
        title: inserted.title,
        description: inserted.description,
        status: inserted.status,
        votes: Number(inserted.votes),
        voted: true,
        created_at: inserted.created_at
      }
    },
    { status: 201, cacheControl: "no-store" }
  );
}
