"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import {
  claimCallsign,
  deleteComment,
  postComment,
  reportComment,
  setLike,
  submitAppeal,
  type ForumFormState,
} from "@/app/community/actions";
import { Actions, Field } from "@/components/layout/primitives";
import { APPEAL_MAX, CALLSIGN_APP, CALLSIGN_REQUIRED, COMMENT_MAX, NOTE_MAX, REPORT_REASONS, REPORT_REASON_LABELS, textLength } from "@/lib/forum-text";

const idle: ForumFormState = { status: "idle" };

/** The answer of a form: a status line, or an alert that takes focus so screen readers hear it. */
function Answer({ state, focus = true }: { state: ForumFormState; focus?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus && state.status !== "idle" && (state.message || state.field)) ref.current?.focus();
  }, [state, focus]);
  return (
    <div ref={ref} tabIndex={-1} className="forum-answer">
      {state.status === "done" && state.message && (
        <p className="notice success" role="status">
          {state.message}
        </p>
      )}
      {state.status === "error" && (state.message || state.field) && (
        <p className="notice error" role="alert">
          {state.message ?? "Please fix the field below."}
        </p>
      )}
    </div>
  );
}

/** A labelled textarea counting code points after NFC, as the backend does (client rule 4). */
function TextBox(props: { id: string; name: string; label: string; max: number; rows: number; state: ForumFormState; required?: boolean }) {
  const [count, setCount] = useState(textLength(props.state.value ?? ""));
  const error = props.state.status === "error" ? props.state.field : undefined;
  const over = count > props.max;
  return (
    <Field full>
      <label htmlFor={props.id}>{props.label}</label>
      <textarea
        id={props.id}
        name={props.name}
        rows={props.rows}
        required={props.required}
        defaultValue={props.state.value ?? ""}
        onInput={(e) => setCount(textLength(e.currentTarget.value))}
        aria-invalid={error || over ? true : undefined}
        aria-describedby={`${props.id}-count${error ? ` ${props.id}-error` : ""}`}
      />
      <span id={`${props.id}-count`} className={over ? "field-error" : "field-hint"}>
        {count.toLocaleString("en")} of {props.max.toLocaleString("en")} characters
      </span>
      {error && (
        <span className="field-error" id={`${props.id}-error`}>
          {error}
        </span>
      )}
    </Field>
  );
}

export function CommentForm({ topicId, session, firstNeedsApproval }: { topicId: number; session: string; firstNeedsApproval: boolean }) {
  const [state, action, pending] = useActionState(postComment, idle);
  return (
    <form key={state.at ?? 0} action={action} noValidate className="forum-comment-form grid gap-3">
      <Answer state={state} />
      <input type="hidden" name="topicId" value={topicId} />
      <input type="hidden" name="session" value={session} />
      <TextBox id="forum-comment" name="body" label="Your comment" max={COMMENT_MAX} rows={5} state={state} required />
      {firstNeedsApproval && <p className="field-hint">Your first comment is reviewed by our team before it appears.</p>}
      <Actions>
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Posting…" : "Post comment"}
        </button>
      </Actions>
    </form>
  );
}

export function LikeButton({ commentId, session, liked, likeCount }: { commentId: number; session: string; liked: boolean; likeCount: number }) {
  const [state, action, pending] = useActionState(setLike, idle);
  const now = state.status === "done" ? { liked: !!state.liked, likeCount: state.likeCount ?? likeCount } : { liked, likeCount };
  return (
    <form action={action} className="forum-inline">
      <input type="hidden" name="commentId" value={commentId} />
      <input type="hidden" name="session" value={session} />
      <input type="hidden" name="like" value={now.liked ? "0" : "1"} />
      <button type="submit" className="forum-action" aria-pressed={now.liked} disabled={pending}>
        {now.liked ? "Liked" : "Like"} <span aria-hidden="true">·</span> {now.likeCount}
        <span className="community-sr"> {now.likeCount === 1 ? "like" : "likes"}</span>
      </button>
      {state.status === "error" && (
        <span className="field-error" role="alert">
          {state.message}
        </span>
      )}
    </form>
  );
}

export function CopyLink({ href }: { href: string }) {
  const [done, setDone] = useState(false);
  return (
    <>
      <a
        className="forum-action"
        href={href}
        onClick={async (e) => {
          try {
            await navigator.clipboard.writeText(new URL(href, location.href).toString());
            e.preventDefault();
            setDone(true);
          } catch {
            // No clipboard: the link itself still works.
          }
        }}
      >
        Copy link
      </a>
      <span role="status" className="community-sr">
        {done ? "Link copied" : ""}
      </span>
    </>
  );
}

export function ReportForm({ commentId, session }: { commentId: number; session: string }) {
  const [state, action, pending] = useActionState(reportComment, idle);
  if (state.status === "done") return <Answer state={state} />;
  const idBase = `report-${commentId}`;
  return (
    <details className="forum-details">
      <summary className="forum-action">Report</summary>
      <form key={state.at ?? 0} action={action} noValidate className="forum-panel">
        <Answer state={state} />
        <input type="hidden" name="commentId" value={commentId} />
        <input type="hidden" name="session" value={session} />
        <Field>
          <label htmlFor={`${idBase}-reason`}>Reason</label>
          <select id={`${idBase}-reason`} name="reason" defaultValue="" required>
            <option value="" disabled>
              Choose a reason
            </option>
            {REPORT_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {REPORT_REASON_LABELS[reason]}
              </option>
            ))}
          </select>
        </Field>
        <TextBox id={`${idBase}-note`} name="note" label="Note (optional)" max={NOTE_MAX} rows={3} state={state} />
        <button className="btn secondary" type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send report"}
        </button>
      </form>
    </details>
  );
}

export function DeleteForm({ commentId, session }: { commentId: number; session: string }) {
  const [state, action, pending] = useActionState(deleteComment, idle);
  return (
    <details className="forum-details">
      <summary className="forum-action">Delete</summary>
      <form action={action} className="forum-panel">
        <Answer state={state} />
        <input type="hidden" name="commentId" value={commentId} />
        <input type="hidden" name="session" value={session} />
        <p>Delete this comment? This can&apos;t be undone.</p>
        <button className="btn secondary" type="submit" disabled={pending}>
          {pending ? "Deleting…" : "Delete comment"}
        </button>
      </form>
    </details>
  );
}

export function AppealForm({ target, session }: { target: { sanctionId: number } | { commentId: number }; session: string }) {
  const [state, action, pending] = useActionState(submitAppeal, idle);
  if (state.status === "done") return <Answer state={state} />;
  const idBase = "sanctionId" in target ? `appeal-s${target.sanctionId}` : `appeal-c${target.commentId}`;
  return (
    <details className="forum-details">
      <summary className="forum-action">Appeal this decision</summary>
      <form key={state.at ?? 0} action={action} noValidate className="forum-panel">
        <Answer state={state} />
        {"sanctionId" in target ? (
          <input type="hidden" name="sanctionId" value={target.sanctionId} />
        ) : (
          <input type="hidden" name="commentId" value={target.commentId} />
        )}
        <input type="hidden" name="session" value={session} />
        <TextBox id={idBase} name="body" label="Why should we look again?" max={APPEAL_MAX} rows={4} state={state} required />
        <p className="field-hint">Each decision can be appealed once. An admin reviews it privately.</p>
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send appeal"}
        </button>
      </form>
    </details>
  );
}

/** Inline Callsign claim for a member who has none. The backend checks the format and uniqueness and stores it. */
export function CallsignForm({ session, id = "forum-callsign", onClaimed }: { session: string; id?: string; onClaimed?: () => void }) {
  const [state, action, pending] = useActionState(claimCallsign, idle);
  useEffect(() => {
    if (state.status === "done") onClaimed?.();
    // Once per answer: onClaimed is a new function each render, and a failed re-read must not loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  if (state.status === "done") return <Answer state={state} />;
  const error = state.status === "error" ? state.field : undefined;
  return (
    <form key={state.at ?? 0} action={action} noValidate className="forum-comment-form grid gap-3">
      <p>{CALLSIGN_REQUIRED}</p>
      <Answer state={state} />
      <input type="hidden" name="session" value={session} />
      <Field>
        <label htmlFor={id}>Callsign</label>
        <input
          id={id}
          name="callsign"
          type="text"
          required
          maxLength={16}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          defaultValue={state.value ?? ""}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
        />
        <span id={`${id}-hint`} className="field-hint">
          3 to 16 letters or digits. Saved in capitals.
        </span>
        {error && (
          <span className="field-error" id={`${id}-error`}>
            {error}
          </span>
        )}
      </Field>
      <Actions>
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Choose Callsign"}
        </button>
      </Actions>
      <p className="field-hint">{CALLSIGN_APP}</p>
    </form>
  );
}
