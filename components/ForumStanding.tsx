"use client";
import { AppealForm, CallsignForm } from "@/components/ForumForms";
import { SiteLink } from "@/components/SiteLink";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { AccountForumSection } from "@/lib/account-view";
import type { ForumAppeal } from "@/lib/forum";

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
export function ForumStanding({ forum, sessionKey }: { forum: AccountForumSection | undefined; sessionKey: string | null }) {
  const standing = forum?.status === "ok" ? forum.data : forum ? "unavailable" : null;
  const session = sessionKey ?? "";
  return (
    <Card role="region" className="w-full max-w-[700px]" id="community" aria-labelledby="community-heading">
      <CardHeader>
        <span className="eyebrow">Community</span>
        <CardTitle>
          <h2 id="community-heading" className="text-[clamp(30px,4vw,42px)]">Your community standing</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3.5 text-sm text-muted-foreground">
      {standing === null ? (
        <CardDescription role="status">Checking your community standing…</CardDescription>
      ) : standing === "unavailable" ? (
        <CardDescription role="status">Community standing unavailable right now.</CardDescription>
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
            standing.blockedBy === "callsign_required" && <CallsignForm session={session} id="account-callsign" />
          )}
          {standing.pendingComment && <p>One of your comments is waiting for approval.</p>}
          {standing.sanction && (
            <Alert role={undefined}>
              <AlertTitle>
                <h3 className="text-2xl">{standing.sanction.kind === "ban" ? "Ban" : "Suspension"}</h3>
              </AlertTitle>
              <AlertDescription>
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
              </AlertDescription>
            </Alert>
          )}
          {standing.removedComments.length > 0 && (
            <>
              <h3 className="text-2xl text-foreground">Removed comments</h3>
              <ul className="grid gap-4">
                {standing.removedComments.map((removed) => (
                  <li key={removed.id} className="grid gap-2 rounded-lg border border-border p-4 [overflow-wrap:anywhere]">
                    <p>
                      Removed on {date(removed.removedAt)} from{" "}
                      <SiteLink className="text-link" href={`/community/${removed.categorySlug}/${removed.topicSlug}`}>this topic</SiteLink>.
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
      </CardContent>
    </Card>
  );
}
