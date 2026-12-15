/**
 * The community forum (contract 0.53.0, tag `forum`; Backend brief docs/briefs/forum-contract-0.53.0.md; plan
 * docs/COMMUNITY_FORUM_PLAN.md). Public reads are tokenless and cached in-process like lib/faq.ts: fresh for the
 * backend's own max-age, one request in flight per URL, ETag/304, the last good copy for a day on 429/5xx, a 404 kept
 * 30 s, and a body off the contract counts as a failure. Member calls take the member's BackendClient and are never
 * cached. Every schema is strict (`additionalProperties: false`). Relative imports only (unit-tested with node --test).
 */
import { z } from "zod";
import { BackendError, type BackendClient } from "./request/backend.ts";
import { publicReadHeaders } from "./visitor-ip.ts";
import { CALLSIGN_FORMAT, CALLSIGN_REQUIRED, REPORT_REASONS, type ReportReason } from "./forum-text.ts";

export * from "./forum-text.ts";

// ---- Schemas (openapi components, exactly) ----

const id = z.number().int().min(1);
const slug = z.string().min(3).max(60).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const time = z.string().datetime({ offset: true });
const cursor = z.string().min(1).max(512).regex(/^[A-Za-z0-9_-]+$/);
const blockedBy = z.enum(["closed", "demo", "email_not_verified", "callsign_required", "suspended", "banned"]).nullable();

const category = z
  .object({ id, slug, name: z.string(), position: z.number().int(), topicCount: z.number().int().min(0), lastActivityAt: time.nullable() })
  .strict();
export const categoryListSchema = z.object({ participationOpen: z.boolean(), categories: z.array(category) }).strict();
const topicFields = {
  id,
  slug,
  categorySlug: slug,
  title: z.string().max(120),
  locked: z.boolean(),
  commentCount: z.number().int().min(0),
  lastActivityAt: time,
  createdAt: time,
};
const topic = z.object(topicFields).strict();
export const topicPageSchema = z.object({ topics: z.array(topic).max(50), nextCursor: cursor.nullable() }).strict();
export const topicDetailSchema = z
  .object({ ...topicFields, body: z.string().max(20000), participationOpen: z.boolean() })
  .strict();
const comment = z
  .object({
    id,
    state: z.enum(["visible", "pending"]),
    body: z.string().max(2000),
    callsign: z.string(),
    publishedAt: time.nullable(),
    likeCount: z.number().int().min(0),
  })
  .strict();
const placeholder = z.object({ id, state: z.literal("removed"), publishedAt: time }).strict();
export const commentPageSchema = z
  .object({ comments: z.array(z.union([comment, placeholder])).max(50), nextCursor: cursor.nullable(), prevCursor: cursor.nullable() })
  .strict();
const appeal = z
  .object({
    id,
    target: z.enum(["sanction", "removal"]),
    targetId: id,
    status: z.enum(["open", "accepted", "rejected"]),
    createdAt: time,
    decidedAt: time.nullable(),
    decisionReason: z.string().nullable(),
  })
  .strict();
const sanction = z
  .object({ id, kind: z.enum(["suspension", "ban"]), reason: z.string(), startsAt: time, endsAt: time.nullable() })
  .strict();
export const standingSchema = z
  .object({
    participationOpen: z.boolean(),
    emailVerified: z.boolean(),
    callsign: z.string().nullable(),
    canParticipate: z.boolean(),
    blockedBy,
    commentsNeedApproval: z.boolean(),
    sanction: sanction.extend({ appeal: appeal.nullable() }).strict().nullable(),
    pendingComment: comment.nullable(),
    removedComments: z
      .array(
        z
          .object({ id, topicId: id, topicSlug: slug, categorySlug: slug, removedAt: time, reason: z.string(), appeal: appeal.nullable() })
          .strict(),
      )
      .max(20),
    appeals: z.array(appeal).max(20),
  })
  .strict();
export const viewerSchema = z
  .object({
    topicId: id,
    participationOpen: z.boolean(),
    canParticipate: z.boolean(),
    blockedBy,
    commentsNeedApproval: z.boolean(),
    pending: comment.nullable(),
    recent: z.array(comment),
    mine: z.array(id),
    liked: z.array(id),
    truncated: z.boolean(),
  })
  .strict();
const created = z.object({ comment }).strict();
const callsignClaim = z
  .object({ callsign: z.string().regex(/^[A-Z0-9]{3,16}$/), claimedAt: time, changed: z.boolean() })
  .strict();
const likeState = z.object({ liked: z.boolean(), likeCount: z.number().int().min(0) }).strict();
const reportReceipt = z
  .object({ id, commentId: id, reason: z.enum(REPORT_REASONS), note: z.string().nullable(), createdAt: time })
  .strict();
const errorExtra = z
  .object({
    reason: z.string(),
    sanction,
    rule: z.enum(["empty", "too_long", "bad_characters", "invalid_unicode"]),
    max: z.number().int().min(1),
    bucket: z.enum(["hour", "day"]),
    retryAfterSeconds: z.number().int().min(0),
  })
  .partial()
  .strict();

export type ForumCategory = z.infer<typeof category>;
export type ForumTopic = z.infer<typeof topic>;
export type ForumTopicDetail = z.infer<typeof topicDetailSchema>;
export type ForumComment = z.infer<typeof comment>;
export type ForumCommentPage = z.infer<typeof commentPageSchema>;
export type ForumStanding = z.infer<typeof standingSchema>;
export type ForumViewer = z.infer<typeof viewerSchema>;
export type ForumAppeal = z.infer<typeof appeal>;
export type ForumSanction = z.infer<typeof sanction>;
export type BlockedBy = z.infer<typeof blockedBy>;

// ---- Text rules (B-4): code points after NFC ----

export const isCursor = (value: unknown): value is string => cursor.safeParse(value).success;
export const isSlug = (value: unknown): value is string => slug.safeParse(value).success;
export const isForumId = (value: unknown): boolean => typeof value === "string" && /^[1-9][0-9]{0,15}$/.test(value);

// ---- Public reads ----

export type PublicResult<T> = { state: "ok"; data: T } | { state: "not_found" } | { state: "unavailable" };
export type ForumReaderDeps = {
  baseUrl: () => string | undefined;
  fetch?: typeof fetch;
  now?: () => number;
  timeoutMs?: number;
  clientIp?: () => Promise<string | undefined>;
};
type Entry = { body: unknown; etag: string | null; okAt: number } | { notFound: true };
type Slot = { entry: Entry | null; nextCheckAt: number; inFlight: Promise<void> | null; usedAt: number };

export const FORUM_STALE_MS = 24 * 60 * 60 * 1000;
const NOT_FOUND_MS = 30 * 1000;
const RETRY_AFTER_MAX_MS = 10 * 60 * 1000;
const MAX_SLOTS = 500;

export function createForumReader(deps: ForumReaderDeps) {
  const now = deps.now ?? Date.now;
  const slots = new Map<string, Slot>();

  async function refresh(base: string, path: string, slot: Slot, freshMs: number) {
    const known = slot.entry && "body" in slot.entry ? slot.entry : null;
    let response: Response;
    try {
      response = await (deps.fetch ?? fetch)(`${base}${path}`, {
        headers: publicReadHeaders(await deps.clientIp?.(), known?.etag ? { "If-None-Match": known.etag } : {}),
        redirect: "manual",
        signal: AbortSignal.timeout(deps.timeoutMs ?? 2500),
      });
    } catch {
      slot.nextCheckAt = now() + freshMs;
      return;
    }
    if (response.status !== 200) await response.body?.cancel().catch(() => {});
    if (response.status === 304 && known) {
      slot.entry = { ...known, okAt: now() };
      slot.nextCheckAt = now() + freshMs;
      return;
    }
    if (response.status === 404) {
      slot.entry = { notFound: true };
      slot.nextCheckAt = now() + NOT_FOUND_MS;
      return;
    }
    if (response.status === 200) {
      const body = await response.json().catch(() => undefined);
      if (body !== undefined) {
        slot.entry = { body, etag: response.headers.get("ETag"), okAt: now() };
        slot.nextCheckAt = now() + freshMs;
        return;
      }
    }
    const retry = Number(response.headers.get("Retry-After"));
    slot.nextCheckAt = now() + Math.max(freshMs, Number.isFinite(retry) && retry > 0 ? Math.min(retry * 1000, RETRY_AFTER_MAX_MS) : 0);
  }

  async function read<T>(path: string, schema: z.ZodType<T>, freshMs: number): Promise<PublicResult<T>> {
    const base = deps.baseUrl()?.trim().replace(/\/+$/, "");
    if (!base) return { state: "unavailable" };
    let slot = slots.get(path);
    if (!slot) {
      if (slots.size >= MAX_SLOTS) {
        // shortcut: evicts the least recently used URL by scanning; fine for a few hundred slots, swap for an LRU list if this grows.
        let oldest: [string, number] | null = null;
        for (const [key, value] of slots) if (!value.inFlight && (!oldest || value.usedAt < oldest[1])) oldest = [key, value.usedAt];
        if (oldest) slots.delete(oldest[0]);
      }
      slot = { entry: null, nextCheckAt: 0, inFlight: null, usedAt: 0 };
      slots.set(path, slot);
    }
    slot.usedAt = now();
    if (now() >= slot.nextCheckAt) {
      const current = slot;
      current.inFlight ??= refresh(base, path, current, freshMs).finally(() => (current.inFlight = null));
      await current.inFlight;
    }
    const entry = slot.entry;
    if (entry && "notFound" in entry) return { state: "not_found" };
    if (entry && now() - entry.okAt < FORUM_STALE_MS) {
      const parsed = schema.safeParse(entry.body);
      if (parsed.success) return { state: "ok", data: parsed.data };
    }
    return { state: "unavailable" };
  }

  const LIST_MS = 60 * 1000;
  const COMMENTS_MS = 30 * 1000;
  return {
    categories: () => read("/v1/public/forum/categories", categoryListSchema, LIST_MS),
    topics: (category: string, after?: string) =>
      read(`/v1/public/forum/categories/${category}/topics${after ? `?cursor=${after}` : ""}`, topicPageSchema, LIST_MS),
    topic: (category: string, topicSlug: string) =>
      read(`/v1/public/forum/categories/${category}/topics/${topicSlug}`, topicDetailSchema, LIST_MS),
    comments: (category: string, topicSlug: string, page: { after?: string; around?: string } = {}) =>
      read(
        `/v1/public/forum/categories/${category}/topics/${topicSlug}/comments${
          page.around ? `?around=${page.around}` : page.after ? `?cursor=${page.after}` : ""
        }`,
        commentPageSchema,
        COMMENTS_MS,
      ),
  };
}

// ---- Member calls (bearer; never cached) ----

/** A member call's answer: the parsed body, or the error mapped to words for the member. */
export type MemberResult<T> = { ok: true; data: T } | { ok: false; error: ForumFailure };
export type ForumFailure = {
  code: string;
  message: string;
  /** For `forum_suspended` / `forum_banned`: the sanction, to show its reason and end. */
  sanction?: ForumSanction;
};

/** Every failed member call is logged by name with its status and code (or the off-contract fields), never with ids, text or tokens. */
async function call<T>(label: string, run: () => Promise<unknown>, schema: z.ZodType<T>): Promise<MemberResult<T>> {
  try {
    const parsed = schema.safeParse(await run());
    if (parsed.success) return { ok: true, data: parsed.data };
    console.error(`[forum] ${label}: answer off the contract at`, parsed.error.issues.slice(0, 5).map((i) => i.path.join(".") || "(root)").join(", "));
    return { ok: false, error: failure(new BackendError(502, "bad_response")) };
  } catch (error) {
    console.error(`[forum] ${label} failed:`, error instanceof BackendError ? `${error.status} ${error.code}` : error instanceof Error ? error.name : "unknown");
    return { ok: false, error: failure(error) };
  }
}

export const forumMember = {
  standing: (client: BackendClient) => call("standing", () => client.getJson("/v1/me/forum/standing"), standingSchema),
  viewer: (client: BackendClient, topicId: number, commentIds: number[]) =>
    call("viewer", 
      () =>
        client.getJson(
          `/v1/me/forum/topics/${topicId}/viewer${commentIds.length ? `?commentIds=${commentIds.slice(0, 50).join(",")}` : ""}`,
        ),
      viewerSchema,
    ),
  post: (client: BackendClient, topicId: number, body: string) =>
    call("post", () => client.send("POST", `/v1/me/forum/topics/${topicId}/comments`, { body }), created),
  remove: (client: BackendClient, commentId: number) =>
    call("delete", async () => (await client.send("DELETE", `/v1/me/forum/comments/${commentId}`, undefined)) ?? {}, z.object({}).passthrough()),
  like: (client: BackendClient, commentId: number, liked: boolean) =>
    call("like", () => client.send(liked ? "PUT" : "DELETE", `/v1/me/forum/comments/${commentId}/like`, undefined), likeState),
  report: (client: BackendClient, commentId: number, reason: ReportReason, note: string) =>
    call("report", 
      () => client.send("POST", `/v1/me/forum/comments/${commentId}/reports`, note ? { reason, note } : { reason }),
      reportReceipt,
    ),
  appeal: (client: BackendClient, target: { sanctionId: number } | { commentId: number }, body: string) =>
    call("appeal", () => client.send("POST", "/v1/me/forum/appeals", { ...target, body }), appeal),
  /** Sign-in handshake first (idempotent; creates the backend's own player row once), then the claim. No website copy is kept. */
  claimCallsign: (client: BackendClient, value: string) =>
    call("claim", async () => {
      await client.send("PUT", "/v1/me", undefined);
      return client.send("POST", "/v1/callsigns/claim", { callsign: value });
    }, callsignClaim),
};

const minutes = (seconds: number) => Math.max(1, Math.ceil(seconds / 60));

/** Maps a failed member call to what the member reads. Never shows ids, principals or emails (client rule 9). */
export function failure(error: unknown): ForumFailure {
  if (!(error instanceof BackendError)) return { code: "unavailable", message: "The community is unavailable right now. Please try again soon." };
  const extra = errorExtra.safeParse(error.extra ?? {});
  const x = extra.success ? extra.data : {};
  const fail = (message: string): ForumFailure => ({ code: error.code, message, ...(x.sanction ? { sanction: x.sanction } : {}) });
  switch (error.code) {
    case "unauthorized":
      return fail("Your sign-in has expired. Sign in again to continue.");
    case "account_required":
      return fail("Sign in with an account to join the discussion.");
    case "forum_closed":
      return fail("Comments open soon. You can still read every topic.");
    case "forbidden":
      return fail("The demo account can read the community but can't post.");
    case "email_not_verified":
      return fail("Verify your email address to join the discussion.");
    case "callsign_required":
      return fail(CALLSIGN_REQUIRED);
    case "callsign_taken":
      return fail("That Callsign is taken. Try another one.");
    case "callsign_invalid":
      return fail(CALLSIGN_FORMAT);
    case "callsign_change_too_soon":
      return fail("You changed your Callsign recently. You can change it again later.");
    case "client_update_required":
    case "player_not_found":
      return fail("Choosing a Callsign is unavailable right now. Please try again soon.");
    case "forum_suspended":
      return fail("Your account is suspended from the community.");
    case "forum_banned":
      return fail("Your account is banned from the community.");
    case "topic_locked":
      return fail("This topic is locked. You can still read it.");
    case "comment_pending":
      return fail("Your earlier comment is still waiting for approval. You can post again once it's reviewed.");
    case "rate_limited": {
      const wait = minutes(x.retryAfterSeconds ?? error.retryAfter ?? 60);
      return fail(`Too many tries in a short time. Try again in ${wait} minute${wait === 1 ? "" : "s"}.`);
    }
    case "forum_text_invalid":
      return fail(
        x.rule === "too_long" && x.max
          ? `That's too long. Keep it to ${x.max.toLocaleString("en")} characters.`
          : x.rule === "empty"
            ? "Write something first."
            : "That text has characters we can't accept. Check it and try again.",
      );
    case "forum_state_conflict":
      return fail(CONFLICT[x.reason ?? ""] ?? "That can't be done any more. Reload the page.");
    case "not_found":
      return fail("That comment or topic is no longer available.");
    default:
      return fail("The community is unavailable right now. Please try again soon.");
  }
}


const CONFLICT: Record<string, string> = {
  own_comment: "You can't report your own comment.",
  already_appealed: "You've already appealed this. Each decision can be appealed once.",
  not_appealable: "This can't be appealed.",
  removed_cannot_delete: "This comment was removed by an admin, so it can't be deleted.",
  not_visible: "That comment is no longer shown.",
  not_active: "That is no longer in effect.",
};

/** Paragraphs on blank lines, single newlines kept: plain text only (client rule 1). */
export const paragraphs = (body: string) =>
  body
    .split(/\n{2,}/)
    .map((p) => p.split("\n"))
    .filter((lines) => lines.some((line) => line.trim()));
