"use client";
import { useEffect, useState } from "react";
import { AppealForm, CallsignForm } from "@/components/ForumForms";
import { SiteLink } from "@/components/SiteLink";
import { accountHeaders } from "@/lib/account";
import { sitePath } from "@/lib/paths";
import type { ForumAppeal, ForumStanding as Standing } from "@/lib/forum";

const date = (at: string | null) => (at ? new Date(at).toLocaleDateString(undefined, { dateStyle: "long" }) : "");

function AppealStatus({ appeal }: { appeal: ForumAppeal }) {
  if (appeal.status === "open") return <p>Your appeal is waiting for review.</p>;
  return (
    <p>
      Your appeal was {appeal.status} on {date(appeal.decidedAt)}.
      {appeal.decisionReason && <> Reason: {appeal.decisionReason}</>}
    </p>
  );
}

/** The member's own forum standing (B-8): what blocks them, a sanction or removals with the reasons as written, and appeals. */
export function ForumStanding({ sessionKey }: { sessionKey: string | null }) {
  const [standing, setStanding] = useState<Standing | "unavailable" | null>(null);
  const [reads, setReads] = useState(0);
  useEffect(() => {
    const aborter = new AbortController();
    fetch(sitePath("/api/account/forum"), { cache: "no-store", headers: accountHeaders(sessionKey), signal: aborter.signal })
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as { standing?: Standing } | null;
        setStanding(response.ok && body?.standing ? body.standing : "unavailable");
      })
      .catch(() => {
        if (!aborter.signal.aborted) setStanding("unavailable");
      });
    return () => aborter.abort();
  }, [sessionKey, reads]);

  const session = sessionKey ?? "";
  return (
    <section className="account-panel" id="community" aria-labelledby="community-heading">
      <span className="eyebrow">Community</span>
      <h2 id="community-heading">Your community standing</h2>
      {standing === null ? (
        <p role="status">Checking your community standing…</p>
      ) : standing === "unavailable" ? (
        <p role="status">Community standing unavailable right now.</p>
      ) : (
        <>
          <p role="status">
            {standing.canParticipate
              ? standing.commentsNeedApproval
                ? "You can join the discussion. Your first comment is reviewed before it appears."
                : "You can join the discussion."
              : standing.blockedBy === "closed"
                ? "Comments open soon. You can read every topic now."
                : standing.blockedBy === "email_not_verified"
                  ? "Verify your email address to join the discussion."
                  : standing.blockedBy === "callsign_required"
                    ? "You don't have a Callsign yet."
                    : standing.blockedBy === "demo"
                      ? "The demo account can read the community but can't post."
                      : standing.blockedBy === "banned"
                        ? "Your account is banned from the community."
                        : standing.blockedBy === "suspended"
                          ? "Your account is suspended from the community."
                          : "You can read the community."}
          </p>
          {standing.callsign ? (
            <p>
              Your Callsign is <strong>{standing.callsign}</strong>. Other members see it next to your comments.
            </p>
          ) : (
            standing.blockedBy === "callsign_required" && <CallsignForm session={session} id="account-callsign" onClaimed={() => setReads((n) => n + 1)} />
          )}
          {standing.pendingComment && <p>One of your comments is waiting for approval.</p>}
          {standing.sanction && (
            <div className="forum-panel">
              <h3>{standing.sanction.kind === "ban" ? "Ban" : "Suspension"}</h3>
              <p>Reason: {standing.sanction.reason}</p>
              <p>
                From {date(standing.sanction.startsAt)}
                {standing.sanction.endsAt ? ` until ${date(standing.sanction.endsAt)}` : ", with no end date"}.
              </p>
              {standing.sanction.appeal ? (
                <AppealStatus appeal={standing.sanction.appeal} />
              ) : (
                <AppealForm target={{ sanctionId: standing.sanction.id }} session={session} />
              )}
            </div>
          )}
          {standing.removedComments.length > 0 && (
            <>
              <h3>Removed comments</h3>
              <ul className="forum-list">
                {standing.removedComments.map((removed) => (
                  <li key={removed.id} className="forum-row">
                    <p>
                      Removed on {date(removed.removedAt)} from{" "}
                      <SiteLink href={`/community/${removed.categorySlug}/${removed.topicSlug}`}>this topic</SiteLink>.
                    </p>
                    <p>Reason: {removed.reason}</p>
                    {removed.appeal ? (
                      <AppealStatus appeal={removed.appeal} />
                    ) : (
                      <AppealForm target={{ commentId: removed.id }} session={session} />
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
