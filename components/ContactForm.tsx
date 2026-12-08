"use client";
import { useActionState, useEffect, useRef } from "react";
import { submitContact, type ContactState } from "@/app/contact/actions";
import { CONTACT_CATEGORIES, type ContactField } from "@/lib/contact";

const initial: ContactState = {
  status: "idle",
  values: { name: "", email: "", subject: "", category: "general", message: "", website: "" },
  errors: {},
};
const labels: Record<ContactField, string> = { name: "Name", email: "Email", subject: "Subject", category: "Category", message: "Message" };

export function ContactForm() {
  const [state, action, pending] = useActionState(submitContact, initial);
  const alertRef = useRef<HTMLDivElement>(null);
  const failed = Object.keys(state.errors) as ContactField[];
  useEffect(() => {
    if (state.status !== "idle") alertRef.current?.focus();
  }, [state]);
  const props = (f: ContactField) => ({
    id: `contact-${f}`,
    name: f,
    required: true,
    "aria-invalid": state.errors[f] ? true : undefined,
    "aria-describedby": state.errors[f] ? `contact-${f}-error` : undefined,
  });
  const error = (f: ContactField) =>
    state.errors[f] && (
      <span className="field-error" id={`contact-${f}-error`}>
        {state.errors[f]}
      </span>
    );
  return (
    <form key={state.at ?? 0} action={action} noValidate>
      <div ref={alertRef} tabIndex={-1}>
        {state.status === "sent" && (
          <p className="notice success" role="status">
            Thank you. Your message has been sent.
          </p>
        )}
        {state.status === "error" && (
          <div className="notice error" role="alert">
            {state.message && <p>{state.message}</p>}
            {failed.length > 0 && (
              <>
                <p>Please fix the following:</p>
                <ul>
                  {failed.map((f) => (
                    <li key={f}>
                      <a href={`#contact-${f}`}>
                        {labels[f]}: {state.errors[f]}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="contact-name">Name (required)</label>
          <input {...props("name")} type="text" autoComplete="name" defaultValue={state.values.name} />
          {error("name")}
        </div>
        <div className="field">
          <label htmlFor="contact-email">Email (required)</label>
          <input {...props("email")} type="email" autoComplete="email" defaultValue={state.values.email} />
          {error("email")}
        </div>
        <div className="field">
          <label htmlFor="contact-subject">Subject (required)</label>
          <input {...props("subject")} type="text" defaultValue={state.values.subject} />
          {error("subject")}
        </div>
        <div className="field">
          <label htmlFor="contact-category">Category (required)</label>
          <select {...props("category")} defaultValue={state.values.category}>
            {CONTACT_CATEGORIES.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
          {error("category")}
        </div>
        <div className="field full">
          <label htmlFor="contact-message">Message (required, 10 to 3000 characters)</label>
          <textarea {...props("message")} rows={8} defaultValue={state.values.message} />
          {error("message")}
        </div>
        <div className="contact-trap" aria-hidden="true">
          <label htmlFor="contact-website">Leave this empty</label>
          <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
        </div>
      </div>
      <div className="actions">
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Sending..." : "Send message"}
        </button>
      </div>
    </form>
  );
}
