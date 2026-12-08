"use server";
import { CONTACT_FAILED, CONTACT_UNAVAILABLE, sendContact, validateContact, type ContactField, type ContactValues } from "@/lib/contact";
import { setting } from "@/lib/settings";
import { currentVisitorIp } from "@/lib/visitor-ip-server";

/** For a backend 422 (names only): each field's rule, since our own check already passed. */
const RULES: Record<ContactField, string> = {
  name: "Check your name: one line, up to 100 characters.",
  email: "Check your email address.",
  subject: "Check the subject: one line, up to 150 characters.",
  category: "Choose a category.",
  message: "Check your message: 10 to 3,000 characters.",
};

export type ContactState = {
  status: "idle" | "sent" | "error";
  values: ContactValues;
  errors: Partial<Record<ContactField, string>>;
  message?: string;
  /** Distinct per answer: the form remounts on it so every field, the select included, shows the answer's values. */
  at?: number;
};

/** The form action. Works without JS (progressive enhancement): the page re-renders with this state. Nothing is logged. */
export async function submitContact(previous: ContactState, formData: FormData): Promise<ContactState> {
  return { ...(await answer(formData)), at: (previous.at ?? 0) + 1 };
}

async function answer(formData: FormData): Promise<ContactState> {
  const { values, errors } = validateContact(Object.fromEntries(formData));
  if (Object.keys(errors).length > 0) return { status: "error", values, errors };
  const baseUrl = setting("GAME_API_BASE_URL");
  if (!baseUrl) return { status: "error", values, errors: {}, message: CONTACT_UNAVAILABLE };
  const outcome = await sendContact(values, { baseUrl, ip: await currentVisitorIp() });
  if (outcome.kind === "sent") return { status: "sent", values: { ...values, message: "" }, errors: {} };
  if (outcome.kind === "rate")
    return {
      status: "error",
      values,
      errors: {},
      message: `Too many messages. Please try again${outcome.minutes ? ` in ${outcome.minutes} ${outcome.minutes === 1 ? "minute" : "minutes"}` : " later"}.`,
    };
  if (outcome.kind === "invalid") {
    const fieldErrors: Partial<Record<ContactField, string>> = {};
    for (const f of outcome.fields) fieldErrors[f] = RULES[f];
    return { status: "error", values, errors: fieldErrors, message: outcome.general ? CONTACT_FAILED : undefined };
  }
  return { status: "error", values, errors: {}, message: CONTACT_FAILED };
}
