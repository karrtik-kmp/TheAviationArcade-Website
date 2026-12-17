/**
 * Backend media routes (MEDIA_PLAN.md, openapi 0.30.0). Photographers and staff upload photos,
 * fill in licences and read their items through the game backend with their own Firebase ID
 * token; admins publish and withdraw on the Admin (its own repo). Only with `ROLES_SOURCE=backend`: on a mock deployment every
 * route is 404 MEDIA_UNAVAILABLE and no backend call is made. The backend authorises every call
 * again. Backend answers are checked against the contract and passed on; a failure is mapped to a
 * website code, never retried. Zod issues, inputs and URLs are never logged or echoed.
 * Relative imports only, so this loads under `node --test`.
 */
import { HttpError, respond } from "../errors.ts";
import { BackendError, BackendNotConnected } from "./backend.ts";
import {
  MEDIA_V2_STATEMENT,
  decodeSubmissionHeader,
  mediaDetailSchema,
  mediaReviewDecisions,
  mediaEditRequestSchema,
  mediaErrorCodes as codes,
  mediaIdPattern,
  mediaIdempotencyKeyPattern,
  mediaItemSchema,
  mediaListSchema,
  mediaRightsRequestSchema,
  mediaStates,
  type MediaContentType,
  type MediaUploadStatement,
} from "./media.ts";
import { MEDIA_MAX_BYTES } from "../media-form.ts";
import { route, type RouteContext } from "./router.ts";
import type { ZodType } from "zod";

type Ctx = RouteContext<"member">;
type Who = "photographer" | "staff";

const MAX_BYTES = MEDIA_MAX_BYTES;
const MAX_CONCURRENT_UPLOADS = 8;
let uploadsInFlight = 0; // shortcut: per process, not shared across workers; move to a shared limiter if we scale out
const MAX_JSON_BYTES = 16384;
const UPLOAD_TIMEOUT_MS = 30000;
const PAGE_LIMIT = "50";
const ownerOnlyVersions = "Only the photographer who owns this photo can add versions.";
const ownerOnlyRights = "Only the photographer who owns this photo can state its rights.";

/** In order: mock deployment, no backend, roles unreadable, then the role itself. */
function gate(ctx: Ctx, who: Who) {
  const { roles } = ctx.principal;
  if (roles.status === "ok" && roles.source === "mock")
    throw new HttpError(404, "Photo uploads are not available on this website yet.", codes.MEDIA_UNAVAILABLE);
  if (roles.status === "not-connected")
    throw new HttpError(503, "Photo uploads need the game backend, which is not connected to this website.", codes.BACKEND_NOT_CONNECTED);
  if (roles.status === "unavailable")
    throw new HttpError(503, "Your access could not be checked because the game backend is unavailable. Please try again.", codes.ROLES_UNAVAILABLE);
  if (who === "staff") {
    if (!ctx.principal.staff) throw new HttpError(403, "This is available to admins only.", codes.FORBIDDEN);
  } else if (!ctx.principal.photographer && !ctx.principal.staff)
    throw new HttpError(403, "Photo uploads need a signed-in account with a verified email address.", codes.PHOTOGRAPHER_REQUIRED);
}

/** Maps a backend failure to what the website says. */
function backendFailure(error: unknown, who: Who, ownerOnly?: string): never {
  if (error instanceof BackendNotConnected)
    throw new HttpError(503, "Photo uploads need the game backend, which is not connected to this website.", codes.BACKEND_NOT_CONNECTED);
  if (error instanceof BackendError) {
    const { status, code } = error;
    const unavailable = () =>
      new HttpError(503, "The game backend is unavailable. Please try again.", codes.BACKEND_UNAVAILABLE);
    if (status === 400) throw new HttpError(400, "The game backend rejected this request.", codes.INVALID_REQUEST);
    if (status === 401) throw new HttpError(401, "Your sign-in has expired. Sign in again.", codes.SIGNED_OUT);
    // Owner-only calls (new versions, rights): an admin who is not the owner is refused with 403;
    // a photographer who is not the owner gets 404 above. The backend uses the same `forbidden` code
    // for a lapsed role, so that case is misreported as "not the owner" here; it still fails closed.
    if (status === 403 && ownerOnly) throw new HttpError(403, ownerOnly, codes.FORBIDDEN);
    if (status === 403)
      throw who === "staff"
        ? new HttpError(403, "The game backend refused this. It needs an active admin role and a verified email.", codes.FORBIDDEN)
        : new HttpError(403, "The game backend refused this. Photos can be sent only from an account with a verified email address that isn't blocked.", codes.PHOTOGRAPHER_REQUIRED);
    if (status === 404) throw new HttpError(404, "That photo was not found.", codes.NOT_FOUND);
    if (status === 409) {
      if (code === "nothing_to_publish")
        throw new HttpError(409, "The latest version is already published.", codes.NOTHING_TO_PUBLISH);
      if (code === "rights_already_stated")
        throw new HttpError(409, "The rights for this photo have already been stated.", codes.RIGHTS_ALREADY_STATED);
      // The reason is never in the message: the photo's `review` carries it.
      if (code === "media_declined")
        throw new HttpError(409, "This photo was declined, so it can't be changed. Only your name and Instagram details can be removed.", codes.MEDIA_DECLINED);
      // NFR-07 (API 0.66.0): a deleted account's photo is view-only. shortcut: the message match covers a pre-0.66.0
      // backend (version_conflict + "deleted account"); drop it once dev runs 0.66.0.
      if (code === "account_deleted" || (code === "version_conflict" && /deleted account/i.test(error.detail)))
        throw new HttpError(409, "This photo belongs to a deleted account, so it can't be changed.", codes.MEDIA_ACCOUNT_DELETED);
      throw new HttpError(409, "Someone changed this photo first. Reload it and try again.", codes.VERSION_CONFLICT);
    }
    if (status === 413) throw new HttpError(413, "Keep each photo under 5 MB.", codes.TOO_LARGE);
    if (status === 415) throw new HttpError(415, "Choose a JPEG or PNG photo.", codes.UNSUPPORTED_TYPE);
    if (status === 422) {
      if (code === "media_invalid")
        throw new HttpError(422, "The photo could not be accepted. Choose a JPEG or PNG no larger than 4096 pixels on a side.", codes.MEDIA_INVALID);
      if (code === "idempotency_key_reused")
        throw new HttpError(422, "This upload key was already used for a different photo. Try the upload again.", codes.IDEMPOTENCY_KEY_REUSED);
      if (code === "content_invalid")
        throw new HttpError(422, "This version can't be published yet. It needs a licence name, a credit where one is required, and a rights statement.", codes.LICENCE_INCOMPLETE);
      throw new HttpError(502, "The game backend answered off its contract.", codes.BACKEND_CONTRACT);
    }
    if (status === 429 && code === "submission_limit")
      throw new HttpError(
        429,
        "You've reached the limit of photos waiting for review. You can send more once the team has reviewed some of them.",
        codes.SUBMISSION_LIMIT,
      );
    if (status === 429)
      throw new HttpError(429, "Too many requests. Wait a moment and try again.", codes.RATE_LIMITED, undefined, error.retryAfter === undefined ? undefined : Math.ceil(error.retryAfter));
    if (status === 503 && code === "storage_unavailable")
      throw new HttpError(503, "Photo storage is unavailable. Please try again.", codes.STORAGE_UNAVAILABLE, undefined, error.retryAfter === undefined ? undefined : Math.ceil(error.retryAfter));
    throw unavailable();
  }
  throw error;
}

async function viaBackend<T>(schema: ZodType<T>, who: Who, run: () => Promise<unknown>, ownerOnly?: string): Promise<T> {
  let answer: unknown;
  try {
    answer = await run();
  } catch (error) {
    backendFailure(error, who, ownerOnly);
  }
  const parsed = schema.safeParse(answer);
  if (!parsed.success) throw new HttpError(502, "The game backend answered off its contract.", codes.BACKEND_CONTRACT);
  return parsed.data;
}

function mediaId(ctx: Ctx) {
  const { id } = ctx.params;
  if (!mediaIdPattern.test(id)) throw new HttpError(404, "That photo was not found.", codes.NOT_FOUND);
  return id;
}

const invalid = (message: string) => new HttpError(400, message, codes.INVALID_REQUEST);
const tooLarge = () => new HttpError(413, "Keep each photo under 5 MB.", codes.TOO_LARGE);

/**
 * Reads the body, cancelling as soon as it passes `limit`; a lying Content-Length cannot get past this.
 * With a valid declared length the body goes into one buffer of that size (more bytes is 413, fewer is 400).
 */
async function readCounted(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const declared = request.headers.get("content-length")?.trim();
  const exact = declared !== undefined && /^[0-9]{1,15}$/.test(declared) ? Number(declared) : undefined;
  const chunks: Uint8Array[] = [];
  const buffer = exact === undefined ? undefined : new Uint8Array(Math.min(exact, limit));
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit || (exact !== undefined && total > exact)) {
      await reader.cancel();
      throw tooLarge();
    }
    if (buffer) buffer.set(value, total - value.byteLength);
    else chunks.push(value);
  }
  if (buffer) {
    if (total !== exact) throw invalid("The upload was cut short. Try again.");
    return buffer;
  }
  const joined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    joined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return joined;
}

/** A declared length over the limit is refused before the body is read. */
function checkDeclaredLength(request: Request, limit: number) {
  const declared = request.headers.get("content-length");
  if (declared !== null && /^[0-9]{1,15}$/.test(declared.trim()) && Number(declared) > limit) throw tooLarge();
}

async function jsonBody(ctx: Ctx): Promise<unknown> {
  checkDeclaredLength(ctx.request, MAX_JSON_BYTES);
  const bytes = await readCounted(ctx.request, MAX_JSON_BYTES);
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw invalid("A JSON body is required.");
  }
}

function idempotencyKey(request: Request) {
  const key = request.headers.get("Idempotency-Key");
  if (!key || !mediaIdempotencyKeyPattern.test(key)) throw invalid("The upload needs a valid retry key.");
  return key;
}

/** `X-Rights-Statement`: the browser's consent to rights wording v1 or the v2 agreement. Missing or anything else is 400. */
function rightsStatement(request: Request): MediaUploadStatement {
  const value = request.headers.get("X-Rights-Statement");
  if (value === "v1_own" || value === "v1_authorised" || value === MEDIA_V2_STATEMENT) return value;
  throw invalid("State who holds the rights to this photo.");
}

/**
 * `X-Submission`: required with v2 and refused with v1, as the backend does. Checked here so a malformed one
 * never reaches the backend, then passed on exactly as sent (the backend's replay check compares it). Never
 * logged or echoed: it holds the photographer's name.
 */
function submissionHeader(request: Request, statement: MediaUploadStatement): string | undefined {
  const value = request.headers.get("X-Submission");
  if (statement !== MEDIA_V2_STATEMENT) {
    if (value !== null) throw invalid("These photo details go with the photo submission agreement only.");
    return undefined;
  }
  if (value === null || !decodeSubmissionHeader(value)) throw invalid("Check your name, the photo title and the credit, and try again.");
  return value;
}

function imageType(request: Request): MediaContentType {
  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (type === "image/jpeg" || type === "image/png") return type;
  throw new HttpError(415, "Choose a JPEG or PNG photo.", codes.UNSUPPORTED_TYPE);
}

/** Key, rights statement, type and declared length first, then the counted body; an empty body is 400. */
async function uploadInput(request: Request) {
  const key = idempotencyKey(request);
  const statement = rightsStatement(request);
  const submission = submissionHeader(request, statement);
  const contentType = imageType(request);
  checkDeclaredLength(request, MAX_BYTES);
  const bytes = await readCounted(request, MAX_BYTES);
  if (!bytes.byteLength) throw invalid("Choose a photo to upload.");
  return { key, statement, submission, contentType, bytes };
}

/** Query parameters: only the allowed names, each at most once. */
function query(ctx: Ctx, allowed: string[]) {
  const params = new URL(ctx.request.url).searchParams;
  for (const name of new Set(params.keys())) {
    if (!allowed.includes(name)) throw invalid("That request has a parameter this website does not accept.");
    if (params.getAll(name).length > 1) throw invalid("A parameter was repeated.");
  }
  return params;
}

// eslint-disable-next-line no-control-regex
const controlCharacter = /[\u0000-\u001f\u007f]/;

async function list(ctx: Ctx) {
  gate(ctx, "photographer");
  const params = query(ctx, ["state", "pending", "review", "cursor"]);
  const out = new URLSearchParams();
  const state = params.get("state");
  const pending = params.get("pending");
  const review = params.get("review");
  const cursor = params.get("cursor");
  if (state !== null) {
    if (!(mediaStates as readonly string[]).includes(state)) throw invalid("Unknown photo state.");
    out.set("state", state);
  }
  if (pending !== null) {
    if (pending !== "true") throw invalid("Unknown filter.");
    if (state !== null && state !== "published") throw invalid("Changes waiting only applies to published photos.");
    out.set("pending", "true");
  }
  if (review !== null) {
    if (review !== "none" && !(mediaReviewDecisions as readonly string[]).includes(review)) throw invalid("Unknown review filter.");
    out.set("review", review);
  }
  if (cursor !== null) {
    if (cursor.length < 1 || cursor.length > 100 || controlCharacter.test(cursor)) throw invalid("That page marker is not valid.");
    out.set("cursor", cursor);
  }
  out.set("limit", PAGE_LIMIT);
  return respond(
    await viaBackend(mediaListSchema, "photographer", () =>
      ctx.backend(ctx.principal.bearer).getJson(`/v1/admin/media?${out}`),
    ),
  );
}

/** At most MAX_CONCURRENT_UPLOADS bodies are held in memory at once; the rest are told to retry. */
async function upload(ctx: Ctx, versionOf?: string) {
  gate(ctx, "photographer");
  if (uploadsInFlight >= MAX_CONCURRENT_UPLOADS)
    throw new HttpError(503, "Photo uploads are busy. Please try again in a moment.", "UPLOADS_BUSY", undefined, 5);
  uploadsInFlight++;
  try {
    return await uploadSlot(ctx, versionOf);
  } finally {
    uploadsInFlight--;
  }
}

async function uploadSlot(ctx: Ctx, versionOf?: string) {
  let path = "/v1/admin/media";
  if (versionOf) {
    const params = query(ctx, ["revision"]);
    const revision = params.get("revision") ?? "";
    if (!/^[1-9][0-9]{0,9}$/.test(revision) || Number(revision) > 2147483647) throw invalid("The photo's revision is required.");
    path = `/v1/admin/media/${versionOf}/versions?revision=${revision}`;
  } else query(ctx, []);
  const { key, statement, submission, contentType, bytes } = await uploadInput(ctx.request);
  let answer: { status: number; body: unknown };
  try {
    answer = await ctx
      .backend(ctx.principal.bearer)
      .sendWithStatus("POST", path, bytes, contentType, {
        idempotencyKey: key,
        rightsStatement: statement,
        ...(submission === undefined ? {} : { submission }),
        timeoutMs: UPLOAD_TIMEOUT_MS,
      });
  } catch (error) {
    // 0.66.0: a new photo is 404 only when this account owns photos of a deleted account (NFR-07).
    if (!versionOf && error instanceof BackendError && error.status === 404)
      throw new HttpError(404, "This account can't upload photos: it was deleted. Sign out and sign in with an active account.", codes.MEDIA_ACCOUNT_DELETED);
    // New versions are owner only: an admin who is not the owner gets 403, a photographer 404.
    backendFailure(error, "photographer", versionOf && ctx.principal.staff ? ownerOnlyVersions : undefined);
  }
  const parsed = mediaItemSchema.safeParse(answer.body);
  if (!parsed.success || (answer.status !== 200 && answer.status !== 201))
    throw new HttpError(502, "The game backend answered off its contract.", codes.BACKEND_CONTRACT);
  return respond(parsed.data, answer.status);
}

async function detail(ctx: Ctx) {
  gate(ctx, "photographer");
  const id = mediaId(ctx);
  query(ctx, []);
  return respond(
    await viaBackend(mediaDetailSchema, "photographer", () =>
      ctx.backend(ctx.principal.bearer).getJson(`/v1/admin/media/${id}`),
    ),
  );
}

async function edit(ctx: Ctx) {
  gate(ctx, "photographer");
  const id = mediaId(ctx);
  query(ctx, []);
  const parsed = mediaEditRequestSchema.safeParse(await jsonBody(ctx));
  if (!parsed.success) throw invalid("Check the photo details and try again.");
  // creditRequired is a staff decision; the backend enforces it too (0.17.0).
  if (!ctx.principal.staff && parsed.data.licence && "creditRequired" in parsed.data.licence)
    throw new HttpError(403, "Only the team can change whether a credit is required.", codes.CREDIT_POLICY_STAFF_ONLY);
  return respond(
    await viaBackend(mediaItemSchema, "photographer", () =>
      ctx.backend(ctx.principal.bearer).send("PATCH", `/v1/admin/media/${id}`, parsed.data),
    ),
  );
}

/**
 * State the rights for a draft: v1 for one that has none (an import, or from before statements), or accept the
 * v2 agreement for one that holds no v2 yet (a v1 photo moves to v2 as a new draft). The backend enforces the owner.
 */
async function stateRights(ctx: Ctx) {
  gate(ctx, "photographer");
  const id = mediaId(ctx);
  query(ctx, []);
  const parsed = mediaRightsRequestSchema.safeParse(await jsonBody(ctx));
  if (!parsed.success) throw invalid("Check the confirmations and your photo details, and try again.");
  return respond(
    await viaBackend(
      mediaItemSchema,
      "photographer",
      () => ctx.backend(ctx.principal.bearer).send("PUT", `/v1/admin/media/${id}/rights`, parsed.data),
      ctx.principal.staff ? ownerOnlyRights : undefined,
    ),
  );
}

export const mediaRoutes = [
  route({ method: "GET", path: "media", audience: "member", run: list }),
  route({ method: "POST", path: "media", audience: "member", mutation: true, run: (ctx) => upload(ctx) }),
  route({ method: "GET", path: "media/:id", audience: "member", run: detail }),
  route({ method: "PATCH", path: "media/:id", audience: "member", mutation: true, run: edit }),
  route({
    method: "POST",
    path: "media/:id/versions",
    audience: "member",
    mutation: true,
    run: (ctx) => {
      gate(ctx, "photographer");
      return upload(ctx, mediaId(ctx));
    },
  }),
  route({ method: "PUT", path: "media/:id/rights", audience: "member", mutation: true, run: stateRights }),
];
