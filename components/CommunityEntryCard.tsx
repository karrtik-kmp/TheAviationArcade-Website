import { Fragment } from "react";
import type { CommunityEntry } from "@/lib/aviation-community";

/** One Aviation Community entry. Plain text only: paragraphs on blank lines, <br> on single newlines, no HTML. */
export function CommunityEntryCard({ entry }: { entry: CommunityEntry }) {
  return (
    <article id={entry.id} className="community-entry">
      {entry.featured && <span className="community-featured">Featured</span>}
      <h3>{entry.name}</h3>
      {entry.description.split(/\n{2,}/).map((paragraph, p) => (
        <p key={p}>
          {paragraph.split("\n").map((line, l) => (
            <Fragment key={l}>
              {l > 0 && <br />}
              {line}
            </Fragment>
          ))}
        </p>
      ))}
      {entry.links.length > 0 && (
        <ul className="community-links">
          {entry.links.map((link) => (
            <li key={link.url}>
              <a href={link.url} target="_blank" rel="noopener noreferrer">
                {link.label}
                <span className="community-sr"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
