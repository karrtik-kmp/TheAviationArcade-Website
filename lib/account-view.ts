/**
 * The signed-in account for the UI, in one server-owned shape (the `/user/me` + `response_model` pattern): the same
 * builder serves `GET /api/account` and renders `/account`. The server checks what it sends; clients import only the
 * type. Relative imports only.
 */
import { z } from "zod";
import type { BackendClient } from "./request/backend.ts";
import type { MemberPrincipal, RequestPrincipal } from "./request/principal.ts";
import { entitlementsSchema, readPass } from "./entitlements.ts";
import { forumMember, standingSchema } from "./forum.ts";

export const accountSections = ["pass", "forum"] as const;
export type AccountSection = (typeof accountSections)[number];

/** A section answers on its own: `hidden` when there is nothing to show (a guest, no backend configured). */
const section = <T extends z.ZodTypeAny>(data: T) =>
  z.union([
    z.object({ status: z.literal("ok"), data }).strict(),
    z.object({ status: z.enum(["unavailable", "hidden"]) }).strict(),
  ]);

/** Only these two Pass fields reach the browser: never the commerce token or the product id. */
export const passSchema = entitlementsSchema.pick({ firstClassPass: true, firstClassUntil: true }).strict();
const passSection = section(passSchema);
const forumSection = section(standingSchema);

export const accountViewSchema = z
  .object({
    user: z.object({ displayName: z.string(), emailVerified: z.boolean() }).strict().nullable(),
    isStaff: z.boolean(),
    /** A change detector for this Site's UI, never a credential. */
    sessionKey: z.string().nullable(),
    pass: passSection.optional(),
    forum: forumSection.optional(),
  })
  .strict();
export type AccountView = z.infer<typeof accountViewSchema>;
export type AccountPassSection = NonNullable<AccountView["pass"]>;
export type AccountForumSection = NonNullable<AccountView["forum"]>;

/** `include=pass,forum` → the sections; null for anything else, including an unknown or repeated name. */
export function parseInclude(raw: string | null): AccountSection[] | null {
  if (!raw) return [];
  const names = raw.split(",");
  const known = (name: string): name is AccountSection => (accountSections as readonly string[]).includes(name);
  return names.every(known) && new Set(names).size === names.length ? names : null;
}

const unavailable = { status: "unavailable" } as const;
const hidden = { status: "hidden" } as const;

async function readPassSection(client: BackendClient): Promise<unknown> {
  try {
    const state = await readPass(client);
    return state.kind === "pass" ? { status: "ok", data: state.pass } : state.kind === "not-connected" ? hidden : unavailable;
  } catch {
    return unavailable;
  }
}

async function readForumSection(client: BackendClient): Promise<unknown> {
  const result = await forumMember.standing(client);
  return result.ok ? { status: "ok", data: result.data } : unavailable;
}

/**
 * The account view for an already-verified principal (resolve it with `currentPrincipal()`, so a request verifies once).
 * `clientFor` gives the member's backend client, or null when no backend is configured. Each included section is read
 * in parallel and fails on its own; a section whose answer is off the schema becomes `unavailable`.
 */
export async function accountView(
  principal: RequestPrincipal,
  include: readonly AccountSection[],
  clientFor: (member: MemberPrincipal) => BackendClient | null,
): Promise<AccountView> {
  if (principal.kind === "guest") {
    return accountViewSchema.parse({
      user: null,
      isStaff: false,
      sessionKey: null,
      ...Object.fromEntries(include.map((name) => [name, hidden])),
    });
  }
  const client = clientFor(principal);
  const read = async (name: AccountSection) => {
    if (!client) return hidden;
    const answer = name === "pass" ? await readPassSection(client) : await readForumSection(client);
    const parsed = (name === "pass" ? passSection : forumSection).safeParse(answer);
    return parsed.success ? parsed.data : unavailable;
  };
  const sections = await Promise.all(include.map(async (name) => [name, await read(name)] as const));
  return accountViewSchema.parse({
    user: { displayName: principal.displayName, emailVerified: principal.emailVerified },
    isStaff: principal.staff,
    sessionKey: principal.sessionKey,
    ...Object.fromEntries(sections),
  });
}

/**
 * Which server-rendered section to show for the account the browser confirmed. No view (sign-in could not be checked)
 * shows `unavailable`; a view for another account shows nothing yet (undefined, "Checking…") and asks for a refresh.
 */
export function fencedSection<K extends AccountSection>(
  view: AccountView | null,
  sessionKey: string | null,
  name: K,
): { section: AccountView[K] | typeof unavailable; refresh: boolean } {
  if (view === null) return { section: unavailable, refresh: false };
  if (view.sessionKey !== sessionKey) return { section: undefined, refresh: true };
  return { section: view[name], refresh: false };
}
