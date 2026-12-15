import { notFound } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { SiteLink as Link } from "@/components/SiteLink";
import { ForumText, ForumUnavailable, When } from "@/components/ForumParts";
import { CallsignForm, CommentForm, CopyLink, DeleteForm, LikeButton, ReportForm } from "@/components/ForumForms";
import { currentPrincipal } from "@/lib/access";
import { accountSignInPath } from "@/lib/account";
import {
  forumMember,
  isCursor,
  isForumId,
  isSlug,
  type ForumComment,
  type ForumCommentPage,
  type ForumTopicDetail,
  type ForumViewer,
} from "@/lib/forum";
import { forum } from "@/lib/forum-server";
import { excerpt, pageMetadata } from "@/lib/seo";
import { backendAs } from "@/lib/request/worker";
import "@/components/forum.css";

export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ category: string; topic: string }>;
  searchParams: Promise<{ after?: string | string[]; around?: string | string[] }>;
};

async function loadTopic(category: string, topic: string) {
  if (!isSlug(category) || !isSlug(topic)) notFound();
  // An unknown category never reaches the backend or the topic cache.
  const list = await forum.categories();
  if (list.state === "ok" && !list.data.categories.some((c) => c.slug === category)) notFound();
  const result = await forum.topic(category, topic);
  if (result.state === "not_found") notFound();
  return result;
}

export async function generateMetadata({ params }: Props) {
  const { category, topic } = await params;
  const result = await loadTopic(category, topic);
  if (result.state !== "ok") return pageMetadata({ title: "Community", description: "The Airplane Games community." });
  return pageMetadata({ title: `${result.data.title} · Community`, description: excerpt(result.data.body), path: `/community/${category}/${topic}` });
}

type Shown = (ForumCommentPage["comments"][number] | ForumComment) & { own?: boolean };

/** One topic: the admin's text, its comments (oldest first, keyset paging, permalinks via `around`), and the comment box. */
export default async function TopicPage({ params, searchParams }: Props) {
  const { category, topic: topicSlug } = await params;
  const query = await searchParams;
  const topicResult = await loadTopic(category, topicSlug);
  const around = isForumId(query.around) ? (query.around as string) : undefined;
  const after = !around && isCursor(query.after) ? query.after : undefined;
  const [commentsResult, principal, categories] = await Promise.all([
    forum.comments(category, topicSlug, { after, around }),
    currentPrincipal(),
    forum.categories(),
  ]);
  const categoryName = categories.state === "ok" ? categories.data.categories.find((c) => c.slug === category)?.name : undefined;
  if (commentsResult.state === "not_found") notFound();
  if (topicResult.state !== "ok") {
    return (
      <PublicShell>
        <main id="main" className="wrap prose forum">
          <h1>Community</h1>
          <ForumUnavailable />
        </main>
      </PublicShell>
    );
  }
  const topic = topicResult.data;
  const page = commentsResult.state === "ok" ? commentsResult.data : null;
  const member = principal.kind === "member" ? principal : null;
  const visibleIds = page?.comments.filter((c) => c.state === "visible").map((c) => c.id) ?? [];
  const viewerResult = member ? await forumMember.viewer(backendAs(member.bearer), topic.id, visibleIds) : null;
  const viewer = viewerResult?.ok ? viewerResult.data : null;

  // The viewer's own just-posted and waiting comments join the last page; the public copy may not have them yet (B-2).
  const shown: Shown[] = page ? [...page.comments] : [];
  if (page && !page.nextCursor && viewer) {
    for (const own of viewer.recent) if (!shown.some((c) => c.id === own.id)) shown.push({ ...own, own: true });
    if (viewer.pending) shown.push({ ...viewer.pending, own: true });
  }
  const mine = new Set([...(viewer?.mine ?? []), ...shown.filter((c) => c.own).map((c) => c.id)]);
  const liked = new Set(viewer?.liked ?? []);
  const canAct = !!viewer?.canParticipate && !topic.locked;
  const base = `/community/${category}/${topicSlug}`;
  const session = member?.sessionKey ?? "";

  return (
    <PublicShell>
      <main id="main">
        <article className="wrap prose forum">
          <header className="page-intro forum-intro forum-topic-head">
            <nav aria-label="Breadcrumb" className="eyebrow">
              <Link href="/community">Community</Link>
              {" / "}
              <Link href={`/community/${category}`}>{categoryName ?? "Topics"}</Link>
            </nav>
            <h1>{topic.title}</h1>
            <p>
              {topic.locked && <span className="forum-tag">Locked</span>}
              Posted <When at={topic.createdAt} />
            </p>
          </header>
          <div className="forum-body">
            <ForumText body={topic.body} />
          </div>

          <section aria-labelledby="comments-title" className="forum-comments">
            <h2 id="comments-title">
              Comments <span className="forum-count">({topic.commentCount})</span>
            </h2>
            {!page ? (
              <ForumUnavailable />
            ) : shown.length === 0 ? (
              <p>No comments yet.</p>
            ) : (
              <ol className="forum-thread">
                {shown.map((c) => (
                  <li key={c.id} id={`comment-${c.id}`} className="forum-comment">
                    {c.state === "removed" ? (
                      <p className="forum-removed">This comment was removed by an admin.</p>
                    ) : (
                      <article aria-label={`Comment by ${c.callsign}`}>
                        <header className="forum-comment-head">
                          <strong>{c.callsign}</strong>
                          {c.publishedAt && <When at={c.publishedAt} />}
                          {c.state === "pending" && <span className="forum-tag">Waiting for approval</span>}
                        </header>
                        <ForumText body={c.body} />
                        <div className="forum-actions">
                          {c.state === "visible" &&
                            (canAct ? (
                              <LikeButton commentId={c.id} session={session} liked={liked.has(c.id)} likeCount={c.likeCount} />
                            ) : (
                              <span className="forum-likes">
                                {c.likeCount} {c.likeCount === 1 ? "like" : "likes"}
                              </span>
                            ))}
                          {c.state === "visible" && <CopyLink href={`${base}?around=${c.id}#comment-${c.id}`} />}
                          {c.state === "visible" && canAct && !mine.has(c.id) && <ReportForm commentId={c.id} session={session} />}
                          {member && mine.has(c.id) && <DeleteForm commentId={c.id} session={session} />}
                        </div>
                      </article>
                    )}
                  </li>
                ))}
              </ol>
            )}
            {page && (after || around || page.nextCursor || page.prevCursor) && (
              <nav aria-label="More comments" className="forum-paging">
                {(after || around) && <Link href={base}>First comments</Link>}
                {page.prevCursor && <Link href={`${base}?after=${page.prevCursor}`}>Earlier comments</Link>}
                {page.nextCursor && <Link href={`${base}?after=${page.nextCursor}`}>Later comments</Link>}
              </nav>
            )}
          </section>

          <section id="comment" aria-labelledby="comment-title" className="forum-box">
            <h2 id="comment-title">Join the discussion</h2>
            <CommentBox topic={topic} member={!!member} viewer={viewer} viewerFailed={!!member && !viewer} session={session} returnTo={`${base}#comment`} />
          </section>
        </article>
      </main>
    </PublicShell>
  );
}

/** One state at a time, in the plan's order (docs/COMMUNITY_FORUM_PLAN.md §3). */
function CommentBox(props: {
  topic: ForumTopicDetail;
  member: boolean;
  viewer: ForumViewer | null;
  viewerFailed: boolean;
  session: string;
  returnTo: string;
}) {
  const { topic, viewer } = props;
  if (!props.member) {
    if (!topic.participationOpen) return <p>Comments open soon. You can still read every topic.</p>;
    if (topic.locked) return <p>This topic is locked. You can still read it.</p>;
    return (
      <p>
        <Link className="btn" href={accountSignInPath(props.returnTo)}>
          Sign in to join the discussion
        </Link>
      </p>
    );
  }
  if (props.viewerFailed || !viewer) return <p role="status">Commenting is unavailable right now. Please try again soon.</p>;
  if (viewer.blockedBy === "closed") return <p>Comments open soon. You can still read every topic.</p>;
  if (topic.locked) return <p>This topic is locked. You can still read it.</p>;
  switch (viewer.blockedBy) {
    case "demo":
      return <p>The demo account can read the community but can&apos;t post.</p>;
    case "email_not_verified":
      return (
        <p>
          Verify your email address to join the discussion. <Link href="/account">Verify it in your account</Link>.
        </p>
      );
    case "callsign_required":
      return <CallsignForm session={props.session} />;
    case "suspended":
    case "banned":
      return (
        <p>
          Your account is {viewer.blockedBy} from the community.{" "}
          <Link href="/account#community">See the reason and how to appeal</Link>.
        </p>
      );
  }
  if (!viewer.canParticipate) return <p>Commenting is unavailable right now. Please try again soon.</p>;
  if (viewer.pending)
    return <p>Your comment is waiting for approval. You can post again once an admin has reviewed it.</p>;
  return <CommentForm topicId={topic.id} session={props.session} firstNeedsApproval={viewer.commentsNeedApproval} />;
}
