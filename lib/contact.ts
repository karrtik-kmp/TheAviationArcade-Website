/**
 * The contact form (`POST /v1/public/contact`, contract 0.44.0): validation as the contract states it, the backend
 * call and the answer mapping. The website sends no mail and holds no mail credentials; it never logs or echoes a
 * backend error text. Relative imports only (unit-tested with node --test).
 */
import { publicReadHeaders } from "./visitor-ip.ts";

export const CONTACT_CATEGORIES = [
  ["general", "General"],
  ["support", "Support"],
  ["partnership", "Partnership"],
] as const;
export const CONTACT_FIELDS = ["name", "email", "subject", "category", "message"] as const;
export type ContactField = (typeof CONTACT_FIELDS)[number];
export type ContactValues = Record<ContactField | "website", string>;
export type ContactBody = ContactValues;

export const CONTACT_TIMEOUT_MS = 10_000;
const cp = (s: string) => [...s].length;
const oneLine = /^[^\r\n]*$/;

/** Trims and checks the five fields. `website` (honeypot) is passed through untouched for the backend to judge. */
export function validateContact(input: Record<string, unknown>): { values: ContactValues; errors: Partial<Record<ContactField, string>> } {
  const get = (k: string) => (typeof input[k] === "string" ? (input[k] as string) : "");
  const values: ContactValues = {
    name: get("name").trim(),
    email: get("email").trim(),
    subject: get("subject").trim(),
    category: get("category"),
    message: get("message").trim(),
    website: get("website"),
  };
  const errors: Partial<Record<ContactField, string>> = {};
  const range = (f: "name" | "subject" | "message", min: number, max: number, label: string) => {
    const n = cp(values[f]);
    if (n < min) errors[f] = min > 1 ? `${label} must be at least ${min} characters.` : `Enter ${label.toLowerCase()}.`;
    else if (n > max) errors[f] = `${label} must be at most ${max} characters.`;
    else if (f !== "message" && !oneLine.test(values[f])) errors[f] = `${label} must be a single line.`;
  };
  range("name", 1, 100, "Name");
  range("subject", 1, 150, "Subject");
  range("message", 10, 3000, "Message");
  if (!/^[\x21-\x7e]{3,254}$/.test(values.email) || !values.email.includes("@")) errors.email = "Enter a valid email address.";
  if (!CONTACT_CATEGORIES.some(([id]) => id === values.category)) errors.category = "Choose a category.";
  return { values, errors };
}

export const CONTACT_FAILED = "We couldn't send your message. Please try again.";
export const CONTACT_UNAVAILABLE = "The contact form isn't available right now.";

export type ContactOutcome =
  | { kind: "sent" }
  | { kind: "invalid"; fields: ContactField[]; general: boolean }
  | { kind: "rate"; minutes?: number }
  | { kind: "failed" };

/** Whole minutes (rounded up, at least 1) from a `Retry-After` in seconds; undefined when absent or unusable. */
export function retryMinutes(header: string | null): number | undefined {
  const s = Number(header);
  return header && Number.isFinite(s) && s > 0 ? Math.max(1, Math.ceil(s / 60)) : undefined;
}

/** Posts the message to the backend, anonymously, with the visitor's IP forwarded. Never throws. */
export async function sendContact(
  body: ContactBody,
  deps: { baseUrl: string; ip?: string; fetch?: typeof fetch; timeoutMs?: number },
): Promise<ContactOutcome> {
  let response: Response;
  try {
    response = await (deps.fetch ?? fetch)(`${deps.baseUrl.replace(/\/+$/, "")}/v1/public/contact`, {
      method: "POST",
      headers: publicReadHeaders(deps.ip, { "Content-Type": "application/json" }),
      body: JSON.stringify(body),
      redirect: "manual",
      signal: AbortSignal.timeout(deps.timeoutMs ?? CONTACT_TIMEOUT_MS),
    });
  } catch {
    return { kind: "failed" };
  }
  if (response.status === 201 || response.status === 202) return { kind: "sent" };
  if (response.status === 429) return { kind: "rate", minutes: retryMinutes(response.headers.get("Retry-After")) };
  if (response.status === 422) {
    const json = (await response.json().catch(() => null)) as { fields?: unknown } | null;
    const names = Array.isArray(json?.fields) ? json.fields.filter((f): f is string => typeof f === "string") : [];
    const fields = CONTACT_FIELDS.filter((f) => names.includes(f));
    // Unknown names (`body`, `website`, anything new) can't be pinned to a field: show the generic message.
    return { kind: "invalid", fields, general: names.length === 0 || names.some((n) => !(CONTACT_FIELDS as readonly string[]).includes(n)) };
  }
  return { kind: "failed" };
}
