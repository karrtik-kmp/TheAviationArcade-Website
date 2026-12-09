# Community forum: website plan (T44, WB-COM-01)

**Status 2026-12-09: plan only.** User ruling 2026-12-09: "Yes, build it". Sources: `../../docs/briefs/community-forum.md`
(rules, F-1…F-6) and [APPROVED_WEBSITE_DIRECTION.md](APPROVED_WEBSITE_DIRECTION.md) §"Community permissions and moderation".
Backend T43 owns storage and routes. The website builds only after that contract version is vendored into
`contracts/openapi.yaml`. **No route, field or error code below is assumed.** Where the plan names one, it is a question
for T43 (§8), and the build follows whatever the contract says.

## 1. Scope

In scope, all public website:

- reading the forum
- comment, delete own comment (F-1), like (F-5), report, copy link (F-6)
- the first-comment "waiting for approval" state
- suspension and ban notices with the reason, and the private appeal
- text only (F-3)

Out of scope:

- topic creation or editing, locks, queues, sanctions: these are the Admin's (AD-COM-01)
- direct messages, anonymous posting, reputation
- photos (F-3)
- editing comments (F-1)

Forum content never touches the media/contribution pipeline.

## 2. Pages

| Path | What it shows |
|---|---|
| `/community` | The four launch categories in the client's order and names (Aircraft Identification, Aviation Photography, Game Feedback & Help, Announcements), each with its topic count and latest activity if the contract gives them. No invented category descriptions. |
| `/community/<category>` | That category's topics, newest activity first, paged as the contract pages. Locked topics carry a visible "Locked" label (text, not colour alone). |
| `/community/<category>/<topic>` | The admin-written topic, then its comments (oldest first, paged), then the comment box (§3). Each comment has an `id` anchor for copy link. |
| `/account` (new "Community" section) | The member's own standing: active suspension or ban with the reason and end date, the appeal form, and appeal status if the contract returns it. |

- **Slugs or ids:** the contract's. Unknown category or topic: 404 page.
- **Navigation:** "Community" joins the header menu and footer once participation opens; until then only the footer.
  This needs the user's OK, because the menu is client-approved.
- **SEO:** `/community` goes in the sitemap. Topic pages are indexable on the apex like other public pages (question F-7).
  `pageMetadata()` uses the topic title. The description is the first sentence of the admin's topic text (`excerpt()`).

## 3. Comment box states (one at a time, in this order)

1. **Participation closed** (launch gate: no admin owns the queue yet). "Comments open soon." Reading still works. The
   source of the switch is question B-1.
2. **Topic locked:** "This topic is locked. You can still read it."
3. **Guest:** "Sign in to join the discussion." Links to `accountSignInPath("/community/<category>/<topic>#comment")`.
   `safeAccountReturn` already accepts any same-origin path, so the member returns to the comment box.
4. **Email not verified:**
   - Message: "Verify your email address to comment."
   - Actions: a "Resend verification email" button and a "Check again" button. Both reuse the `sendEmailVerification`
     flow in `AccountPage.tsx`; don't write a second copy.
   - Google and Apple sign-ins count as verified (Firebase sets `email_verified`).
5. **Demo account:** view-only, as everywhere else.
6. **Suspended or banned:**
   - The reason, and for a suspension the end date (F-4), as a `<time>`.
   - A link to the appeal form in `/account`.
   - The box is not shown.
7. **Member:**
   - A labelled textarea, with the length limit from the contract shown in the label (the contact-form pattern).
   - A "Post comment" button.
   - Before a member's first approved comment, a short note under the box: "Your first comment is reviewed by our team
     before it appears."

### After posting

- **First comment** (the contract says it is pending): the comment shows only to its author, marked "Waiting for
  approval". The page response that contains it is `private, no-store`, so it never sits in a shared cache.
- **Later comments:** they appear at once.
- **Errors:** the account fence and server action as in `/contact`. A `role="alert"` summary, then `aria-describedby`
  on the field. Focus moves to the alert on error and to the new comment on success.
  - Rate limited (F-2): "You're posting quickly. Try again in N minutes", from `Retry-After`.
  - Account changed: the usual 409 text.
  - Topic locked meanwhile: state 2.
  - Suspended meanwhile: state 6.

## 4. Comment actions

| Action | Who | Behaviour |
|---|---|---|
| Like (F-5) | Verified members | A toggle button with `aria-pressed` and a visible count. Guests see the count only. Works without JS as a form post; with JS it updates in place and announces nothing extra. |
| Copy link (F-6) | Everyone | Copies `…/<topic>#comment-<id>` with `navigator.clipboard`, then announces "Link copied" in a `role="status"` region. Without JS (or when the clipboard is refused), it is a plain anchor to the same URL. No backend. |
| Report | Verified members, not on their own comments | A disclosure (`<details>`) with a labelled reason select (the contract's reasons) and an optional note, then "Send report". Afterwards: "Thanks. An admin will review it." No promise of an outcome. |
| Delete own (F-1) | The author | A confirm step: "Delete this comment? This can't be undone." Then the comment is gone, or shows a placeholder if the contract keeps one. |
| Removed by an admin | Everyone | Whatever the contract returns (a placeholder or nothing). The author sees the reason in `/account`. |

## 5. Appeal flow (in `/account`)

- **When it shows:** for an active suspension or ban, or a removal if the contract allows appeals on removals.
- **The form:** one labelled textarea with the contract's limit, and "Send appeal".
- **After sending:** "Your appeal was sent. An admin will review it privately." Then the status from the contract
  (pending or decided, with the decision reason).
- **One open appeal at a time** if the contract says so; the form is hidden while one is pending.
- **No email promises:** we don't say "we'll email you" unless the backend does.

## 6. Data and safety rules

- **Reads:**
  - Guest reads are tokenless and use the `lib/faq.ts` pattern: 60 s cache, one request in flight, ETag/304 where
    given, the last good copy for a day on 429/5xx, a strict parser, and the visitor IP via `publicReadHeaders`.
  - Signed-in reads (own pending comment, liked state, standing) are per request with the member's bearer, never cached.
  - So the topic page renders from the public copy and merges in the viewer's own data.
- **Writes:**
  - Server actions with `backendAs(member.bearer)` and the account-change fence (hidden session key, 409 on mismatch).
  - Roles and verification come from the server principal only; a client claim never enables a write.
  - No retry under another account.
- **Text:** rendered as plain text (paragraphs on blank lines, the `CommunityEntryCard` pattern). No HTML, no Markdown,
  no auto-linked URLs at launch (question F-8).
- **Identity:** the public name is the member's Callsign from the backend. The website keeps no name registry and makes
  no game-linking claims.
- **New third parties:** none. No embeds, so consent is unchanged.

## 7. Accessibility (WCAG 2.1 AA) and copy

- **Structure:**
  - One `h1` per page.
  - Topic and comments as `<article>`s.
  - Author and `<time datetime>` in each comment header.
  - The comment list is a labelled `<section>`.
  - Paging is a `<nav aria-label>` with real links.
- **Interaction:**
  - Every control is reachable by keyboard and has a visible focus ring.
  - Targets are at least 44 px.
  - States carry text, never colour alone: Locked, Waiting for approval, Removed.
  - Reduced motion is respected.
- **Checking:** axe and a keyboard pass at 320 and 1280 px, both themes, as in NFR-05.
- **Copy:**
  - Labels and states are plain and short (the strings above).
  - Category names are the client's.
  - Moderation reasons are shown exactly as the admin wrote them.
  - No invented rules text. The forum rules or guidelines page needs client copy (question F-9) and is linked from the
    comment box once it exists.

## 8. Questions

**For Backend T43** (the contract decides; the website doesn't guess):

| # | Question |
|---|---|
| B-1 | Where does the "participation open" launch gate live: a backend flag on the public read, or something else? The website shows state 1 (§3) from it. |
| B-2 | Does the public topic read leave out pending comments, with a separate authed read for the viewer's own pending comment, liked flags and standing? |
| B-3 | Error codes for not verified, suspended, banned, topic locked, rate limited (with `Retry-After`), and first comment pending. |
| B-4 | Limits: comment and appeal length; report reasons (an enum?). |
| B-5 | A member with no Callsign yet: can they comment, and what name shows? |
| B-6 | Removed comments: a placeholder or left out? Is a removal appealable? |
| B-7 | Paging: cursor or page numbers, for topics and comments. |
| B-8 | Appeal status read for `/account`. |

**For the user** (defaults built until ruled):

| # | Question | Default |
|---|---|---|
| F-7 | Index topic pages on the apex? | Yes, like other public pages |
| F-8 | Make URLs in comments clickable? | No at launch (plain text) |
| F-9 | Forum guidelines page? | Needs client copy; none until then |
| Nav | "Community" in the header menu? | Footer only until participation opens |

## 9. Build order once the contract lands

1. Vendor the contract byte-identical. Write a strict parser and reader in `lib/community.ts` with `node --test` tests:
   shapes, 404, stale copy, fence.
2. Add a fake backend config to `.claude/launch.json` (local only), with every state reachable.
3. Build the pages in §2, read-only, with sitemap and meta.
4. Add the comment box states and posting (§3).
5. Add the comment actions (§4).
6. Add the `/account` Community section and appeal (§5).
7. Check at 320 px, run axe and a keyboard pass, update TASKS (WB-COM-01, WB-AUT-05), and commit in focused slices.
