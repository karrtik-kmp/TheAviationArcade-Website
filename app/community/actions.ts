"use server";
import { refresh } from "next/cache";
import { currentPrincipal } from "@/lib/access";
import {
  APPEAL_MAX,
  CALLSIGN_FORMAT,
  CALLSIGN_PATTERN,
  COMMENT_MAX,
  NOTE_MAX,
  REPORT_REASONS,
  forumMember,
  textLength,
  type ReportReason,
} from "@/lib/forum";
import { backendAs } from "@/lib/request/worker";

/** One shape for every forum form. `at` changes per answer so a form can remount (see app/contact/actions.ts). */
export type ForumFormState = {
  status: "idle" | "done" | "error";
  message?: string;
  /** Field-level error, shown under the field and linked with aria-describedby. */
  field?: string;
  /** Like state after a like or unlike. */
  liked?: boolean;
  likeCount?: number;
  /** The text typed, returned on an error so the remounted form keeps it. */
  value?: string;
  at?: number;
};

const ACCOUNT_CHANGED = "Your signed-in account changed. Reload the page before continuing.";
const SIGN_IN = "Sign in to join the discussion.";
const NUM = /^[1-9][0-9]{0,15}$/;

/** The member behind this form, or an answer to show instead. The fence grants nothing; it only refuses a stale form. */
async function member(formData: FormData) {
  const principal = await currentPrincipal();
  if (principal.kind !== "member") return { error: SIGN_IN } as const;
  if (formData.get("session") !== principal.sessionKey) return { error: ACCOUNT_CHANGED } as const;
  return { client: backendAs(principal.bearer) } as const;
}
const num = (value: FormDataEntryValue | null) => (typeof value === "string" && NUM.test(value) ? Number(value) : null);
const text = (value: FormDataEntryValue | null) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : "");
const answer = (previous: ForumFormState, state: Omit<ForumFormState, "at">): ForumFormState => ({ ...state, at: (previous.at ?? 0) + 1 });

export async function postComment(previous: ForumFormState, formData: FormData): Promise<ForumFormState> {
  const topicId = num(formData.get("topicId"));
  const body = text(formData.get("body"));
  if (!topicId) return answer(previous, { status: "error", value: body, message: "Reload the page and try again." });
  if (!body) return answer(previous, { status: "error", value: body, field: "Write your comment first." });
  if (textLength(body) > COMMENT_MAX) return answer(previous, { status: "error", value: body, field: `Keep your comment to ${COMMENT_MAX.toLocaleString("en")} characters.` });
  const who = await member(formData);
  if ("error" in who) return answer(previous, { status: "error", value: body, message: who.error });
  const result = await forumMember.post(who.client, topicId, body);
  if (!result.ok) {
    if (result.error.code === "forum_closed") refresh(); // the error beats a cached participationOpen (client rule 2)
    return answer(previous, { status: "error", value: body, message: result.error.message });
  }
  refresh();
  return answer(previous, {
    status: "done",
    message:
      result.data.comment.state === "pending"
        ? "Thanks. Your comment is waiting for approval. Only you can see it until an admin approves it."
        : "Your comment is posted.",
  });
}

export async function deleteComment(previous: ForumFormState, formData: FormData): Promise<ForumFormState> {
  const commentId = num(formData.get("commentId"));
  if (!commentId) return answer(previous, { status: "error", message: "Reload the page and try again." });
  const who = await member(formData);
  if ("error" in who) return answer(previous, { status: "error", message: who.error });
  const result = await forumMember.remove(who.client, commentId);
  if (!result.ok) return answer(previous, { status: "error", message: result.error.message });
  refresh();
  return answer(previous, { status: "done", message: "Your comment was deleted." });
}

export async function setLike(previous: ForumFormState, formData: FormData): Promise<ForumFormState> {
  const commentId = num(formData.get("commentId"));
  const like = formData.get("like") === "1";
  if (!commentId) return answer(previous, { status: "error", message: "Reload the page and try again." });
  const who = await member(formData);
  if ("error" in who) return answer(previous, { status: "error", message: who.error });
  const result = await forumMember.like(who.client, commentId, like);
  if (!result.ok) return answer(previous, { status: "error", message: result.error.message });
  return answer(previous, { status: "done", liked: result.data.liked, likeCount: result.data.likeCount });
}

export async function reportComment(previous: ForumFormState, formData: FormData): Promise<ForumFormState> {
  const commentId = num(formData.get("commentId"));
  const reason = formData.get("reason");
  const note = text(formData.get("note"));
  if (!commentId) return answer(previous, { status: "error", message: "Reload the page and try again." });
  if (!REPORT_REASONS.includes(reason as ReportReason)) return answer(previous, { status: "error", field: "Choose a reason." });
  if (textLength(note) > NOTE_MAX) return answer(previous, { status: "error", field: `Keep the note to ${NOTE_MAX} characters.` });
  const who = await member(formData);
  if ("error" in who) return answer(previous, { status: "error", message: who.error });
  const result = await forumMember.report(who.client, commentId, reason as ReportReason, note);
  if (!result.ok) return answer(previous, { status: "error", message: result.error.message });
  return answer(previous, { status: "done", message: "Thanks for the report. An admin will review it." });
}

export async function submitAppeal(previous: ForumFormState, formData: FormData): Promise<ForumFormState> {
  const sanctionId = num(formData.get("sanctionId"));
  const commentId = num(formData.get("commentId"));
  const body = text(formData.get("body"));
  if (!sanctionId === !commentId) return answer(previous, { status: "error", value: body, message: "Reload the page and try again." });
  if (!body) return answer(previous, { status: "error", value: body, field: "Tell us why you're appealing." });
  if (textLength(body) > APPEAL_MAX) return answer(previous, { status: "error", value: body, field: `Keep your appeal to ${APPEAL_MAX.toLocaleString("en")} characters.` });
  const who = await member(formData);
  if ("error" in who) return answer(previous, { status: "error", value: body, message: who.error });
  const result = await forumMember.appeal(who.client, sanctionId ? { sanctionId } : { commentId: commentId! }, body);
  if (!result.ok) return answer(previous, { status: "error", value: body, message: result.error.message });
  return answer(previous, { status: "done", message: "Your appeal was sent. An admin will review it privately. Check back here for the decision." });
}

/** Claims a Callsign for a member who has none (ruling 2026-12-10). The backend validates and stores it; this only pre-checks the format. */
export async function claimCallsign(previous: ForumFormState, formData: FormData): Promise<ForumFormState> {
  const value = text(formData.get("callsign"));
  if (!CALLSIGN_PATTERN.test(value)) return answer(previous, { status: "error", value, field: CALLSIGN_FORMAT });
  const who = await member(formData);
  if ("error" in who) return answer(previous, { status: "error", value, message: who.error });
  const result = await forumMember.claimCallsign(who.client, value);
  if (!result.ok) {
    const code = result.error.code;
    // Taken or invalid belong to the field; anything else is a page-level alert.
    return code === "callsign_taken" || code === "callsign_invalid"
      ? answer(previous, { status: "error", value, field: result.error.message })
      : answer(previous, { status: "error", value, message: result.error.message });
  }
  refresh();
  return answer(previous, { status: "done", message: `Your Callsign is ${result.data.callsign}.` });
}
