/**
 * The published Aviation Community directory from the game backend (`GET /v1/public/aviation-community`, contract
 * 0.45.0, `AviationCommunityPublic`). Same rules as lib/faq.ts: tokenless, visitor IP forwarded, 60 s cache with one
 * request in flight, ETag/If-None-Match, the last good copy for a day on 429/5xx, a body off the contract is a failure.
 * The full list and `?featured=true` are separate views with their own cache entry and ETag (the backend's tags differ).
 * Relative imports only (unit-tested with node --test).
 */
import { publicReadHeaders } from "./visitor-ip.ts";

/** The seven ids in the contract's order; the labels are the client's own (CQ-3, 2026-11-25). */
export const COMMUNITY_CATEGORIES = [
  ["plane-spotting", "Plane Spotting"],
  ["simulators", "Simulators"],
  ["mobile-games", "Mobile Games"],
  ["travel-forums", "Travel Forums"],
  ["aviation-events", "Aviation Events"],
  ["travel-sites", "Travel Sites"],
  ["airplane-information", "Airplane Information"],
] as const;
export type CommunityCategory = (typeof COMMUNITY_CATEGORIES)[number][0];

export type CommunityLink = { label: string; url: string };
export type CommunityEntry = {
  id: string;
  category: CommunityCategory;
  name: string;
  description: string;
  links: CommunityLink[];
  featured: boolean;
};

/** `ok`: entries in list order (may be empty for the featured view). `empty`: nothing published (404) or no backend. */
export type CommunityResult = { state: "ok"; entries: CommunityEntry[] } | { state: "empty" } | { state: "unavailable" };

export const COMMUNITY_FRESH_MS = 60 * 1000;
export const COMMUNITY_STALE_MS = 24 * 60 * 60 * 1000;
export const COMMUNITY_TIMEOUT_MS = 2500;
const RETRY_AFTER_MAX_MS = 10 * 60 * 1000;

const ID = /^[a-z0-9-]{1,64}$/;
const codePoints = (value: string) => [...value].length;
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const exactKeys = (value: Record<string, unknown>, keys: string[]) =>
  Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
const text = (value: unknown, max: number, multiline: boolean): value is string =>
  typeof value === "string" &&
  value.trim() === value &&
  value.length > 0 &&
  codePoints(value) <= max &&
  (multiline || !value.includes("\n"));
const httpsUrl = (value: unknown): value is string => {
  if (typeof value !== "string" || value.length > 500 || !value.startsWith("https://")) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

/** Checks an `AviationCommunityPublic` body. Returns the entries, or null when anything doesn't match the contract. */
export function parseAviationCommunityPublic(body: unknown): CommunityEntry[] | null {
  if (!isObject(body) || !exactKeys(body, ["format", "version", "publishedAt", "entries"])) return null;
  const { format, version, publishedAt, entries } = body;
  if (format !== "aviation-community.v1") return null;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) return null;
  if (typeof publishedAt !== "string" || Number.isNaN(Date.parse(publishedAt))) return null;
  if (!Array.isArray(entries) || entries.length > 200) return null;
  const ids = new Set<string>();
  const out: CommunityEntry[] = [];
  for (const entry of entries) {
    if (!isObject(entry) || !exactKeys(entry, ["id", "category", "name", "description", "links", "featured"])) return null;
    const { id, category, name, description, links, featured } = entry;
    if (typeof id !== "string" || !ID.test(id) || ids.has(id)) return null;
    if (!COMMUNITY_CATEGORIES.some(([key]) => key === category)) return null;
    if (!text(name, 120, false) || !text(description, 1000, true) || typeof featured !== "boolean") return null;
    if (!Array.isArray(links) || links.length > 5) return null;
    const parsedLinks: CommunityLink[] = [];
    for (const link of links) {
      if (!isObject(link) || !exactKeys(link, ["label", "url"])) return null;
      if (!text(link.label, 60, false) || !httpsUrl(link.url)) return null;
      parsedLinks.push({ label: link.label, url: link.url });
    }
    ids.add(id);
    out.push({ id, category: category as CommunityCategory, name, description, links: parsedLinks, featured });
  }
  return out;
}

/**
 * Entries grouped by category in the contract's order, with the client's labels; empty categories are left out.
 * Featured entries come first in each group, otherwise the published order is kept (D1, 2026-12-02).
 */
export function groupByCategory(entries: CommunityEntry[]) {
  const inCategory = (id: string) => entries.filter((e) => e.category === id);
  return COMMUNITY_CATEGORIES.map(([id, label]) => ({
    id,
    label,
    entries: [...inCategory(id).filter((e) => e.featured), ...inCategory(id).filter((e) => !e.featured)],
  })).filter(
    (group) => group.entries.length > 0,
  );
}

export type CommunityDeps = {
  /** The backend base URL (`GAME_API_BASE_URL`); undefined or "" = not connected. */
  baseUrl: () => string | undefined;
  fetch?: typeof fetch;
  now?: () => number;
  timeoutMs?: number;
  /** The visitor's IP, forwarded so the backend's per-IP limit counts each visitor (lib/visitor-ip.ts). */
  clientIp?: () => Promise<string | undefined>;
};

type Known = { kind: "ok"; entries: CommunityEntry[]; etag: string | null; okAt: number } | { kind: "none" };

function createView(deps: CommunityDeps, query: string) {
  const now = deps.now ?? Date.now;
  let known: Known | null = null;
  let nextCheckAt = 0;
  let inFlight: Promise<void> | null = null;

  const view = (): CommunityResult => {
    if (known?.kind === "none") return { state: "empty" };
    if (known?.kind === "ok" && now() - known.okAt < COMMUNITY_STALE_MS) return { state: "ok", entries: known.entries };
    return { state: "unavailable" };
  };

  async function refresh(baseUrl: string): Promise<void> {
    const fetchImpl = deps.fetch ?? fetch;
    const etag = known?.kind === "ok" ? known.etag : null;
    let response: Response;
    try {
      response = await fetchImpl(`${baseUrl.replace(/\/+$/, "")}/v1/public/aviation-community${query}`, {
        headers: publicReadHeaders(await deps.clientIp?.(), etag ? { "If-None-Match": etag } : {}),
        redirect: "manual",
        signal: AbortSignal.timeout(deps.timeoutMs ?? COMMUNITY_TIMEOUT_MS),
      });
    } catch {
      nextCheckAt = now() + COMMUNITY_FRESH_MS;
      return;
    }
    if (response.status === 304 && known?.kind === "ok") {
      known = { ...known, okAt: now() };
      nextCheckAt = now() + COMMUNITY_FRESH_MS;
      return;
    }
    if (response.status === 404) {
      known = { kind: "none" };
      nextCheckAt = now() + COMMUNITY_FRESH_MS;
      return;
    }
    if (response.status === 200) {
      const entries = parseAviationCommunityPublic(await response.json().catch(() => null));
      if (entries) {
        known = { kind: "ok", entries, etag: response.headers.get("ETag"), okAt: now() };
        nextCheckAt = now() + COMMUNITY_FRESH_MS;
        return;
      }
    }
    // 429, 5xx, an unexpected status or a malformed body: keep the last good copy and wait before asking again.
    const retryAfter = Number(response.headers.get("Retry-After"));
    const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, RETRY_AFTER_MAX_MS) : 0;
    nextCheckAt = now() + Math.max(COMMUNITY_FRESH_MS, wait);
  }

  return async function read(): Promise<CommunityResult> {
    const baseUrl = deps.baseUrl();
    if (!baseUrl) return { state: "empty" };
    if (now() >= nextCheckAt) {
      inFlight ??= refresh(baseUrl).finally(() => {
        inFlight = null;
      });
      await inFlight;
    }
    return view();
  };
}

export function createAviationCommunityReader(deps: CommunityDeps) {
  return { list: createView(deps, ""), featured: createView(deps, "?featured=true") };
}
