/**
 * Today's Plane of the Day from the game backend (`GET /v1/public/plane-of-the-day`, contract 0.33.0, schemas
 * `PlaneOfTheDay`, `PublicFeature`, `ImageRef`, `MediaLicence`). Anonymous: the website's server asks on behalf of
 * every guest and forwards the visitor's IP (lib/visitor-ip.ts).
 *
 * One in-process cache keyed by the viewer's calendar day (not the time zone: hundreds of zones map to two or
 * three live days). Per day: one request in flight and a 60 s fresh window. Signed image links live for hours
 * (24 h in the contract), so each refresh renews them long before the earliest `expiresAt`; the expiry only
 * matters for a stale copy, where a link past it is served as no image, never a dead one. The last good copy is
 * served for up to a day when the backend fails, times out or answers 429 (Retry-After honoured, up to 10 min).
 * A body that doesn't match the contract counts as a failure.
 * Accepts the 0.33.0 feature shape, the 0.41.0 one (`airport`, `photographerLink`; `photographer` = the
 * photographer's own public name; `instagram` only under display consent) and the 0.56.0 one (T47: `manufacturer`, `model`,
 * `variant`, `featured`; the list is then in gallery order, so "today" is picked by date: `splitToday`). On the old shape
 * `photographer` is staff text and `instagram` isn't consent-gated, so both are dropped. Drop the old shape once every backend is 0.41.0.
 * Relative imports only (unit-tested with node --test).
 */
import type { FeaturedPhoto } from "./types.ts";
import { publicReadHeaders } from "./visitor-ip.ts";

export type PotdLicence = {
  credit: string | null;
  licenceName: string | null;
  licenceUrl: string | null;
  sourceUrl: string | null;
  attributionText: string | null;
};
export type PotdImage = {
  url: string | null;
  expiresAt: string | null;
  width: number;
  height: number;
  licence: PotdLicence;
};
export type PotdFeature = {
  id: string;
  date: string;
  title: string;
  aircraft: string;
  description: string;
  image: PotdImage;
  /** ICAO or IATA code (0.41.0); null when none or on an older backend. */
  airport: string | null;
  /** The photographer's own public name (0.41.0); "" when none or on an older backend. */
  photographer: string;
  /** Render with rel="nofollow noopener noreferrer ugc". */
  photographerLink: { name: string; url: string } | null;
  /** `@handle`, present only under the photographer's display consent (0.41.0); "" otherwise. */
  instagram: string;
  /** The effective aircraft text (0.56.0); null when none or on an older backend. */
  manufacturer: string | null;
  model: string | null;
  variant: string | null;
  /** Staff's "featured" label (0.56.0); false on an older backend. */
  featured: boolean;
};
export type PlaneOfTheDay = { day: string; features: PotdFeature[] };

/** `ok`: the day and its features (possibly none). `unavailable`: no backend configured, or no good copy. */
export type PotdResult = { state: "ok"; day: string; features: PotdFeature[] } | { state: "unavailable" };

export const POTD_FRESH_MS = 60 * 1000;
export const POTD_STALE_MS = 24 * 60 * 60 * 1000;
export const POTD_TIMEOUT_MS = 2500;
const RETRY_AFTER_MAX_MS = 10 * 60 * 1000;
const MAX_DAYS = 8;

/** The contract's `timeZone` pattern; offset zones are refused by the backend, so they are refused here too. */
export const TIME_ZONE = /^[A-Za-z][A-Za-z0-9_/-]{0,63}$/;
const DAY = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const FEATURE_ID = /^ed-[1-9][0-9]{0,14}$/;
const MEDIA_ID = /^med-[1-9][0-9]{0,14}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const HTTP_URL = /^https?:\/\//;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const exactKeys = (value: Record<string, unknown>, keys: string[]) =>
  Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
const isDay = (value: unknown): value is string => typeof value === "string" && DAY.test(value);
const isSize = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 4096;
const isInstant = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));
/** An https link only: the page is served over https and must not load or link mixed content. */
const protocolOf = (value: string) => {
  try {
    return new URL(value).protocol;
  } catch {
    return null;
  }
};
const httpsUrl = (value: string) => protocolOf(value) === "https:";
const nullableText = (value: unknown, min: number, max: number): value is string | null =>
  value === null || (typeof value === "string" && value.length >= min && value.length <= max);
const nullableLink = (value: unknown): value is string | null =>
  value === null || (typeof value === "string" && value.length <= 2048 && HTTP_URL.test(value));
/** A link the page may show: https only, anything else is dropped (shown as no line). */
const shownLink = (value: string | null) => (value && httpsUrl(value) ? value : null);
const shownText = (value: string | null) => (value && value.trim() ? value.trim() : null);

function parseLicence(value: unknown): PotdLicence | null {
  const keys = ["credit", "licenceName", "licenceUrl", "sourceUrl", "attributionText", "creditRequired"];
  if (!isObject(value) || !exactKeys(value, keys)) return null;
  const { credit, licenceName, licenceUrl, sourceUrl, attributionText, creditRequired } = value;
  if (!nullableText(credit, 1, 200) || !nullableText(licenceName, 1, 200)) return null;
  if (!nullableLink(licenceUrl) || !nullableLink(sourceUrl)) return null;
  if (!nullableText(attributionText, 0, 1000) || typeof creditRequired !== "boolean") return null;
  return {
    credit: shownText(credit),
    licenceName: shownText(licenceName),
    licenceUrl: shownLink(licenceUrl),
    sourceUrl: shownLink(sourceUrl),
    attributionText: shownText(attributionText),
  };
}

function parseImage(value: unknown): PotdImage | null {
  const keys = ["mediaId", "version", "sha256", "url", "expiresAt", "reason", "contentType", "width", "height", "licence"];
  if (!isObject(value) || !exactKeys(value, keys)) return null;
  const { mediaId, version, sha256, url, expiresAt, reason, contentType, width, height } = value;
  if (typeof mediaId !== "string" || !MEDIA_ID.test(mediaId)) return null;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) return null;
  if (typeof sha256 !== "string" || !SHA256.test(sha256)) return null;
  if (contentType !== "image/jpeg" && contentType !== "image/png") return null;
  if (!isSize(width) || !isSize(height)) return null;
  const signed = typeof url === "string" && isInstant(expiresAt) && reason === null;
  const unsigned = url === null && expiresAt === null && reason === "cdn_not_configured";
  if (!signed && !unsigned) return null;
  if (signed && protocolOf(url as string) === null) return null;
  const licence = parseLicence(value.licence);
  if (!licence) return null;
  // A signed link that isn't https is valid contract-wise but would be mixed content: show no image.
  const shown = signed && httpsUrl(url as string);
  return {
    url: shown ? (url as string) : null,
    expiresAt: shown ? (expiresAt as string) : null,
    width,
    height,
    licence,
  };
}

const OLD_FEATURE_KEYS = ["id", "date", "title", "aircraft", "photographer", "instagram", "description", "image"];
const FEATURE_KEYS = [...OLD_FEATURE_KEYS, "airport", "photographerLink"];
const T47_FEATURE_KEYS = [...FEATURE_KEYS, "manufacturer", "model", "variant", "featured"];
/** openapi `AircraftText` as served: null, or 1-100 code points. */
const isAircraftText = (value: unknown): value is string | null =>
  value === null || (typeof value === "string" && [...value].length >= 1 && [...value].length <= 100);
const AIRPORT = /^[A-Z]{3,4}$/;
const INSTAGRAM = /^@[A-Za-z0-9._]{1,30}$/;

function parseLink(value: unknown): { name: string; url: string } | null | undefined {
  if (value === null) return null;
  if (!isObject(value) || !exactKeys(value, ["name", "url"])) return undefined;
  const { name, url } = value;
  if (typeof name !== "string" || name.length < 1 || name.length > 100) return undefined;
  if (typeof url !== "string" || url.length > 2048 || !/^https?:\/\/\S+$/.test(url) || protocolOf(url) === null)
    return undefined;
  return { name, url };
}

function parseFeature(value: unknown): PotdFeature | null {
  if (!isObject(value)) return null;
  const t47 = exactKeys(value, T47_FEATURE_KEYS);
  const current = t47 || exactKeys(value, FEATURE_KEYS);
  if (!current && !exactKeys(value, OLD_FEATURE_KEYS)) return null;
  const { id, date, title, aircraft, photographer, instagram, description } = value;
  if (typeof id !== "string" || !FEATURE_ID.test(id) || !isDay(date)) return null;
  for (const field of [title, aircraft, photographer, instagram, description])
    if (typeof field !== "string") return null;
  const image = parseImage(value.image);
  if (!image) return null;
  const { manufacturer = null, model = null, variant = null, featured = false } = value;
  if (!isAircraftText(manufacturer) || !isAircraftText(model) || !isAircraftText(variant) || typeof featured !== "boolean") return null;
  const base = {
    id,
    date,
    title: title as string,
    aircraft: aircraft as string,
    description: description as string,
    image,
    manufacturer,
    model,
    variant,
    featured,
  };
  // Before 0.41.0 `photographer` was staff text and `instagram` wasn't consent-gated: neither leaves this module.
  if (!current) return { ...base, airport: null, photographer: "", photographerLink: null, instagram: "" };
  const { airport } = value;
  if (airport !== null && (typeof airport !== "string" || !AIRPORT.test(airport))) return null;
  if ((photographer as string).length > 100) return null;
  if (instagram !== "" && !INSTAGRAM.test(instagram as string)) return null;
  const photographerLink = parseLink(value.photographerLink);
  if (photographerLink === undefined) return null;
  return {
    ...base,
    airport: airport as string | null,
    photographer: photographer as string,
    photographerLink,
    instagram: instagram as string,
  };
}

/** Checks a `PlaneOfTheDay` body. Returns null when anything doesn't match the contract. */
export function parsePlaneOfTheDay(body: unknown): PlaneOfTheDay | null {
  if (!isObject(body) || !exactKeys(body, ["day", "features"])) return null;
  const { day, features } = body;
  if (!isDay(day) || !Array.isArray(features) || features.length > 100) return null;
  const out: PotdFeature[] = [];
  for (const feature of features) {
    const parsed = parseFeature(feature);
    if (!parsed) return null;
    out.push(parsed);
  }
  return { day, features: out };
}

const CURSOR = /^[A-Za-z0-9_-]{1,100}$/;
export type PlaneOfTheDayArchive = { day: string; features: PotdFeature[]; nextCursor: string | null };

/** Checks a `PlaneOfTheDayArchive` body (contract 0.41.0; at most 48 features). Null when anything doesn't match. */
export function parsePlaneOfTheDayArchive(body: unknown): PlaneOfTheDayArchive | null {
  if (!isObject(body) || !exactKeys(body, ["day", "features", "nextCursor"])) return null;
  const { day, features, nextCursor } = body;
  if (!isDay(day) || !Array.isArray(features) || features.length > 48) return null;
  if (nextCursor !== null && (typeof nextCursor !== "string" || !CURSOR.test(nextCursor))) return null;
  const out: PotdFeature[] = [];
  for (const feature of features) {
    const parsed = parseFeature(feature);
    if (!parsed) return null;
    out.push(parsed);
  }
  return { day, features: out, nextCursor };
}

/** Every outbound link to a photographer-supplied address (contract: user-generated content). */
export const EXTERNAL_REL = "nofollow noopener noreferrer ugc";
/** `@handle` (already consent-gated by the backend) to its Instagram page; null for anything else. */
export const instagramUrl = (handle: string) =>
  INSTAGRAM.test(handle) ? `https://www.instagram.com/${handle.slice(1)}/` : null;

export type ArchiveSearchInput = { aircraft?: string; photographer?: string; airport?: string; cursor?: string };
export type ArchiveSearch = {
  /** Only values the backend accepts; invalid ones are left out and never sent. */
  params: Record<string, string>;
  errors: Partial<Record<"aircraft" | "photographer" | "airport", string>>;
};

function searchText(raw: string): { value?: string; error?: string } {
  const text = raw.trim();
  if (!text) return {};
  const length = [...text].length;
  if (length < 3 || length > 80) return { error: "Use 3 to 80 characters." };
  if (/\p{Cc}/u.test(text)) return { error: "Remove control characters." };
  if ((text.match(/[\p{L}\p{N}]/gu) ?? []).length < 3) return { error: "Include at least 3 letters or digits." };
  return { value: text };
}

/** The archive's search and cursor rules (contract 0.41.0). A bad cursor is dropped (first page), a bad field is an error. */
export function buildArchiveSearch(input: ArchiveSearchInput): ArchiveSearch {
  const params: Record<string, string> = {};
  const errors: ArchiveSearch["errors"] = {};
  for (const key of ["aircraft", "photographer"] as const) {
    const { value, error } = searchText(input[key] ?? "");
    if (value) params[key] = value;
    if (error) errors[key] = error;
  }
  const airport = (input.airport ?? "").trim().toUpperCase();
  if (airport) {
    if (/^[A-Z]{3,4}$/.test(airport)) params.airport = airport;
    else errors.airport = "Enter a 3 or 4 letter airport code, for example EGLL or LHR.";
  }
  if (input.cursor && CURSOR.test(input.cursor)) params.cursor = input.cursor;
  return { params, errors };
}

/** The shape `/api/featured` and the gallery pages render. */
export function toFeaturedPhoto(f: PotdFeature): FeaturedPhoto {
  const { id, date, title, aircraft, description, image, airport, photographer, photographerLink, instagram, manufacturer, model, variant, featured } = f;
  return {
    id,
    date,
    title,
    aircraft,
    description,
    credit: image.licence.credit,
    licenceName: image.licence.licenceName,
    licenceUrl: image.licence.licenceUrl,
    sourceUrl: image.licence.sourceUrl,
    attribution: image.licence.attributionText,
    imageUrl: image.url,
    width: image.width,
    height: image.height,
    airport,
    photographer,
    photographerLink,
    instagram,
    manufacturer,
    model,
    variant,
    featured,
  };
}

/**
 * Today's feature and the rest, in the backend's order. From 0.56.0 the list is in gallery order, so the
 * top one is the feature dated `day`, else the newest one (the first of equal dates); never just `features[0]`.
 */
export function splitToday<T extends { date: string }>(features: T[], day: string): { top: T | null; rest: T[] } {
  let top: T | null = features.find((f) => f.date === day) ?? null;
  for (const f of features) if (!top || f.date > top.date) top = f;
  return { top, rest: features.filter((f) => f !== top) };
}

export type GalleryResult<T> = { state: "ok"; value: T } | { state: "not_found" } | { state: "unavailable" };
const GALLERY_MAX_ENTRIES = 500;

/**
 * The gallery reads (`/archive`, `/{id}`, contract 0.41.0), cached like the Marketplace's: key = viewer's day + path + query
 * (cursor included), 60 s fresh, one request in flight per key, last good copy up to a day on failure or 429
 * (Retry-After honoured, up to 10 min), oldest of 500 keys dropped. A 404 is an answer and is cached too.
 */
export function createPlaneOfTheDayGallery(deps: PotdDeps) {
  const now = deps.now ?? Date.now;
  const cache = new Map<string, { value: unknown; okAt: number; checkAt: number }>();
  const inFlight = new Map<string, Promise<void>>();

  function put(key: string, value: unknown, okAt: number, wait = POTD_FRESH_MS) {
    cache.delete(key);
    if (cache.size >= GALLERY_MAX_ENTRIES) cache.delete(cache.keys().next().value!);
    cache.set(key, { value, okAt, checkAt: now() + wait });
  }

  async function refresh<T>(key: string, url: string, parse: (body: unknown) => T | null) {
    const entry = cache.get(key);
    // A failure with nothing cached is remembered only while there is room: failed random queries never push out a good copy.
    const keep = (wait = POTD_FRESH_MS) => void ((entry || cache.size < GALLERY_MAX_ENTRIES) && put(key, entry?.value, entry?.okAt ?? 0, wait));
    let response: Response;
    try {
      response = await (deps.fetch ?? fetch)(url, {
        headers: publicReadHeaders(await deps.clientIp?.()),
        redirect: "manual",
        signal: AbortSignal.timeout(deps.timeoutMs ?? POTD_TIMEOUT_MS),
      });
    } catch {
      return keep();
    }
    if (response.status === 404) return put(key, null, now());
    if (response.status === 200) {
      const value = parse(await response.json().catch(() => null));
      if (value) return put(key, value, now());
    } else {
      await response.body?.cancel().catch(() => {});
    }
    const retryAfter = Number(response.headers.get("Retry-After"));
    keep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.max(POTD_FRESH_MS, Math.min(retryAfter * 1000, RETRY_AFTER_MAX_MS)) : POTD_FRESH_MS);
  }

  async function read<T>(day: string, path: string, query: URLSearchParams, parse: (body: unknown) => T | null): Promise<GalleryResult<T>> {
    const base = deps.baseUrl();
    if (!base) return { state: "unavailable" };
    const text = query.toString();
    const key = `${day}\n${path}?${text.replace(/(^|&)timeZone=[^&]*/, "")}`;
    const url = `${base.replace(/\/+$/, "")}/v1/public/plane-of-the-day${path}?${text}`;
    const before = cache.get(key);
    if (now() >= (before?.checkAt ?? 0)) {
      if (!inFlight.has(key)) inFlight.set(key, refresh(key, url, parse).finally(() => inFlight.delete(key)));
      // A usable copy is served at once and refreshed in the background (stale-while-revalidate).
      if (before && now() - before.okAt < POTD_STALE_MS) inFlight.get(key)!.catch(() => {});
      else await inFlight.get(key);
    }
    const entry = cache.get(key);
    if (!entry || now() - entry.okAt >= POTD_STALE_MS) return { state: "unavailable" };
    return entry.value === null ? { state: "not_found" } : { state: "ok", value: entry.value as T };
  }

  return {
    /** `params` comes from `buildArchiveSearch`. `day` is the viewer's day in `timeZone`. */
    archive: (timeZone: string, day: string, params: Record<string, string> = {}) =>
      read(day, "/archive", new URLSearchParams({ ...params, timeZone }), parsePlaneOfTheDayArchive),
    /** An id that isn't `ed-<n>` is not found without asking the backend. */
    byId: async (id: string, timeZone: string, day: string): Promise<GalleryResult<PotdFeature>> =>
      FEATURE_ID.test(id) ? read(day, `/${id}`, new URLSearchParams({ timeZone }), parseFeature) : { state: "not_found" },
  };
}

export type PotdDeps = {
  /** The backend base URL (`GAME_API_BASE_URL`); undefined or "" = not connected. */
  baseUrl: () => string | undefined;
  fetch?: typeof fetch;
  now?: () => number;
  timeoutMs?: number;
  /** The visitor's IP, forwarded so the backend's per-IP limit counts each visitor (lib/visitor-ip.ts). */
  clientIp?: () => Promise<string | undefined>;
};

type Entry = {
  copy: { day: string; features: PotdFeature[]; okAt: number } | null;
  nextCheckAt: number;
  inFlight: Promise<void> | null;
};

export function createPlaneOfTheDayCache(deps: PotdDeps) {
  const now = deps.now ?? Date.now;
  const entries = new Map<string, Entry>();

  function entryFor(day: string): Entry {
    let entry = entries.get(day);
    if (!entry) {
      entry = { copy: null, nextCheckAt: 0, inFlight: null };
      entries.set(day, entry);
      // Only a few days are ever live (the viewers' zones span at most three); drop the oldest keys.
      while (entries.size > MAX_DAYS) entries.delete([...entries.keys()].sort()[0]);
    }
    return entry;
  }

  async function refresh(entry: Entry, baseUrl: string, timeZone: string): Promise<void> {
    const fetchImpl = deps.fetch ?? fetch;
    const url = `${baseUrl.replace(/\/+$/, "")}/v1/public/plane-of-the-day?timeZone=${encodeURIComponent(timeZone)}`;
    let response: Response;
    try {
      response = await fetchImpl(url, {
        headers: publicReadHeaders(await deps.clientIp?.()),
        redirect: "manual",
        signal: AbortSignal.timeout(deps.timeoutMs ?? POTD_TIMEOUT_MS),
      });
    } catch {
      entry.nextCheckAt = now() + POTD_FRESH_MS;
      return;
    }
    if (response.status === 200) {
      const parsed = parsePlaneOfTheDay(await response.json().catch(() => null));
      if (parsed) {
        entry.copy = { ...parsed, okAt: now() };
        entry.nextCheckAt = now() + POTD_FRESH_MS;
        return;
      }
    } else {
      await response.body?.cancel().catch(() => {});
    }
    // 429, 5xx, an unexpected status or a malformed body: keep the last good copy and wait before asking again.
    const retryAfter = Number(response.headers.get("Retry-After"));
    const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, RETRY_AFTER_MAX_MS) : 0;
    entry.nextCheckAt = now() + Math.max(POTD_FRESH_MS, wait);
  }

  /** The newest good copy kept for an earlier day: its features are all due on or before this day too. */
  function earlierCopy(day: string) {
    const earlier = [...entries.keys()].filter((key) => key < day && entries.get(key)?.copy).sort();
    return earlier.length ? entries.get(earlier[earlier.length - 1])!.copy : null;
  }

  function view(entry: Entry, day: string): PotdResult {
    // A new day the backend hasn't answered yet (it is down, or answered 429) falls back to yesterday's copy.
    const copy = entry.copy ?? earlierCopy(day);
    if (!copy || now() - copy.okAt >= POTD_STALE_MS) return { state: "unavailable" };
    const at = now();
    // Links are checked when served: a stale copy past a link's expiry shows no image, never a dead one.
    // Always labelled with the viewer's day (the key), and nothing dated after it: near midnight the backend's
    // clock may already be on the next day, and its feature must not reach viewers still on this one.
    const features = copy.features.filter((f) => f.date <= day).map((f) =>
      f.image.expiresAt && Date.parse(f.image.expiresAt) <= at
        ? { ...f, image: { ...f.image, url: null, expiresAt: null } }
        : f,
    );
    return { state: "ok", day, features };
  }

  /**
   * `day` is the viewer's day the caller computed from `timeZone` (the cache key); `timeZone` must already be
   * checked against `TIME_ZONE` and `Intl`. The answer is always labelled `day`, with features dated after it left out.
   */
  return async function getPlaneOfTheDay(timeZone: string, day: string): Promise<PotdResult> {
    const baseUrl = deps.baseUrl();
    if (!baseUrl) return { state: "unavailable" };
    const entry = entryFor(day);
    if (now() >= entry.nextCheckAt) {
      entry.inFlight ??= refresh(entry, baseUrl, timeZone).finally(() => {
        entry.inFlight = null;
      });
      if (entry.copy && now() - entry.copy.okAt < POTD_STALE_MS) entry.inFlight.catch(() => {});
      else await entry.inFlight;
    }
    return view(entry, day);
  };
}
