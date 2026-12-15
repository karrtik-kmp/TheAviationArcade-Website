"use client";
import { useActionState, useEffect, useRef } from "react";
import { submitContact, type ContactState } from "@/app/contact/actions";
import { CONTACT_CATEGORIES, type ContactField } from "@/lib/contact";
import { Actions, FormGrid } from "@/components/layout/primitives";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

const initial: ContactState = {
  status: "idle",
  values: { name: "", email: "", subject: "", category: "general", message: "", website: "" },
  errors: {},
};
const labels: Record<ContactField, string> = { name: "Name", email: "Email", subject: "Subject", category: "Category", message: "Message" };
/** Label, control and error stacked; 48 px controls like the site's other forms. The select's wrapper is w-fit. */
const field = "grid content-start gap-2 *:data-[slot=native-select-wrapper]:w-full";
const control = "h-12";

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
      <span className="text-[13px] text-destructive" id={`contact-${f}-error`}>
        {state.errors[f]}
      </span>
    );
  return (
    <form key={state.at ?? 0} action={action} noValidate>
      <div ref={alertRef} tabIndex={-1} className="mb-5 empty:mb-0">
        {state.status === "sent" && (
          <Alert role="status" className="border-success text-success">
            <AlertDescription className="text-success">Thank you. Your message has been sent.</AlertDescription>
          </Alert>
        )}
        {state.status === "error" && (
          <Alert variant="destructive" className="border-destructive">
            <AlertDescription>
              {state.message && <div>{state.message}</div>}
              {failed.length > 0 && (
                <>
                  <div>Please fix the following:</div>
                  <ul className="ml-5 list-disc">
                    {failed.map((f) => (
                      <li key={f}>
                        <a className="underline underline-offset-4" href={`#contact-${f}`}>
                          {labels[f]}: {state.errors[f]}
                        </a>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </AlertDescription>
          </Alert>
        )}
      </div>
      <FormGrid>
        <div className={field}>
          <Label htmlFor="contact-name">Name (required)</Label>
          <Input {...props("name")} className={control} type="text" autoComplete="name" defaultValue={state.values.name} />
          {error("name")}
        </div>
        <div className={field}>
          <Label htmlFor="contact-email">Email (required)</Label>
          <Input {...props("email")} className={control} type="email" autoComplete="email" spellCheck={false} defaultValue={state.values.email} />
          {error("email")}
        </div>
        <div className={field}>
          <Label htmlFor="contact-subject">Subject (required)</Label>
          <Input {...props("subject")} className={control} type="text" defaultValue={state.values.subject} />
          {error("subject")}
        </div>
        <div className={field}>
          <Label htmlFor="contact-category">Category (required)</Label>
          <NativeSelect {...props("category")} className={`${control} text-base md:text-sm`} defaultValue={state.values.category}>
            {CONTACT_CATEGORIES.map(([id, label]) => (
              <NativeSelectOption key={id} value={id}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          {error("category")}
        </div>
        <div className={`${field} col-span-full`}>
          <Label htmlFor="contact-message">Message (required, 10 to 3000 characters)</Label>
          <Textarea {...props("message")} className="field-sizing-fixed" rows={8} defaultValue={state.values.message} />
          {error("message")}
        </div>
        <div className="contact-trap" aria-hidden="true">
          <label htmlFor="contact-website">Leave this empty</label>
          <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
        </div>
      </FormGrid>
      <Actions>
        <Button className="h-12 px-[22px]" type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send message"}
        </Button>
      </Actions>
    </form>
  );
}
