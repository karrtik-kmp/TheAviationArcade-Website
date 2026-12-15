# Airplane Games website guide

Public website source: `H:/Work/TheAviationArcade/website`. The Admin (staff desks) is its own repo,
`H:/Work/TheAviationArcade/Admin` (decision I-1, 2026-11-13): no `/admin` pages or admin API here.
Shared modules (auth, session, roles, router) are copied between the two repos; a fix lands in both.
Start with README.md and docs/TASKS.md, then inspect actual Git status. Unity is a reference source.

## Commands

- Install: `npm run install:ci`
- Local auth: `npm run auth:emulator` (terminal 1, demo project, port 9099)
- Local users: `npm run demo:seed`
- Website: `npm run dev` (terminal 2, port 5173)
- Checks: `npm run typecheck`, `npm test`, `npm run build`
- Browser: `npm run test:auth`, `node scripts/browser-qa.mjs`, `node scripts/api-qa.mjs`
  with PLAYWRIGHT_MODULE pointing to an installed module. Both local servers must be running.
- Windows/runtime fallbacks and fresh-database initialization are in README.md.

## Durable boundaries

- Layout boundary (2026-12-15): Tailwind utilities own layout (display, grid, flex, gap, container padding,
  widths, breakpoints), mostly through `components/layout/primitives.tsx` (`FormGrid`, `Field`, `Actions`).
  Semantic CSS owns the skin (colour, type, border, radius, shadow, control height, focus, motion). No sibling
  margins for spacing and no `style={}` (lint). Breakpoints are px in `@theme` (`app/globals.css`), so `max-md:`
  matches the existing `max-width: 767px` rules. The legacy `.field`/`.form-grid`/`.actions` layout sits in
  `@layer components` so utilities win; `tests/css-boundary.test.mjs` fails on new plain-CSS layout for them.
  No shadcn/base-ui controls: the site keeps its own control skin.

- Product authentication is Firebase email/password, Google and Apple (Unity ADR-0006 amendment 2026-11-27;
  the Admin keeps email/password and Google). Hosting's private review
  gate is separate; hosting headers must not authorize product actions.
- Cloud project is `airplane-games-9fe1e` (ruling 2026-11-16; `airplane-games-auth-20261022` is retired and
  its accounts don't carry over). Local tests use `demo-airplane-games` only.
  Never expose CLI credentials, ID/refresh tokens, service-account keys or .dev.vars in commits.
- Server principal is namespaced by Firebase project and UID. Never reassign existing content
  ownership by matching an editable contact email, photographer credit or provider display name.
- Roles come from the game backend (Backend ADR-0002) with `ROLES_SOURCE=backend`: staff = an
  active `admin` row, photographer = an active `photographer` row, each with a verified email and
  never the demo account, read per request with the member's own token. Until the backend is
  hosted, `ROLES_SOURCE=mock` (default) reads `MOCK_ADMIN_EMAILS`/`MOCK_PHOTOGRAPHER_EMAILS` and
  hides role requests. `STAFF_EMAILS` is retired. Unreadable roles fail
  closed. No client-selected role can grant privileges (the sign-in role picker grants nothing). Since API
  0.32.0 (user ruling 2026-11-26) `photographer` is issued by the server to a verified, unblocked account at
  `POST /v1/me/roles/photographer` with no approval; `/contribute` calls it for the account. `admin` is never
  self-issued. Every photo is still reviewed by staff before it is published.
- Callsign is the community player name tag. It is not a credential. Do not build a competing
  website name registry or silently amend the frozen game account contract.
- Keep session request generations, account-change fences and captured draft base versions.
  Revalidation may retain unsaved drafts, but must not overwrite another editor's version.
  (User 2026-11-27, `docs/SESSION_COOKIES_PLAN.md`: with server session cookies, the client's background
  cookie-mirroring tickets and locks may go; the `AccountSession` request serial, the `sessionKey` fence and draft
  base versions stay.)
- Website scope follows the client proposal (`../docs/SRS.md` §5; user ruling 2026-11-26): the "sells nothing"
  and "no how to play" rules are retired. Allowed: First Class Pass information and member pages, subscription
  purchase, an affiliate marketplace, the "Aviation Community" directory, FAQ with gameplay guides. Still binding:
  no game is played in the browser; every product, partner, price, FAQ answer and guide comes from the client.
  Scope final (user 2026-12-01, `../docs/briefs/scope-final-2026-12-01.md`): web Pass purchase = Stripe Checkout +
  Billing at the store price, entitlements via backend webhooks, built only once Josh sends prices and benefits
  (questionnaire Q1/Q2); **no website ads at launch**; the contact form posts to the backend, which sends the mail over SMTP to `atc@playairplanegames.com` (D2, 2026-12-02; the website holds no mail credentials).
  Names: "Plane of the Day", "Tail Identifier", "Military Aircraft Identifier". Marketing images use no airline
  designs. Targets: LCP ≤ 2.5 s on mobile, the latest two versions of Chrome, Safari, Edge and Firefox, WCAG 2.1 AA.
  Content still owed by Josh: `../docs/questionnaire-2026-12-01.md`.
- Publishing is an Admin desk (its own repo). Demo content is nonpublishable; the demo account can't send
  photos here.
- Preserve current Site identity and audience. Native Site source/version/deploy workflow applies
  to runtime changes; do not create another Site or attach the product domain without scope.
- The site runs as a Node server (`npm run build:node`, `dist-node/server.mjs`), not Cloudflare Workers.
  Server settings come from the process environment through `lib/settings.ts` only (`web.env.example`).
  `SITE_SURFACE` may only be `public` (or unset); the server refuses anything else. Staff links go to the
  Admin host derived from this host (`lib/admin-site.ts`). There is no D1: its routes answer 503.

Use Luna for predefined implementation jobs and 6.1 Sol low/medium for complex planning/review.
Give workers separate file ownership. Review their integration, record actual verification and
commit focused checkpoints. Do not rewrite existing published history to tidy commit messages.
