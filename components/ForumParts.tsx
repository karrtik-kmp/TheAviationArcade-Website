import { Fragment } from "react";
import { paragraphs } from "@/lib/forum";

/** Plain text only: paragraphs on blank lines, <br> on single newlines. Never HTML, Markdown or auto-links (client rule 1). */
export function ForumText({ body }: { body: string }) {
  return (
    <>
      {paragraphs(body).map((lines, p) => (
        <p key={p}>
          {lines.map((line, l) => (
            <Fragment key={l}>
              {l > 0 && <br />}
              {line}
            </Fragment>
          ))}
        </p>
      ))}
    </>
  );
}

// UTC keeps server and browser output identical; the datetime attribute carries the exact instant.
const format = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });
export function When({ at }: { at: string }) {
  return <time dateTime={at}>{format.format(new Date(at))}</time>;
}

export function ForumUnavailable() {
  return <p role="status">The community is unavailable right now. Please check back soon.</p>;
}
