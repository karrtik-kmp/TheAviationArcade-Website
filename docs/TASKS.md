| NFR-07 | Privacy: erasable accounts (gap C-3, wave 12-20) | **Website half built 2026-12-17, local commit, not deployed.** /account has a "Delete account" card: confirm step, then re-authentication when the sign-in is older than 4 minutes (password, Google or Apple popup), then `DELETE /api/me` → backend `DELETE /v1/me` (openapi `deleteAccount`, idempotent 204, erases backend data only) with the member's own token, and only after that answers ok the Firebase user is deleted and the session cleared. A backend failure leaves the Firebase user and shows the error; the router refuses the demo account (403 `DEMO_ACCOUNT`) and a changed account (409 `ACCOUNT_CHANGED`), and the browser also checks that the Firebase user still matches the session key before each step. Order in `lib/account-deletion.ts`, route in `lib/request/account-routes.ts`. Checked: typecheck, `npm test` 304/304 (5 new: success, backend failure keeps Firebase, demo refused, re-auth before erase, route with own token/demo/fence/503); on the auth emulator with no backend connected, the confirm step showed `BACKEND_NOT_CONNECTED` and the emulator still held the user. Not checked: a real delete against dev.api (needs a hosted deploy and Backend's option B erasure), the Google/Apple re-auth popups, axe on the new card. **API 0.66.0 refusals (Backend 24a1de5, mapped 2026-12-17, local, same as Admin 2d19938):** 409 `account_deleted` on edit, new version and rights is `MEDIA_ACCOUNT_DELETED` ("This photo belongs to a deleted account, so it can't be changed."); a 404 on a new upload (`POST /v1/admin/media`) is `MEDIA_ACCOUNT_DELETED` ("This account can't upload photos: it was deleted…"); the photo form shows it as an error, with no reload or retry. `shortcut:` a `version_conflict` whose message says "deleted account" maps the same until dev runs 0.66.0 (needs the new `BackendError.detail`). The website keeps no contract copy, so nothing to vendor. npm test 306/306, typecheck clean. |
# Website prototype task board

Public website repository: `H:/Work/TheAviationArcade/website`. Since 2026-11-13 (decision I-1) the Admin
desks live in their own repo, `H:/Work/TheAviationArcade/Admin`, with its own task board; the admin rows
below (desks, Store, Users, Media desk) are history here and continue there.
Unity is a read-only reference for approved branding/content. Do not create a website
folder there. Read README.md and actual Git status when resuming.

## Accepted scope and decisions

- Homepage, eight-game catalog, photographer photo proposals, and admin for Aircraft
  Identifier and Plane of the Day, preserving the existing branding.
- Product authentication: Firebase email/password and Google only. The Cloudflare preview
  is public; hosting identity must not grant product permissions.
- Callsign is the existing community player name tag. Game-account linkage and an
  authoritative Callsign claim service remain future work; do not create another registry.
- Luna handles scoped implementation; 6.1 Sol low/medium handles complex planning/review.
- Demo content/credentials remain local and nonpublishable. Browser gameplay is out of scope.
  Since 2026-11-26 (user ruling) the website scope is the client proposal: Pass pages, subscription
  purchase, marketplace, partners, ads and gameplay guides are allowed with client-supplied content
  (see "SRS requirements owned by the website" below).

The client-approved direction from 2026-10-26 is recorded in
[Approved website and military launch direction](APPROVED_WEBSITE_DIRECTION.md).
It adds admin-only community topics, member comments/reactions and admin moderation,
a separate admin subdomain, and the approved 30-aircraft Military sourcing roster.
These are implementation requirements, not a claim that those features have shipped.

## Jobs

| Job                                              | State                            | Evidence / next action                                                                                          |
| ------------------------------------------------ | -------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Existing brand, homepage and eight-game catalog  | Complete                         | Original logo/fonts, optimized preview assets, responsive layouts, search/filter/theme                          |
| Photographer proposals                           | Complete for private prototype   | Metadata, rights evidence, proposed channels, private uploads, own list and revisions                           |
| Editorial review and content prototypes          | Complete for private prototype   | Five-check approval, versioned records, audit, separate publish/schedule action and usage checks                |
| Firebase session cookies (user 2026-11-27)       | Planned; review gate passed with changes (folded in) | Replace the ≤1 h ID-token cookie with Firebase session cookies (5 days, Backend checks revocation, in-memory client, `AUTH_SESSION_KIND` switch). User accepted all defaults 2026-11-27: S3/S4 after the dev demo, S2 spike may run sooner. Plan: [SESSION_COOKIES_PLAN.md](SESSION_COOKIES_PLAN.md). Blocked on: review gate, service-account keys (user), Backend accepting session cookies (done: API 0.35.0 on dev.api 2026-11-30; prod not yet). Admin repo follows after S3 |
| Firebase project and providers                   | Providers and dev domains done   | 11-16: `airplane-games-9fe1e` replaces the retired `airplane-games-auth-20261022`. 11-26 (Identity Toolkit admin API, checked by read-back): Google and email/password enabled; `dev.`, `dev.admin.`, apex `playairplanegames.com` and `admin.` added to authorized domains (`firebase.json` matches; `www` not added, add it if it serves pages rather than redirecting). Anonymous is also on (pre-existing, left as is). Still open: the new web config in each host's env file |
| Registration, sign-in, reset and verification    | Implemented and locally verified | Firebase browser/emulator suite; live Google consent and email delivery remain a human check                    |
| Account controls and logout                      | Implemented and locally verified | Desktop/mobile menu, account page, safe return path, session-change/denial states                               |
| shadcn/ui layout (brief `../docs/briefs/layout-web-shadcn.md`) | Slices 0-1 merged 12-15; slices 2 (`/sign-in`) merged 12-15; slice 3 (`/contact`) on `layout/web`, awaiting the user's review | Slice 0: `components.json`, `app/shadcn-theme.css`, Fluent removed. Slice 1: `/account` (AccountPage, ForumStanding) on Card/Alert/Button from the shadcn CLI 4.23.1 (`cn` 0.5.2, `radix-ui` 1.6.7). Slice 2: `/sign-in` form (AuthForm) on Input/Label/Button/Alert; Apple and Google buttons keep their brand-guideline CSS. Slice 3: `/contact` form on Input/NativeSelect/Textarea/Label/Button/Alert (native select keeps the no-JS post). Next slice: the page the user picks |
| Admin and photographer isolation                 | Implemented and locally verified | Backend roles (ADR-0002) replace the allowlist; project/UID ownership, distinct-user list/photo/revision tests, stale-write rejection |
| Focused rules, auth, storage and deploy tests    | Complete                         | 32 unit tests pass; TypeScript and focused deploy-tooling ESLint pass                                           |
| Core browser/API regression                      | Complete                         | Eight workflows, concurrent retry, photo retention and narrow/light layouts pass                                |
| Locked production build                          | Complete                         | Final integrated source builds successfully                                                                     |
| README and repo guidelines                       | Updated                          | Two-terminal setup, demo seeding, local routes, Windows fallback, auth/data boundaries                          |
| Organized source commits and private publication | Complete                         | Focused implementation, verification and documentation commits; successful private deployment recorded below    |
| GitHub synchronization                           | Awaiting approval                | Local commits are complete; push to the configured GitHub remote awaits explicit authorization                  |
| Live Google sign-in / real email delivery        | Human check pending              | Do not equate emulator behavior with live provider completion                                                   |
| Shared app/web principal and Callsign linking    | Open integration                 | Apply original shared-account ruling; resolve applicable ADR-0006 policies and game contract                    |
| Backend sync (content, progress, catalog)        | Planned                          | [BACKEND_SYNC_PLAN.md](BACKEND_SYNC_PLAN.md); W1/W2 done, Military desk moves to the backend under C1 (W7/W8)   |
| Backend roles: photographer request, Users desk   | Implemented, unit-tested         | `STAFF_EMAILS` retired. `ROLES_SOURCE=backend`: roles from `GET /v1/me/roles`, /contribute request flow, admin Users section (approve/reject/block). `ROLES_SOURCE=mock` (default until the backend is hosted): `MOCK_*_EMAILS` lists, requests and Users hidden. Not yet browser-tested in either mode |
| Roles call cost                                  | Follow-up                        | Backend mode reads `/v1/me/roles` once per signed-in request against the backend's per-principal rate limit; consider a short cache before hosting |
| Backend media (wave M)                           | Implemented, unit-tested         | [MEDIA_PLAN.md](MEDIA_PLAN.md). With `ROLES_SOURCE=backend`: photographer upload/licence/versions on /contribute, admin Media section (publish/withdraw, changes waiting). Code review passed (committed `1c5f672`, `c3646b5`); no browser run yet. Rights statement v1 approved 11-04 |
| D1 submissions closed (D-2 amended 11-04)        | Implemented, unit-tested         | Member submission routes 404 `SUBMISSIONS_CLOSED` in every mode; admins read existing proposals |
| Browser QA scripts after D-2                      | Passing (mock mode, 2026-11-04)  | All suites pass against the emulator-only demo preview (`c29fd91`): api 1/1, browser 8/8, frontend-ui 64/64, firebase-auth 13+1 skip (Google), session-return 6/6, military 6/6, military-release 6/6, role-auth 10/10 under /play. Run them against `npm run demo:preview` (5186) or the same profile on 5173: a `.dev.vars` that targets the cloud project can't sign in emulator users. Lost: browser-qa POTD draft/schedule/archive step. Backend-mode browser coverage still TODO |
| Media UI follow-ups (review minors)               | Open                             | Disable the photographer's licence inputs while saving; tighten the "checks before body read" test with a throwing body stream; remove `SubmissionForm.tsx` and the earlier-submissions link with the D1 retirement |
| Public display of published images                | Contract ready, no consumer yet  | Backend 0.18.0 `GET /v1/public/media?ids=` (no token; shared per-IP budget, 60/min default) is vendored. No public page holds media ids until content links images (C1), so nothing is built yet. When it is: server-side reader batching ≤ 50 ids, cache each ImageRef until about an hour before `expiresAt`, keep serving cached refs on 429, `cdn_not_configured` = no image |
| Media description and rights-statement fields     | Implemented, unit-tested         | Backend 0.19.0 adopted (`58dc6c4`): uploads carry `X-Rights-Statement`, "State your rights" step for never-published drafts without a v1 statement, description on both screens, desk rights line and publish blocker. Code review fixes applied. Typecheck, 211/211 tests, build pass; no browser or live-backend run yet. Known: a staff 403 on owner-only routes can't tell a lapsed role from "not the owner" (fails closed) |
| Migrate D1 proposals to backend media             | Export tool built, not yet run on live data | `npm run media:export` (local and `--remote` sources, `--verify` drift check; steps in [MEDIA_PLAN.md](MEDIA_PLAN.md#migrating-d1-proposals-operator)). User rulings 11-04: no licence until the photographer grants one, credit carries over, email left out, every status except rejected, over-limit photos listed for re-upload. Remote never run. Local rehearsal 11-04 (118 entries, Backend dry run only, nothing written): no whole-run refusal; 118 `no_photographer_role` as is, 118 would import with photographer granted to the 7 owners (temporary rows removed). Next: wait for the backend on the cloud Firebase project before a remote export; then retire D1 submission code, storage and the desks' submission source |
| Dev deploy on backend roles                       | Live 11-04, user-checked admin   | Deployed version `2f93793c` with `ROLES_SOURCE=backend`, `GAME_API_BASE_URL` = the user's dev tunnel to their local backend (Firebase `airplane-games-auth-20261022`, one admin: the user's own account; the demo account's mistaken grant was revoked and the backend now refuses roles for it). Works only while the user's PC, backend and tunnel run; otherwise staff/photo areas fail closed. Fix `420ab47`: Workers reject fetch `redirect: "error"`. Revert: `ROLES_SOURCE=mock` + redeploy. Follow-up: all site calls reach the backend from one Cloudflare egress IP, so the backend's per-IP public tier is shared by every visitor; settle per-visitor limiting (or a trusted website key) with the backend before the public image read gets a consumer |
| Store catalog desk (brief Phase 1, API 0.20.0)    | Implemented, unit-tested, browser-checked locally | Brief `../docs/briefs/website-monetization-admin.md`; contract 0.20.0 vendored byte-identical. Staff-only "Store catalog" admin section: list, create (never `demo: true`; refused server-side), edit (stored kind/demo/version sent; unchanged title sent as stored), retire/restore; 409 → reload, never resent (create on an existing id = `PRODUCT_EXISTS`). Hidden and 404 `STORE_UNAVAILABLE` on `ROLES_SOURCE=mock` (backend agreed); demo account 403. No prices, nothing offered to visitors. Verified 11-04: typecheck, `npm test` 314/314, build; browser against the backend's local QA instance (:3001, `STORE_VERIFIER=fake`, demo project, seeded catalog; ignored `.dev.vars.store-qa`): list, edit a placeholder row, stale edit → conflict notice + reload + focus, retire/restore by keyboard, Escape returns focus to the opener, create 201, duplicate → id-field error, crafted demo create / bad id → 400/404, 375 px stacked with no horizontal scroll; demo-preview (mock): mock admin and demo account have no nav item (API 404 / 403). Phase 2 (purchases view) waits for backend P-D / API 0.21.0 |
| Store purchases and player pass (brief Phase 2, API 0.21.0) | Implemented, unit-tested, browser-checked locally | Contract 0.21.0 vendored byte-identical (Backend c905eea). Admin nav "Store" with three views: Products (Phase 1), Purchases (filters player/product/store/transaction ref/order id, newest first, Load more on the last search's filters; a stale cursor keeps the rows and offers "Start again"), Player pass (one player's First Class Pass "as of" the backend clock, subscriptions). Player = Firebase UID or full principal of this project only (another project refused before any backend call); never matched by email. Unknown grant types / kinds shown raw; Google tokens only as fingerprints. Search is `POST /api/admin/store/purchases/search` so a Google token never sits in a website request URL; **limit:** the Worker's outbound backend URL carries it, so it stays out of logs only while Workers tracing is off (observability is on for invocation logs only); the tunnel/backend access logs are the backend's concern. Title rule now matches the backend (trimmed, 1..100 code points, no U+0000–U+001F / U+007F–U+009F); a stored title is never refused on read. Verified 11-05: typecheck, `npm test` 346/346, eslint on the changed files (no errors), build; browser against the backend QA instance (:3001) with fake-store purchases seeded by a scratchpad script as two emulator players: list (7 rows), player filter, transaction-ref lookup (POST only), View pass (expired yearly → Not active), bare-UID lookup (active monthly), unknown player 404 copy, other-project 400, 375 px (no page overflow). Contract 0.21.1 (Backend 44c5c84, wording only): subscription `status` is the store's last report and never re-judged against the clock, so a chain with `expiresAt` ≤ `evaluatedAt` now reads "Expired <date> (store last reported: active)" (unit-tested; not re-checked in the browser); `productId` is null whenever `firstClassPass` is false, by design |
| Store: Miles packs (API 0.22.0)                   | Implemented, unit-tested, browser-checked locally | Contract 0.22.0 vendored byte-identical (Backend 87e2222). Products: kind `miles_pack` with `miles` 1..1,000,000 (create, edit; kind fixed after create; the Miles field also takes "25,000" as the desk shows it); Purchases: `{ type: miles }` grants as "5,000 Miles", kind "Miles pack" (the store product, not the game's Miles hint pack). Verified 11-05: typecheck, `npm test` 349/349, eslint on the changed files, build; browser against the backend QA instance (fresh DB, six seeded placeholders): list shows aa.miles.5000 / aa.miles.25000, create qa.miles.12500 typed as "12,500" → 201, edit aa.miles.5000 to 6000 → version 2, Purchases shows Apple 25,000 and Google 5,000 Miles grants (token fingerprint only) seeded by a scratchpad script. 0.22.1 (Apple and Google verifiers, descriptions only) vendored 11-05; the Purchases intro now says a Sandbox row still granted its contents (sandbox purchases grant in production, user ruling 2026-10-27) |
| Backend role follow-ups (API 0.15.0)             | Implemented, unit-tested         | Photographer block/unblock, Removed vs Blocked views, typed admin email shown as unverified and editable, `PHOTOGRAPHER_BLOCKED` on /contribute; contract vendored in `contracts/openapi.yaml` and checked by `tests/roles.test.mjs` |
| Production staff capabilities/MFA                | Open                             | Roles are admin/photographer only; MFA and finer capabilities remain open                                       |
| Public-launch media and privacy hardening        | Open                             | Full decode/re-encode, abuse controls, approved rights and retention/deletion workflow                          |
| Mobile loading optimization                      | Follow-up                        | Historical pre-Firebase Lighthouse: performance 82, accessibility 100, best practices 100, LCP 4.1s             |
| Server hosting (brief `../docs/briefs/website-admin-hosting.md`, revised 11-05) | A1 runtime seam, A2 Node build done; A3 (public Plane of the Day) done locally 2026-11-27, see its section | Website and Admin move to the Hostinger server as Node processes (`SITE_SURFACE`), dev sites first (`dev.`, `dev.admin.`). Plan passed the review gate with changes (11-05). Backend content gaps briefed: [briefs/backend-content-gaps-for-server-hosting.md](briefs/backend-content-gaps-for-server-hosting.md), accepted by `backend-5e`. User 11-05: demo admin stays view-only, audit desk stays; Cloudflare Workers removed with A2 (D1 desks answer 503 until A3). Backend content endpoints all built (API 0.23.0–0.26.0). Integration scenarios and start conditions: [INTEGRATION_SCENARIOS.md](INTEGRATION_SCENARIOS.md) (2026-11-13; I-1…I-3 locked 11-13, I-4…I-7 locked 11-16 in [intent/hosting-dev-demo.md](intent/hosting-dev-demo.md): dev sites are Josh's demo with his real content loaded by a Backend script, D1 exported then deleted after the demo works, Firebase project now `airplane-games-9fe1e`). **Website trimmed 2026-11-13 (I-1):** `/admin`, every admin API route, the Store/Users/Media/Military desks, media publish/withdraw, the `admin` sign-in audience and `lib/surface.ts` removed; the Node server accepts only `SITE_SURFACE=public` (or unset); staff links go to the Admin host derived from this host (`lib/admin-site.ts`; none on local hosts); the demo account lands in the player area. The Admin port is in the Admin repo (`fad55cc`, `37be738`, `a129b27`). Admin steps trimmed from the browser suites 2026-11-17. Still to trim: unused `.admin-*` rules in `app/globals.css`; the Military `EditorialStore` code (`lib/editorial/store.ts`, `lib/military.ts`) goes with A3. Next: A3 here = the public Plane of the Day read on the backend (`GET /v1/public/plane-of-the-day`). Since Backend
API 0.27.1 (dev demo waiver, 2026-11-16), its image may have `licenceName: null` and an empty `factualSource`: show no
licence or source line then, never a placeholder; the desks' A3 is in the Admin repo |
| Military readiness desk and batch release        | Implemented and locally verified | Client's 31-question sheet, stages, release checks, sample Trips; EditorialStore seam (W1); Trainee short       |

## Verification contract

README.md contains the supported commands. Run source checks, then browser suites
against local Firebase Auth/D1/R2 emulation. Suites mutate local fixtures and should
run sequentially. Evidence JSON must describe passes, failures and skipped provider
checks honestly. No credentials, session tokens or real private data belong in evidence.
The Google helper script is blocked by the local auth harness; provider authentication
is not established by that case.

Preserve `.dev.vars`, database state and credentials outside Git. Generated dependencies,
runtime caches, builds and publication archives are ignored. Restore only known task-owned
artifacts; do not discard unrelated work. Make focused commits without rewriting published history.

## Publication checkpoint

The Firebase runtime checkpoint is `22d6e332df8e22afd9e074f0ed4bce1f4d6f7b77`.
Deployment `appgdep_6ada24c613d88191a1105d4f8e9df4f0` succeeded on 2026-10-22,
using environment revision 2. This supersedes runtime `ddd569f` and its earlier
deployment. Later documentation-only commits do not change the deployed implementation.

The source changes are organized as:

- `7d848c9` — Firebase email/Google account flows, staff/contributor controls and local setup tooling.
- `82f4551` — JWT/account tests, distinct-user browser verification and current workflow evidence.
- `22d6e33` — README startup instructions, Firebase guide, account/security scope and repo guidelines.

The same [private website](https://airplane-games-community-prototype.givingstar7.chatgpt.site),
[admin](https://airplane-games-community-prototype.givingstar7.chatgpt.site/admin) and
[photographer portal](https://airplane-games-community-prototype.givingstar7.chatgpt.site/contribute)
retain their owner-private audience. No product domain or public launch was changed.

Public navigation retains native anchors because an earlier production audit reproduced a
Vinext beta prefetch issue. Historical Lighthouse/production-smoke artifacts predate the
Firebase integration unless their evidence explicitly records a later source checkpoint.

## Direct Cloudflare checkpoint (2026-10-23)

The user chose Cloudflare hosting first; Vercel bootstrap is saved separately in
commit `590a271` on `codex/vercel-setup`. Bunny Storage uses zone
`aviation-arcade-website`, Frankfurt (`de`). The Cloudflare connection switched
to account `049215df8c62c566983633f79093452c`; a fresh D1 database was created and its
three-table schema verified there. Runtime checkpoint `8ea2c22` passes TypeScript,
27 tests, production build and direct deployment dry run. The live Bunny upload,
identical-byte download and deletion passed using ignored `.dev.vars.cloudflare`.

The default-deploy correction is committed as `55bf91b`: portable builds restore the Bunny
Wrangler pointer, and `npm run deploy` rebuilds/prepares and supplies the ignored secrets file.
All 31 unit tests, TypeScript, focused ESLint, production build, wrapper dry run and bare
Wrangler dry run passed. A live deployment through the new command succeeded.

Worker `aviation-arcade-website` is live with D1/Bunny, production Firebase and encrypted
password/staff bindings. The user replaced the saved test staff address with a real email;
that deployed-secret update created deployment `9b99864e-c961-4d62-86d0-536bdefe6966`,
version `3685f364-23a2-45b2-8e1f-8ea8b60cc21b` at 100%. App code is checkpoint `55bf91b`.
At that checkpoint, the protected hostname was enabled, previews were disabled, and there were no custom domains
or R2 bindings. Firebase authorized the exact host
`aviation-arcade-website.karrtik-kmphitech.workers.dev`, preserving live existing domains.

The user approved and the agent configured Access organization `Airplane Games prototype`,
exact-host app `77c80c6f-1612-4726-bb7e-4c354202ac57`, an OTP provider and a reusable allow
policy restricted to the selected real email. Read-back matched before enabling the URL.
Six unauthenticated route probes redirect to Access and its email form loads successfully.
The user confirmed both Access and website Firebase sign-ins worked. Credential-free evidence
is in `docs/evidence/cloudflare-access-smoke.json`; full upload/editorial browser regression
on this host remains unverified.

The protected-host source target persists `workersDev: true`, defaults to false when absent,
and keeps previews disabled. All 32 tests, focused ESLint and the protected-target Wrangler
dry run pass. The original owner-private Site remains available and no product domain changed.

The official Cloudflare agent setup is complete: 19 global Codex skills, authenticated
Cloudflare MCP, and a verified read of the intended account. The user retained Wrangler
instead of the optional beta `cf` CLI. Progress was synchronized with the parallel
default-deployment chat: it completed the five build/deploy files, while this chat handled
host/access setup and these deployment records. See [Cloudflare setup](CLOUDFLARE_SETUP.md).

## Contributor form alignment (2026-10-23)

Corrected the radio/checkbox alignment in **Rights & proposed use**. The shared text-field
selector also matched these native controls, applying 46px minimum height and text-field
padding. It now excludes radio/checkbox inputs; choice controls keep an 18px box, no padding
and a consistent 9px label gap. The mobile header can wrap when its account controls and
wordmark exceed the available width, eliminating the observed 320px horizontal overflow.

Local Chrome checks passed at 320, 390, 768, 958, 1024 and 1440px in both themes:
all 13 controls aligned, no horizontal overflow, textarea sizing retained, radio exclusivity,
channel/game/consent selection and keyboard Space toggling passed, with no page errors.
TypeScript, all 32 existing tests and the production build passed. Browser checks used the
demo Firebase Auth emulator; the original local settings were restored byte for byte.
See [verification evidence](evidence/contributor-alignment-qa.json) and
[corrected desktop form](evidence/contributor-alignment-desktop-dark.png).

The live site is not updated yet. Automatic approval review rejected the pre-deployment
remote Worker configuration read as outside the request's authorized account access.
Remote inspection/publication requires user approval; no deployment was attempted.

## Public Cloudflare preview (2026-10-23)

The user explicitly approved removing the Cloudflare email-code gate and making
[Airplane Games Preview](https://aviation-arcade-website.karrtik-kmphitech.workers.dev)
public to anyone with the link. Deleted exact-host Access application
`77c80c6f-1612-4726-bb7e-4c354202ac57`; API read-back confirmed it is absent.
This supersedes the private-host access state above. The original managed Site remains private.

The Worker route remains enabled; version-specific preview URLs remain disabled. Removed the
deleted app metadata from the source target. Firebase account and staff authorization remain
active: five public page shells and an image return 200 without the Access gate, anonymous
account state has no user/staff session, and six private API probes return 401. Evidence:
`docs/evidence/cloudflare-public-preview-smoke.json`. No runtime upload was needed for this
Cloudflare access-setting change. Signed-in upload/editorial regression remains pending.
The five existing deployment regression tests and `git diff --check` pass after the source
target update.

## Resettable demo workspace (2026-10-23)

Added `/demo`, a Firebase-backed preview with general preferences, service scenarios, imported
game content, daily-feature drafts, illustrative submission-review states and website/service
status. The importer records metadata provenance and hashes from the Unity project: 31 client
Identifier questions, five POTD entries and all eight registry entries including the gated
Commercial/Military split. Game preferences, hints, rank thresholds, local-midnight rules and
deferred monetization retain the current source values. Photos and publication rights are not copied.

The demo sign-in can prefill explicitly configured sample credentials. Its actual namespaced
Firebase UID is blocked from live contributor/editorial APIs and staff access; `/admin` and
`/contribute` lead it to the demo instead. Browser drafts are validated, scoped to the account,
saved explicitly and resettable. Real account/session verification remains Firebase.

Local `npm run demo:preview` uses a separate emulator profile on port 5186 and does not alter
`.dev.vars` or provision a hosted account. All **36/36 unit tests**, TypeScript, focused lint
and production build pass. **8/8 Chrome checks** pass with no page errors: demo prefill/login,
server live-data denial, save/reload/reset, catalog/filtering, POTD/review draft persistence,
no content API writes, distinct-account isolation, and all sections at 320/390/768/1440px in
light/dark themes. Screenshots were visually reviewed. The pre-existing AccountPage effect
lint error and AuthForm navigation warning were observed and left out of scope.

The user subsequently approved the exact hosted demo account, public sample credentials,
encrypted Worker bindings and deployment. Provisioned `demo@airplane-games.test` in Firebase
project `airplane-games-auth-20261022` without staff privileges or a verification override.
The runtime checkpoint is `feb4cba`, deployment `b99b08b5-e08c-4449-b156-a2afdc5c4b98`,
version `bccfe168-5004-4557-98ad-3416ccf57d06` at 100%. Read-back confirms the actual UID
restriction and encrypted demo credential bindings. The current public audience, D1, Bunny,
staff allowlist and disabled version-specific previews remain intact.

All **8/8 hosted Chrome checks** pass with zero page errors: anonymous gate, real Firebase
prefill/login, save/reload/reset, denied live-data APIs plus `/admin`/`/contribute` redirects,
imported content/filtering, local POTD/review drafts with no content API writes, all five
sections at 320/390/768/1440px in both themes, and sign-out followed by anonymous 401.
The first browser probe preceded rollout propagation; fresh page/asset probes and the complete
rerun passed. No production content was written. Hosted screenshots were visually reviewed.

See [demo setup](DEMO_PREVIEW.md), [local evidence](evidence/demo-workspace/qa.json),
[hosted evidence](evidence/hosted-demo-workspace/qa.json) and the
[inherited dependency advisory assessment](evidence/demo-workspace/dependency-audit.md).
The audit is not clean; the identified vulnerable server/image/gRPC paths were not found in
the generated Worker. Updates remain a separate compatibility checkpoint, review 2026-10-30
and before a production-domain launch. No new shared game identity or browser play was introduced.

## Contributor refresh and spacing fix (2026-10-23)

Runtime checkpoint `6562e35` stops same-account focus/visibility/token checks from
replacing the contributor UI or automatically fetching the submissions list again.
Loaded rows remain visible during manual refresh, unsent drafts remain mounted,
and writes wait for account validation. Firebase identity changes and failed
validation continue to hide private data; a failed-check retry stays gated until
confirmation succeeds. Contributor-scoped spacing now separates the hero, tabs,
heading and empty state, with responsive padding down to 320px.

Reviewed with separate implementation, layout and session-review subagents. The
original browser repro failed on background-check visibility and manual-refresh
row visibility; the focused regression is now 13/13. An isolated checkout of the
runtime checkpoint passes TypeScript, 32 unit tests, production build and the
Cloudflare deployment dry run. Full local auth regression: 13 passed, one Google
provider check skipped, zero failures. This does not establish live Google login.
Evidence and responsive screenshots: `docs/evidence/submissions-ui/`.

The live preview has **not** been updated by this task. Automatic approval review
rejected publishing because the page-fix request did not explicitly authorize
updating the shared Cloudflare service; deployment awaits the requested approval.
The tested release is retained in ignored `outputs/submissions-release-6562e35`.
Unrelated demo-workspace changes in the shared checkout are excluded from it.

## Demo account reverted to view-only admin samples (2026-10-23)

At the user's request, the `/demo` workspace and its browser-saved edits were removed: imported
game snapshot, editable settings, POTD/review drafts, `demo:import` and the Account page card.
The demo login remains and now opens a view-only `/admin` showing only the earlier Load demo data
drafts (Aircraft Identifier and Plane of the Day). Submissions and Activity are hidden; server
403 denial for the demo UID is unchanged. The phone editor overflow (warning bar forcing a wide
grid column) is also fixed for staff. TypeScript, 35 unit tests, production build and six local
browser checks pass; see [demo setup](DEMO_PREVIEW.md). The view-only implementation
was committed as `1a01cf5`; no hosted deployment is established by those local checks.

## Role sign-in and base-path corrections (2026-10-23)

Admin, photographer and player now enter through `/admin/sign-in`,
`/contribute/sign-in` and `/play/sign-in`. The legacy `/sign-in` forwards to the
appropriate audience, retaining safe return destinations. Only the admin entry
advertises the configured read-only demo login. Server staff/ownership checks and
account-change protections remain in force regardless of the selected entry point.

`SITE_BASE_PATH` configures the build-time URL prefix. Native links, API calls,
images and full-page navigation accept unprefixed app paths and add that prefix
once at the URL boundary. The helper no longer guesses that a route matching the
prefix has already been prefixed; `/play` as a prefix correctly produces
`/play/play` and `/play/play/sign-in`. Browser pathnames are converted back with
`appPath`; framework server redirects receive app paths.

The new player screen is explicitly a sample. It no longer fabricates linked app
accounts/dates or claims that website and game identities already match. App
profile linking is coming soon and will use the existing Callsign. No new name
registry or game-account integration was introduced.

Verification: TypeScript, a production build with `/play`, and 43 unit tests pass, including regressions for
`/admin`, `/contribute` and `/play` prefix collisions. Seven Chrome workflows pass
against the dedicated loopback preview with the actual `/play` prefix: audience
entry/demo visibility, anonymous and legacy redirects, signup/email verification,
honest player preview/assets, photographer filter return/logout, non-staff admin
denial, and read-only demo login. No page errors, failed assets, unprefixed
fonts/media or external requests were recorded. The throwaway emulator account was
deleted after the run. Evidence and screenshot: `docs/evidence/role-auth/`.

Lint remains at the inherited 18 errors and 18 warnings; this checkpoint does not
claim a clean lint baseline. Live Google consent and real game linkage remain
untested. README.md documents the role URLs, prefix setting and reproducible test.
This work is a local source checkpoint; it does not publish a hosted deployment.

## Public sign in layout and destination context (2026-10-26)

Public sign-in now uses a compact brand header, the existing aircraft photograph beside
the desktop form, and a form-first mobile layout with the photograph hidden. Existing
cream/navy/brass/action tokens and Jost/Barlow/Poppins are unchanged in both themes.
The form no longer asks visitors to choose a role. Legacy audience links keep their area;
safe return paths keep the original action, query and fragment. Direct public sign-in
returns home. Password reset retains email and destination, omits the Google control,
and the password field has an accessible visibility toggle. Mode switches are disabled
during requests. Staff entry and read-only demo permissions remain separate.

The browser regression exposed that the prefixed homepage requires `/play/`, while
`/play` returns 404 in this framework. `sitePath("/")` now keeps the trailing slash;
unit tests cover root hosting and colliding `/admin`, `/contribute`, `/play` prefixes.

Verification: TypeScript, 45 unit tests and the production build pass. Ten Chrome
workflows pass under an actual `/play` prefix, covering audience context, anonymous
guards, 320/390/768/1440px layouts in both themes, recovery, password visibility,
signup/verification, player preview, contributor filter return, direct/unsafe homepage
return, non-staff admin denial, and read-only demo permissions. No page exceptions,
failed static assets, unprefixed assets or external requests were recorded.
Focused runtime ESLint reports no errors and one existing-pattern `img` optimization warning.
The focused code review found no actionable regressions.

Evidence: [browser results](evidence/signin-refresh/qa.json),
[desktop light](evidence/signin-refresh/signin-light-1440.png),
[mobile dark](evidence/signin-refresh/signin-dark-390.png), and
[Lighthouse summary](evidence/signin-refresh/lighthouse-summary.json).
The local built-page mobile audit measured performance 82, accessibility 100 and best
practices 100; LCP 4.1 seconds misses the 2.5-second target. That run used the
auth-unconfigured state and does not establish hosted Core Web Vitals or live Google login.
Full audit reports remain under ignored `outputs/signin-refresh/`.

The local Auth Emulator restart required refreshing only the ignored demo profile's
account reference. Final browser checks ran on an isolated source snapshot with the
fresh fixture, preserving the user's running source servers. The isolated contributor
database was empty; this auth/layout suite does not establish full submission-list or
editorial regression. The throwaway browser account was deleted after testing.

The approved future scope is in `APPROVED_WEBSITE_DIRECTION.md`. Shared game identity,
app-return handoff, hostname separation, forum features and Military editing/delivery
remain pending. This checkpoint does not publish or change domain configuration.

## Tab return keeps the page; role-based editorial entry (2026-10-26)

Switching back to a tab used to set the account state to loading for every focus,
`visibilitychange` and `pageshow`. `/admin` unmounted into "Checking account…", lost focus
and input, then refetched submissions, content and audit; each switch also re-sent the ID
token. Now a same-user re-check runs in the background and the page stays. Focus and
visibility count as one return, at most one check per 60 seconds (`shouldRecheckOnReturn`);
a back/forward-cache restore always checks. An unchanged ID token is not re-sent; if the
server reports no session while Firebase still has the user, the token is mirrored once more.
A different Firebase user, sign-in/out events and any 401/403/409 still block and clear private
data immediately. The server remains the only authority: `/admin` layout runs
`requireArea("admin")` and every `/api/admin/*` handler calls `staff()`.

Editorial entry points follow the server's `isStaff`: the footer "Editor workspace" link and the
account-page editorial wording are staff-only (the account menu and destination card already were;
the demo login box was already editor-page-only). Removed the submission form's now-unused
revalidation workaround.

Verification: TypeScript, 46 unit tests and the production build pass. New
`scripts/session-return-qa.mjs` passes 6 Chrome checks on the emulator-backed demo preview
(port 5186): repeated tab switches send no account/session/admin requests and keep the mounted
workspace; a forced re-check is one `GET /api/account`; a cleared cookie is restored without
blanking; staff see the footer link; sign-out in another tab clears the workspace; a photographer
sees no editorial link or wording. The same script fails 4 of 6 on the previous code.
`role-auth-qa.mjs` (unprefixed, port 5186) passed 9 workflows, then failed the read-only demo
check: the running preview denies the demo account on the previous code too (stale demo account
reference after an emulator restart), so it is environmental. `test:auth` was not run: it requires
port 5173, which was serving the cloud project. No live Google login or cloud behavior was tested.

## Military readiness desk (2026-10-27)

Staff now have **Military readiness** in `/admin`: the approved 30-aircraft roster in its
14/6/4/3/3 rank slots, each tracked through Missing photo → Rights checked → Content prepared
→ Previewed → Approved. A rank-coverage table counts each stage, inherits earlier ranks
and shows whether ten different approved aircraft exist for a Trip. Packages advance one
stage at a time and may step back; each stage needs its own evidence (photo source and
permission/attribution; https identity reference, answer, aliases, three distinct wrong answers
that never match an alias, hint, reveal; mobile crop; full preview checklist). An approved package
is locked until stepped back. Approval records a decision only: nothing is published, and
Military stays Coming Soon.

Packages are `editorial_records` rows with `kind='military'`, so **no schema migration** is
needed; the existing content list now selects only `identifier`/`potd`. Writes use the
existing base-version check and batched audit row (`military_<stage>`), require `staff()` and
same origin, and accept a contributed photograph only if it is a real submission approved for
game use (guarded again inside the write). The roster is code (`lib/military.ts`): replacing an
aircraft needs client approval and keeps its rank slot. The demo account does not see the desk.

⚠️ "Military Clipper Card mapping" is required by the brief but is not defined in the design docs
or the Unity project. It is a checklist confirmation only until its format is supplied.

Verification: TypeScript, 53 unit tests (7 new in `tests/military.test.mjs`), focused ESLint and
the production build pass. `scripts/military-qa.mjs` passes 8/8 Chrome checks on the
emulator-backed demo preview (port 5186) with zero page errors; one earlier run's 320px overflow
was a measurement before layout settled, and it passed on two later runs. Evidence:
[results](evidence/military-readiness/qa.json), [desktop](evidence/military-readiness/military-desktop-light.png),
[390 dark](evidence/military-readiness/military-dark-390.png), [320 roster](evidence/military-readiness/military-roster-320.png).
Hosted D1 and live sign-in were not tested; nothing was deployed.

## Military batch release (2026-10-27)

The Military desk now ends in **Batch release**. A release is refused unless every roster slot
is approved (rank coverage), every rank can form a Trip of ten different aircraft, and every
aircraft has a stored photograph that is a real contribution still approved for game use and
not reused for another aircraft (asset validation, checked by file digest on the server).
Licensed photographs must therefore be added through Contribute and approved so the file is
stored; a license link alone does not pass.

Staff open **sample Trips**: one per rank, ten different approved aircraft (the rank's own new
aircraft first, then earlier ranks), each showing the photograph, the four shuffled options and the hint.
They can be reshuffled. This is a read-only staff preview, not a playable quiz. Releasing requires
confirming the previews, and the server refuses a release whose package versions differ from the
previewed ones (`basis`), a stale release pointer, or a batch identical to the current release.

Each release is an immutable `editorial_records` row (`kind='military_release'`) snapshotting
all 30 packages with their versions and photo digests. A pointer row (`kind='military_pointer'`)
names the current release and the earlier ones; **Restore release N** makes the previous release
current again without deleting the replaced one. Both writes are versioned, guarded in SQL
against package or photograph changes since the checks, and audited (`military_released`,
`military_release_restored`). No schema migration. A release is a record only: nothing is
delivered to the game or published, and Military stays Coming Soon.

Verification: TypeScript, 56 unit tests (3 new), production build. `scripts/military-release-qa.mjs`
passes 7/7 Chrome checks on the emulator-backed demo preview, twice in a row and in either order with
`military-qa.mjs` (8/8, now compared against stored state instead of an empty database), with zero
page errors. Focused ESLint reports no new findings; the existing `AdminApp` effect lint error predates
this change. Evidence: [results](evidence/military-release/qa.json),
[desktop](evidence/military-release/military-release-desktop.png),
[390 dark](evidence/military-release/military-release-dark-390.png),
[320 light](evidence/military-release/military-release-light-320.png). Hosted D1 and live sign-in were
not tested; nothing was deployed.

Still open for Military: delivery of the current release to the game (format and endpoint are
not defined by the Unity project); selecting Trips by unique aircraft family in the game; the
⚠️ Clipper Card mapping definition; final photograph permission checks; real photographs for
all 30 aircraft.

## Military uses the client's sheet (2026-10-27)

The 30-aircraft roster above (14/6/4/3/3, post-war fixed-wing only) was **not decided by the client**;
it came from an earlier Claude session. It is withdrawn. The Military desk now holds exactly the
client's sheet `docs/Military Airplane Identifier v1.xlsx` (2026-10-26): **31 questions**, ranked as
supplied (Trainee 6, First Officer 5, Captain 6, Check Airman 8, Chief Pilot 6), including the WWII
aircraft, helicopters and the aircraft that appear at several ranks (Typhoon ×3, AW139 ×2, T-28 ×2).
Ids are the game's import ids (`mil-a1`…`mil-a31`, sheet row order), so the website and Unity v2
now share a key. The C-17 (row 5) came without its photograph; the editor says so.

- The answer and three wrong answers are always the sheet's: the editor shows them read-only and the
  server replaces whatever a browser sends (`clientContent`). Hint, reveal and aliases were never
  supplied, so they are no longer asked for and are stored empty.
- The photographer from the sheet prefills Attribution (empty for rows 14, 23, 25, 26).
- Trips follow the game's dealer (`InProcessMockBackend.BuildDeck`): up to 6 questions at the rank,
  the rest from lower ranks, topped up from the rank itself, never from higher ranks, never a question
  twice. Repeated aircraft are allowed, as in the game.
- Consequence: **Trainee has 6 questions, so no Trainee Trip can be dealt and a release is refused**
  until the client supplies at least 4 more Trainee questions. Release and restore stay implemented
  and unit-tested on a synthetic roster.
- Packages saved under the old slug ids are ignored. Local D1 still holds release records made from
  the old roster during QA (releases 1-5); hosted D1 never had any because that commit is not deployed.

Verification: TypeScript, 58/58 unit tests (`tests/military.test.mjs` rewritten, 12 tests), production
build. On the emulator-backed demo preview (port 5186), `scripts/military-qa.mjs` passes 9/9 and
`scripts/military-release-qa.mjs` passes 6/6, alternated twice in each order, zero page errors.
Evidence: [results](evidence/military-client-sheet/qa.json),
[desk](evidence/military-client-sheet/military-desktop-light.png),
[release](evidence/military-client-sheet/military-release-desktop.png),
[390 dark](evidence/military-client-sheet/military-release-dark-390.png),
[320 light](evidence/military-client-sheet/military-release-light-320.png). Hosted D1 and live sign-in
were not tested; nothing was deployed.

Client to confirm (Josh): 4+ more Trainee questions; the C-17 photograph; photographer names for rows
14, 23, 25, 26; whether the same aircraft may appear more than once in one Trip; what the Military
Clipper Card mapping is.

## Military desk behind EditorialStore (2026-10-29, brief W1)

The Military desk's reads and writes moved out of `app/api/[...path]/route.ts` into
`lib/editorial/`: `store.ts` (the interface, typed errors and the release rules every adapter shares),
`d1-store.ts` (the existing SQL, moved) and `memory-store.ts`. The route handlers are now short calls
that turn store errors into the same HTTP errors and messages as before. This is the seam the backend
adapter (W7) plugs into once the backend owns editorial content (C1, D-2).

- **A release is two steps (user, 2026-10-29).** `upload` records an immutable candidate ("uploaded",
  listed but not live). `activate` makes it live only if none of its package versions or linked
  photographs changed since the upload: the guard compares against the candidate's stored snapshot,
  including each contribution's version. Each step writes one audit event, so a release leaves two.
  "Release batch" still does both in one click; if another editor wins in between, the candidate stays
  visible and the desk offers **Make release N live** while it still matches the packages.
- The releases list in `GET /api/admin/military` now carries `status` (`uploaded` | `released`).
  New route: `POST /api/admin/military/releases/activate` `{ release, pointerVersion }`.
- A refused release still returns its reasons: `HttpError` gained an optional `errors[]` that
  `failure()` emits.
- Restore is unchanged: it moves the pointer without re-checking rights (open question in the brief).
- `tsconfig.json` allows `.ts` import suffixes so `node --test` can load the store modules.
- `tests/editorial-store.test.mjs` runs one contract suite (11 cases) against the memory adapter and
  the D1 adapter over `node:sqlite` with the real migration (`tests/support/d1-sqlite.mjs`). The
  release cases use a 10-question synthetic roster; the client's sheet still cannot fill a Trainee
  Trip (C13 is still waiting on Josh, so that block stays).

## One sign-in check per request and a declared route table (2026-10-29, brief W2)

- `lib/request/principal.ts` resolves who is asking once: the session cookie is parsed once and the
  Firebase token verified once (an admin save used to verify it four or five times). Staff, demo and
  the session key come from that one result. The member's token is kept as a `Bearer` that never
  serializes, ready for forwarding to the backend (W6). Pages (`currentViewer`), `/api/account` and
  the API all use it; `getProductUser`, `identity()`, `isStaff()` and `staff()` are gone.
- `lib/request/routes.ts` lists every API route with its audience (public, member, owner, staff) and
  whether it is a mutation. `lib/request/router.ts` runs the checks in one order: sign-in (guest 401,
  demo 403 DEMO_ACCOUNT), the account fence (409 ACCOUNT_CHANGED), staff (403), same-origin for
  mutations (403), then the handler. Public routes never verify a token. `app/api/[...path]/route.ts`
  only wires the Worker bindings in. HTTP errors and responses live in `lib/errors.ts`.
- Observable changes: a signed-out cross-origin submission POST/PUT now gets 401 instead of 403
  (both refuse); an unreachable Google key service now gives 503 instead of 500. Unchanged: a guest
  or demo request with a stale `X-Account-Session` still gets 401/403, and unknown paths under
  `admin/` still answer 401/403 before 404.
- Tests: `tests/principal.test.mjs` (6) and `tests/router.test.mjs` (9, an audience matrix generated
  from the table, run in Node over the memory store and the D1 shim).

Verification (W1 + W2): TypeScript; 95/95 unit tests (`npm test`). Against `npm run demo:preview`
(port 5186, Auth Emulator): `api-qa` 1/1, `session-return-qa` 6/6, `role-auth-qa` 10/10 (no prefix),
`military-qa` 9/9, `military-release-qa` 6/6. The vinext production build completes with these
changes in a clean worktree; in this checkout it stalls at its first step, as it does without them.
Hosted D1, live Google sign-in and the 22.13 Node floor were not tested; nothing was deployed.

## Backend sync plan committed (2026-10-29, brief W3)

[BACKEND_SYNC_PLAN.md](BACKEND_SYNC_PLAN.md) is re-scoped to the user's rulings and committed. Changed
from the 2026-10-28 draft: the backend owns game content (C1, D-2), so the website-written
`content-release.v1` package and the Bunny push are dropped and the desks become backend admin API
clients; the game shows the UGS copy first (C3); Cloud Code is adopted but outside purchases (C4); the
backend owns `POST /v1/trips` (C5); Field Award progress, Go Around and Logbook are backend-recorded
(C12); the catalog comes from Unity via the backend (D-5). It records the website's two seams
(`RequestPrincipal`/`BackendClient` and `EditorialStore`) and lists the open questions from the
website brief. **Military desk status:** works on D1 behind `EditorialStore`; to be migrated to the
backend (W8) once the backend has releases and a home for preparation evidence.

## Draft session out of AdminApp (2026-10-29, brief W5)

`lib/editorial/draft-session.ts` now holds the admin desk's request rules with no React: the base
version captured when an item is opened (a refreshed list never moves it), saves that send it and
adopt the server's version only on success, a 409 that keeps the local form and refetches, 401/403/
ACCOUNT_CHANGED that block the desk, and a generation counter so a response from before an account
change is dropped. Release, activate and restore carry the live pointer version the desk last showed.
`AdminApp` and `MilitaryWorkspace` keep their React state and call it; the inline `requestJson`,
`handleMutationError` and base-version state are gone.

Verification: TypeScript; 103/103 unit tests (`tests/draft-session.test.mjs`, 8 new). Against
`demo:preview`: `military-qa` 9/9, `military-release-qa` 6/6, `demo-admin-qa` 6/6. The first
`military-qa` run after the change failed four checks; with the change stashed it passed, and with it
restored it passed again, so the failure was not reproduced (most likely Vite reloading the page when
it first served the new module). `browser-qa`: its catalog check expected 7 cards and is corrected to
8; the first four checks pass, and the contributor step is refused by the 30-proposals-a-day limit,
which today's release QA runs used up in local D1. That step was not re-run.

## Submissions and content desks out of the route table (2026-10-29, brief W4)

- `lib/d1/kernel.ts` is the one implementation of "bump the version, compare-and-set, write the audit
  event in the same batch". Submission revisions and reviews, content saves and Military package saves
  use it.
- `lib/submissions/d1.ts` holds photographer submissions (they stay on the website, D-2): retry-key
  replay, the 30-a-day limit, owner-only revision, the ambiguous-acknowledgement reconciliation
  (unchanged), reviews and the demo loader. The route keeps the form and photo parsing.
- `lib/editorial/content.ts` + `content-d1.ts`: the Aircraft Identifier and Plane of the Day desks
  behind a `ContentStore` (list, create draft, save, featured), with the publishing rules and messages
  unchanged. D1 is the only adapter, on purpose: under D-2 this content moves to the backend, whose
  adapter replaces it. One change: creating a draft whose source photograph changed between the check
  and the insert now gives 409 instead of a 500.
- Tests: `tests/submissions.test.mjs` (7) and `tests/content-store.test.mjs` (7) over the D1 shim.

Verification: TypeScript; 117/117 unit tests. Against `demo:preview`: `api-qa` 1/1, `demo-admin-qa`
6/6, `military-qa` 9/9. `submissions-ui-qa` was not run: it is fixed to port 5173 and needs the
emulator profile there, while this checkout's `.dev.vars` points 5173 at the real Firebase project.

## Frontend review fixes (2026-10-29)

Fixed the five frontend review findings: explicit accessible primary hover tokens in both themes,
the photographer page's missing skip target, heading focus after sign-in/register/recovery mode
changes, honest App release details labels across desktop/mobile/game-detail links, and current
privacy copy describing public browsing plus Firebase email/password and Google account features.
The unused local Sites mock hosting sign-in adapter is disabled; no ChatGPT sign-in is needed.
Product account authorization and Firebase provider behavior are unchanged.

The local preview was recovered with a single Vite process using the documented sites-env preload,
then warmed through the Vite client, auth-config and homepage endpoints. Cold compilation and
configuration restarts must finish before browser checks; the QA waits for hydrated account/form
controls before keyboard/touch actions. No hosted deployment or audience setting was changed.

Verification: TypeScript; 117/117 unit tests; production build; 64/64 browser checks across seven
public routes at 320/768/1024/1440 pixels in light/dark themes, plus 390px iPhone 13 Chromium touch
emulation. No horizontal overflow or browser exceptions/console errors. Verified contrast at rest
and hover, keyboard mode focus, the photographer skip link, catalog filters/empty/reset, mobile
navigation/Escape and disabled legacy hosting sign-in endpoint (404). Receipt:
[frontend-ui-qa.json](evidence/frontend-ui-qa.json). Screenshots are in outputs/frontend-ui-qa/.
No live Google authentication or real account creation was performed.

Focused ESLint is clean for AuthForm, information/game routes, Vite config and the new QA script.
The touched PublicShell and SubmissionForm retain their pre-existing six lint errors and five
warnings; linting HEAD via stdin reproduced the same rules/lines. Those existing issues were not
introduced by these fixes.

## Player progress from the backend (2026-10-29, brief W6)

Work now happens in `E:\TheAviationArcade\website`; the H: disk is failing.

- `lib/request/backend.ts`: `backendClient` calls the game backend server-to-server with only
  `Authorization: Bearer <the member's Firebase ID token>`, with no cookie and no service secret. It
  refuses redirects and has an 8 s timeout. With no `GAME_API_BASE_URL` it is "not connected". Errors
  keep the backend's status, stable `error.code` and `Retry-After`.
- `lib/progress/`: `ProgressSource` with the backend's `Progress` contract (openapi 0.4.0, strict,
  `version` included per D-1), `httpProgressSource` over `GET /v1/me/progress`, and a labelled,
  deterministic sample used only with `PROGRESS_SOURCE=mock` in a development build. Answers map to
  progress, no player yet (404 `player_not_found`), sign in again (401), unavailable (429/503/426,
  network, or an off-contract body) and not connected. The website never calls `PUT /v1/me`.
- `/play` shows those states. The name tag, games played, best streak, recent games and the linking
  copy are gone: the backend has no contract for them. `lib/player-mock.ts` is deleted.
- The website does not send `X-Client-Version`. Once the backend sets a minimum build, its answer is
  426 and the page says progress is unavailable, until the backend decides how web callers are
  treated (open question in the plan).
- `role-auth-qa`'s player check now asserts the honest "Not connected" page instead of the old sample.

Verification: TypeScript; 127/127 unit tests (`tests/backend-client.test.mjs` 5, `tests/progress.test.mjs`
5; a missing `Retry-After` header read as 0 s was caught and fixed). From E: against `demo:preview`:
`session-return-qa` 6/6, `role-auth-qa` 10/10; `/play` checked in a browser (Not connected). Not tested
against a running backend. `npm run build` completes on E: in 26 s, including deploy preparation (nothing
deployed); the earlier stalls happened only on the failing H: disk.

## Catalog contract vendored (2026-10-29, cross-repo XW1)

- `contracts/catalog.v1.json` is a byte copy of the backend's committed file (B2, `16351d0`);
  `.gitattributes` keeps it LF and `contracts/README.md` gives the copy rule.
- Every `lib/catalog.ts` game has a `backendId` (Military: `aircraft-identifier-military`; its URL
  slug `military-aircraft-identifier` and internal id stay website-local) and a `submissionCategory`,
  which replaces the contributor form's own slug-to-category map.
- `lib/rules.ts` exports `gameSlugs`, the enum the submission schema uses.
- `tests/catalog.test.mjs` (5): module ids equal the catalog's as a set and in ticket order, Military's
  slug and id, unique slugs, and the submission enum equals the catalog slugs.
- Also fixed a flaky assertion in `tests/submissions.test.mjs` that depended on two audit events
  having different timestamps.

Verification: TypeScript; 132/132 unit tests, five runs in a row; `npm run build` on E:.

## One rank list from the catalog (2026-10-29, cross-repo XW2)

`lib/catalog.ts` exports `ranks` (id, name, Status Points threshold), `rankNames`, `RankName` and
`RankId`, checked against `contracts/catalog.v1.json` in `tests/catalog.test.mjs`. The Military
desk (`militaryRankNames`), the content publishing rule in `lib/rules.ts`, the admin rank picker and
the progress contract and sample (rank ids, names, thresholds) all read it; their own literals are
gone. The player-mock half of XW2 was already done: the mock was replaced in W6.

Verification: TypeScript; 133/133 unit tests, three runs; `npm run build` on E:; against
`demo:preview` from E:, `military-qa` 9/9 and `demo-admin-qa` 6/6.

## Website calls exempt from the app version gate (2026-10-29)

Every backend call from the website's server now sends `X-Client: web` (and never
`X-Client-Version`), the label the backend's version gate skips (user ruling, backend `3651ccc`,
openapi 0.5.0). It is not a credential; the member's Bearer is still verified. A 426 therefore no
longer applies to `/play`. Test: `tests/backend-client.test.mjs` (header on progress and other calls).
Verification: TypeScript; 134/134 unit tests.

## Node build, Cloudflare Workers removed (2026-11-05, server hosting A2)

User ruling 11-05: Cloudflare Workers will be removed, so build the Node version and delete the Worker adapter in
the same step (the A1 `#runtime` seam is gone with it). The site still builds with Vinext, now without the
Cloudflare plugin: `npm run build:node` writes `dist/` plus `dist-node/server.mjs` (from
`scripts/node-server.mjs`), started with `node --env-file=<file> dist-node/server.mjs` per the server contract.
Settings come from the process environment through `lib/settings.ts`; `web.env.example` lists every key.
`npm run dev` copies `.dev.vars` (or `.dev.vars.<DEV_VARS_PROFILE>`, used by `demo:preview`) into the process
environment and listens on 127.0.0.1:5173.

- `SITE_SURFACE` (`lib/surface.ts`, `proxy.ts`, plus a second check on the decoded segments in the API
  catch-all): `public` serves everything but `/admin` and `/api/admin`; `admin` serves `/admin`, `/sign-out`
  and only the API the desks call (`/api/admin`, `/api/auth`, `/api/account`, `/api/media`,
  `GET /api/submissions/:id/photo`, `/api/health`). Paths are decoded, slash-collapsed, dot-resolved and
  lower-cased before the decision. Routing only, never authorization. The server refuses to start without
  a valid `SITE_SURFACE` or `PORT`; `GET /api/health` is 200; SIGTERM closes within 15 s; `VINEXT_TRUST_PROXY=1`
  trusts `X-Forwarded-Proto` from the one nginx hop (X-Forwarded-Host stays untrusted).
- Every app response sets `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff` and
  `Referrer-Policy: strict-origin-when-cross-origin` (nginx adds HSTS only). A full page CSP is still open.
- No D1 and no R2: `database()` answers 503 ("This desk is moving to the game backend…") until A3; photo storage
  is Bunny only. The D1 store code, `@cloudflare/workers-types` (its types) and Wrangler plus
  `npm run media:export` (the read-only D1 export for A3) stay until A3.
- Removed: `@cloudflare/vite-plugin`, `worker/index.ts`, `lib/runtime/*`, `cloudflare-env.d.ts`,
  `db/index.ts` (unused), the OpenAI Sites connector files, `scripts/deploy-cloudflare.mjs`,
  `scripts/prepare-cloudflare-deploy.mjs`, `npm run deploy` / `cloudflare:prepare`, and their tests.

**Open before the admin host goes live:** the admin workspace loads submissions, content, audit and military
(all D1) together, so it shows "Could not load the workspace" and the backend-only Media, Store and Users desks
are unreachable too. Either degrade per desk or wait for A3. The admin account menu links to `/account` and
`/contribute`, which 404 on the admin host. Firebase `authorizedDomains` (firebase.json) still lists only the
prototype hosts (A4).

Verification (local, 2026-11-05, Node 24.22.0): TypeScript clean; `npm test` all pass (new
`tests/node-hosting.test.mjs`: no `cloudflare:workers`/`#runtime` imports, settings, `web.env.example` keys,
surface rules incl. encoded/dotted paths, server refuses bad `SITE_SURFACE`/`PORT`). `npm run build:node`
completes. Production server, both surfaces, with local `.dev.vars`: each answers 404 for the other's pages and
API, health 200, `/admin` 307 to sign-in, signed-out admin API 401, D1 routes 503, same-origin accepts the https
origin via `X-Forwarded-Proto` and refuses a foreign one, SIGTERM exits. Browser suites against the Node dev
server (5173, demo-preview settings, Auth Emulator, mock roles): role-auth-qa 10/10 (no prefix),
session-return-qa pass, demo-admin-qa pass, frontend-ui-qa all 64 layout checks pass but fails on console
503s from the D1 featured photo; browser-qa 3 pass then stops at staff sign-in because the workspace's D1 loads
answer 503; api-qa fails at `/api/admin/submissions` 503 (D1); `test:auth` 5 passed then stops at the staff
check (D1 503). The military suites were not run (all D1). Every failure is a D1 route answering the
expected 503. Code review: ship after fixes; encoded-path bypass, admin sign-out, framing headers, `web.env`
ignore and stale docs fixed; workspace degradation left open (above). Evidence files the suites rewrote were not
committed. Nothing deployed; hosted and live Google sign-in not tested.

## Runtime seam (2026-11-05, server hosting A1; superseded by A2 the same day)

Server code no longer imports `cloudflare:workers` directly. `lib/runtime/types.ts` is the port
(`runtime.setting(key)`, `d1()`, `r2Bucket()`, with `SETTING_KEYS` matching `cloudflare-env.d.ts`).
`lib/runtime/worker.ts` is the only `cloudflare:workers` importer; `lib/runtime/node.ts` reads `process.env`
and has no D1 or R2 (A2 will use it). `#runtime` is an explicit alias in `vite.config.ts` and `tsconfig.json`
with no fallback, so a build without it fails to resolve. Switched: `lib/server.ts`, `db/index.ts`,
`lib/demo-server.ts`, `lib/firebase-config.ts`, `lib/progress/worker.ts`, `lib/request/worker.ts`. No behaviour
change on the Worker; roles, demo, account fence and draft rules untouched.

Verification (local, 2026-11-05, Node 24.22.0): TypeScript; 353/353 unit tests (`tests/runtime.test.mjs` new: sole
importer, Node adapter, key list, alias). `npm run build` completes; the Worker bundle contains the Worker adapter and
not the Node one. Against `demo:preview` (5186, Auth Emulator, mock roles): api-qa pass, role-auth-qa 10/10 (no
prefix), demo-admin-qa, session-return-qa, military-qa, military-release-qa, frontend-ui-qa pass, browser-qa 8/8;
`test:auth` against the same demo profile on 5173: 13 passed, 1 skipped (Google popup), 0 failed. Code review: ship (3 minors; bundle check becomes an automated post-build test in A2). Evidence files the
suites rewrote were not committed. Nothing deployed; hosted and live Google sign-in not tested.

## Review of the Admin removal (2026-11-17, `b0777a6`, I-1)

Code review of `b0777a6` (and the Firebase config in `94670ad`): ship after two fixes, both applied.
`/api/auth/config` no longer returns `demoLogin`: nothing on the website read it after the admin sign-in card
went, so a dev env with `DEMO_LOGIN_*` set handed the demo password to every visitor. `demoLogin()`, the two
settings and their `web.env.example` lines are gone; `demo:preview` writes only `DEMO_ACCOUNT_UID`. The proxy
matcher has its `favicon\.svg` escape back (the `.` had matched any character, so e.g. `/faviconXsvg` skipped the
security headers). New tests in `tests/node-hosting.test.mjs` pin both; the matcher test fails on the old proxy.
Left open (minor): `/sign-in?return_to=/admin…` lands on a 404 after sign-in; no test for the `.local` host
exclusion in `lib/admin-site.ts`; staff hero copy on `/account` names the workspace on local hosts where its
link is hidden.
Verification: typecheck; `npm test` 238/238; `npm run build` completes. Browser suites not run (they still hold admin
steps). Nothing deployed.
The three minors, fixed the same day: `safeAccountReturn` drops `/admin` and `/admin/…` (also percent-encoded), so
an old `return_to=/admin` link lands on the homepage, whose footer and account menu carry the staff link to the
Admin; `/administrator` is unaffected. `tests/admin-site.test.mjs` covers a `.local` host. The `/account` staff copy
names the editorial workspace only when its link shows. Both new guards fail their tests when removed.
Verification: typecheck; `npm test` 238/238; `npm run build` completes. Browser suites not run. Nothing deployed.

## Browser suites without admin steps (2026-11-17, after I-1)

The browser suites no longer drive `/admin`, `/admin/sign-in`, `/api/admin/*` or the demo-login card; they
check that those are 404s, that the website never sends `demoLogin`, and that staff see no editors' link on a
loopback host (no known Admin). Replacements: `browser-qa` and `api-qa` sign the QA editor in on `/sign-in`
(`signInQaEditor` in `seed-auth-emulator.mjs`, was `signInDemoEditor`) and check the account fence (409
`ACCOUNT_CHANGED`) and cross-site refusal on a member write, plus `/account` layouts; `role-auth-qa` checks
an old `return_to=/admin` link lands on the homepage and the demo account signs in on `/sign-in` into a
read-only `/play` with `403 DEMO_ACCOUNT`; `session-return-qa` watches the signed-in `/account` page instead
of the workspace; `firebase-auth-qa` tests the fence at the API (the editors' session-changed screen is the
Admin's). Lost here, covered in the Admin repo: desk review, demo seeding, the session-changed workspace UI.

Verification (local, Auth Emulator, demo-preview profile, mock roles): `npm test` 238/238, typecheck; browser-qa 8/8 and api-qa pass on 5173;
`test:auth` 13 passed, 1 skipped (Google popup), 0 failed on 5173; role-auth-qa 10/10 unprefixed (5186) and
10/10 under `/play` (5188); session-return-qa 6/6 (5186). frontend-ui-qa: 64/64 layout checks, then fails on 21
console errors, all `/api/featured` answering the expected 503 until A3. Evidence files the suites rewrote were
not committed. Nothing deployed; hosted and live Google sign-in not tested.

## Client copy round 1 from "website notes 1" (2026-11-23)

The client's annotated-screenshot sheet (`../docs/website notes 1.pdf`) is tracked item by item in
[feedback/website-notes-1.md](feedback/website-notes-1.md). Round 1 applied the copy for the homepage, games
index and cards, seven game pages, Plane of the Day, ranks, photographers, About, App release details, the
footer tagline and the 404 page. QA scripts follow the new headings. Not applied, waiting on answers: play-style
and mislabelled game-page buttons, the licence sentence on the photographer page, and the swapped page 32/34
text. Not started: font size, logo, game blue and dark default, radar background, rank insignia, screenshot
carousels and the homepage teaser.

## Readability round: dark default and larger text (2026-11-23)

From "website notes 1" pages 47, 48 and 50. Dark is now the default theme (light stays one toggle away and is
remembered). Every text size of 17px or less went up one step (body 14 → 16px, card text 12 → 14, captions
10 → 12); headings and the logo lockup are unchanged. Header links are 15px. browser-qa and frontend-ui-qa now
start from dark and switch to light.

Verification: typecheck, `npm test` 238/238, `npm run build`. In the browser pane, no horizontal overflow at
1440, 1024, 768 and 375px on the home, games, game, ranks, photographer and sign-in pages; the header fits at
1024px; both themes checked by eye. The browser QA suites were not run (they need the auth emulator).

## Client answers applied: buttons, radar, video placeholder (2026-11-23)

Josh's answers to the website-notes-1 questions are logged in
[feedback/website-notes-1.md](feedback/website-notes-1.md). Game pages now use "Get Ready to Play" (to app
release details) and "Be an Airport Spotter, Share your Photos". The header and footer carry the game's radar:
the Launch screen's three rings and brass glow, centred on the logo through the new `--gutter`/`--mark` tokens.
The homepage has a "Can you identify this plane?" video placeholder. Rank insignia specs were sent to Josh.

Verification: typecheck, `npm test` 238/238, `npm run build`; in the browser pane, ring centre measured on the
logo (header and footer), both themes, and no overflow at 375px. Browser QA suites not run.

## Responsive header, buttons and footer (2026-11-23)

Audit with repro steps: [UI_AUDIT_2026-11-23.md](UI_AUDIT_2026-11-23.md). Fixed (`ff73221`, `3fe1299`): signed in, the
phone header wrapped to two rows (121 px sticky); the account menu would run off a 320 px screen; the desktop nav
squeezed "Plane of the Day" onto three lines between 901 and ~1200 px; a nowrap button scrolled
`/plane-of-the-day` sideways at 320 px; footer links were 20–22 px tall. The nav now folds into the menu at
1200 px (was 900), phones keep a one-row 73 px header, `.btn` labels wrap under 767 px.

Verification: typecheck, `npm test` 238/238, `npm run build` (built with another session's uncommitted radar
work in the tree). In the in-app browser (Chromium), website on 5180 with the emulator-only `demo-preview`
profile: header height, document width, off-screen elements and tap targets measured at 320/360/375/768/1000/
1151/1200/1201/1280 px, signed out and signed in (`photographer-a`, plus a 28-character name forced into the
trigger at 1151/1201), light and dark; every public page plus `/account`, `/play`, `/contribute` at 375 and
768 px has no horizontal scroll. Not verified: real iOS Safari / Android Chrome, the photographer upload form
(shows "not open yet" without the backend), browser QA suites (not run). The plain `.dev.vars` points at the
retired cloud project, so emulator accounts can't sign in with it; use the `demo-preview` profile.

## Client placeholder video and banner photo (2026-11-23)

The client's placeholder clip (480 × 848 portrait, 10 s) now plays in the homepage "Can you identify this
plane?" slot, and the placeholder moon photograph replaces the AI illustration in the "Share Your View From
the Flight Line" banner (its "Community illustration" caption is gone with it). Sources and preparation are in
[ASSET_PROVENANCE.md](ASSET_PROVENANCE.md); the photographer credit is still to be confirmed.

## Signed-out tab return no longer flashes "Checking account" (2026-11-23)

The quiet tab-return re-check (2026-10-26) only covered a signed-in user. A signed-out visitor still went
to the loading state on every return (after 60 s, or any back/forward restore), so the header showed the
"Checking account" spinner. `AccountSession` now treats a confirmed signed-out visitor as "the same account"
too, so that check runs in the background. A different Firebase user, sign-in/out events and 401/403/409
still block as before. Verification: TypeScript and 238 unit tests pass; in the dev preview, a simulated
return while signed out made one `/api/account` call with no spinner (the old code showed it).
## Legal pages and cookie consent (2026-11-24)

The client sent Termageddon embeds for the privacy policy, terms of service, disclaimer and cookie policy,
the Usercentrics cookie-consent tool, and the Photo Submission Policy and Image License Agreement (Google Doc,
effective December 1, 2026). Each policy has its own page: `/privacy`, `/terms`, `/cookies`, `/disclaimer`
and `/photo-submission-policy` (list in `lib/legal.ts`). The prototype privacy notice and "Review
conditions" page are gone (`/review-conditions` now 404s). The footer lists all five plus "Cookie settings",
which reopens the consent panel, and the sign-in page links the photo policy, privacy and terms.

- Termageddon's embed script only runs on the window `load` event, which has already fired when React
  mounts a page, so `PolicyEmbed` makes the same request the script makes (the render URL with the page as
  `origin`) and puts the HTML in the div. The policy link is the fallback.
- The photo policy is the client's text, verbatim, in `lib/photo-submission-policy.ts`. Replace it when they
  send a new version.
- Usercentrics: `uc-block` is the first script and React's last `<head>` node; the banner loader starts from
  a small inline script in `<body>`. With the loader in `<head>` its injected module script broke
  hydration.

Verification: typecheck, `npm test` 238/238, `npm run build`. In the in-app browser on the dev server: all
four Termageddon policies load; the photo policy shows 22 sections; the consent banner appears, Deny closes
it and "Cookie settings" reopens it; no hydration errors on a fresh tab; the sign-in page, including the
Google button, still renders with the blocker on; the footer fits at 375 px. Not verified: the banner on the
real domains (Usercentrics settings may be tied to the domain), Google sign-in completing with consent denied,
and the browser QA suites (not run; `frontend-ui-qa.mjs` now checks the photo policy page in place of the
old notice).

### Policy pages load with the page (2026-11-25)

On dev.playairplanegames.com a cold `/privacy` showed the policy at about 3.7 s: the browser asked Termageddon
only after about 550 KB of page JavaScript had loaded (to about 3.0 s; sent uncompressed over HTTP/1.1 by
nginx), and Termageddon then took about 0.5 s and answers `no-cache`. Meanwhile the footer sat right under the title.

- `lib/policy-embed.ts` fetches the policy on the server (same render URL and page `origin` as the embed
  script, 2.5 s timeout), keeps it per policy and page URL for an hour, and serves a copy up to a day old if a
  refresh fails. `LegalPage` puts the HTML in the page; only if the server gets nothing does `PolicyEmbed` load
  it in the browser, as before.
- `PolicyEmbed` (fallback): the loading state keeps one screen of height with skeleton lines so the footer stays
  down; a failed load offers "Try again" and keeps focus on the policy after it loads; a `#section` link
  lands once the policy is in.
- Styles: Termageddon's reset is scoped to an id and beat `.prose`, so policy headings were Poppins in the
  muted colour. Rules under `#legal-policy` now use Barlow headings, ink colour, site borders and hover for
  the privacy accordions, wrap long URLs (no sideways scroll at 320 px) and hide the policy's own title
  (it repeats the page `h1`; "Last updated" stays).

Verification: typecheck, `npm test` 251/251 (new `tests/policy-embed.test.mjs`), `npm run build` (`/:page`
is dynamic). On the dev server all four policies come in the HTML (cached `/privacy` answers in 0.03 s;
about 14 KB brotli), the browser makes no Termageddon render request, headings and accordions are checked in
dark and light themes and at 320 px, and the browser fallback's failed state and "Try again" were checked with a
temporary forced failure (removed). Not verified on the deployed dev site until it is redeployed. Still open
on the server side (not this repo): nginx gzip for proxied JS/CSS (`gzip_proxied any`, `gzip_types`) and
HTTP/2, which slow every page.

### Footer stays at the bottom of short pages (2026-11-26)

On dev the footer rode up under the content of short pages (a policy still loading or failed, 404, sign-out):
nothing made the page at least one screen tall. `PublicShell` now wraps header, `main` and footer in
`.page-frame` (a flex column, `min-height: 100dvh`; `main` grows, keeps full width when it is `.wrap`). The
policy's loading state keeps its one screen of height, so the footer doesn't jump when the policy arrives.
Same change in the Admin repo (`AdminShell`).

Verification: typecheck, `npm test` 273/273. In the browser on the local dev server: 404 at 1440x900 and
390x844 and `/cookies` in its failed state put the footer's bottom on the window's bottom edge, no sideways
scroll; the loading state holds the footer below the first screen. Not verified on the deployed dev site
until it is redeployed.

"Airplane identifier info is on page 9/10" needs clarification from the client.

## Photo submission v2 and review feedback (2026-11-25, Backend API 0.30.0)

The backend answered [../../docs/briefs/backend-photo-submission-v2.md](../../docs/briefs/backend-photo-submission-v2.md)
with 0.29.0 (submission v2, Backend `ef16242`) and 0.30.0 (review feedback, `62ff2bb`); see
`docs/briefs/website-photo-submission-v2-contract.md` and `website-media-review-contract.md` in the root folder.
`contracts/openapi.yaml` is the 0.30.0 byte copy.

- Parsers widened: `MediaVersion.title`, `MediaItem.submission` and `review`, statement
  `v2_agreement_2026-12-01`, error `media_declined` (website code `MEDIA_DECLINED`, never with the reason).
- `/api/media` uploads take v1 or v2; v2 needs `X-Submission` (checked, then passed on as sent, never
  logged or echoed), v1 refuses it. `PUT media/:id/rights` takes v2 with `submission`. `PATCH` takes
  `title`, `fullName`, `instagram`. The list passes `review=none|changes_requested|declined` through.
- `/contribute` upload form is the client's form (`components/MediaSubmission.tsx`, words in
  `AGREEMENT` in `lib/media-form.ts`): full name, account email note, credit, Instagram handle and display
  consent, title, description (saved with a PATCH right after the upload), the rights summary, the three
  confirmations and links to the agreement and privacy policy. It always sends v2.
- Photo page: the team's review shown word for word (plain text, line breaks kept); "Accept the new
  agreement for this photo" on any photo without v2 (a new draft; a published photo stays live until the
  team publishes it); private details (name, Instagram, consent) editable; v2 photos hide licence name and
  link. A declined photo offers only removal of name and Instagram details.

Verification: typecheck, `npm test` 245/245, `npm run build`. In the in-app browser against a local fake
backend speaking 0.30.0 (auth emulator, `store-qa` profile): empty-form errors and focus, a v2 upload with
`X-Submission` and the description PATCH, the v1 → v2 move on a published photo, the declined view and its
removal action, a changes-requested photo cleared by a title edit, no overflow at 375 px, no console errors.
Not verified: against the real backend (not on `dev.api` yet), browser QA suites. Deploy: backend
(migrations 0028, 0029), website and Admin go to dev together, with the user's sign-off.

User ruling 2026-11-25: v2 (the 2026-12-01 agreement) may be accepted before its effective date; the website
sends v2 as soon as it is deployed. Still open (user's or client's call): when the backend stops accepting v1
uploads.

## SRS requirements owned by the website (2026-11-26)

Source: `../docs/SRS.md` v0.1 (Kmphitech proposal to Josh, received 2026-11-26), brief
`../docs/briefs/srs-task-update.md`. This section lists every **W** requirement by SRS ID with the state found
in this repo's code on 2026-11-26. **No implementation in this pass.** Items marked *blocked* wait for the named
open issue (SRS §9) and are not built. The rules "the website sells nothing and plays nothing" and "no how to
play", and check F1, are unchanged until the user rules. *Backlog* = new, no order yet.

Common state: since A3 (2026-11-27) the homepage and `/plane-of-the-day` read the backend's public Plane of the Day
(`GET /v1/public/plane-of-the-day`, see the Server hosting job above); the built-in sample photo is gone. SRS SH-14 now covers it: today's entry, archive paging and search, and the
Instagram handle only under display consent.

**Scope final (user, 2026-12-01):** brief `../../docs/briefs/scope-final-2026-12-01.md` ("Shared", "Website"), rulings in
`../../docs/PROJECT_STATE.md` §3 (12-01 rows) and `../../docs/SRS.md` §9. Every open issue the website waited on is decided
except OI-20 (store links). What only Josh can supply is `../../docs/questionnaire-2026-12-01.md` Q1–Q19; rows below
name the Q they wait on. Names: **Plane of the Day** (not Picture/Photo of the Day), **Tail Identifier**, **Military
Aircraft Identifier** (final, no longer a working title). Contact address `atc@playairplanegames.com`. Every "daily"
rule uses the viewer's local date (B6; `/api/featured` already sends the browser's time zone). Not at launch: website
ads, avatars, profile borders, prestige titles, Type Ratings, Status Point boosts.

**User ruling 2026-11-26:** Josh accepted the proposal as the agreed scope, so the website follows it. OI-01…OI-03
are decided the proposal's way: the "sells nothing" and "no how to play" rules are retired, and check F1 is revised
(`docs/INTEGRATION_SCENARIOS.md`). Still binding: no play in the browser, only client-supplied content, no checkout
before OI-21. The rows below that waited only on OI-01…OI-03 are now backlog waiting on client content; the
questions that remain are in [feedback/client-questions-srs.md](feedback/client-questions-srs.md).

### 5.1 Homepage (WB-HOM)

| ID | Task | State |
|---|---|---|
| WB-HOM-01 | Responsive landing page | Done (`app/page.tsx`; responsive round 2026-11-23) |
| WB-HOM-02 | Featured Plane of the Day on the homepage | Done locally (A3, 2026-11-27): `<Featured compact />` reads `/api/featured`, which reads the backend's public read. Hosted check waits for published photos on dev |
| WB-HOM-03 | Its aircraft information | Done locally (A3): aircraft, title and description from `PublicFeature` |
| WB-HOM-04 | Its photographer information | Done locally (A3): the one public credit, `image.licence.credit`, plus the licence, source and attribution lines only when set. `photographer` (staff-typed) is never shown |
| WB-HOM-05 | Photographer's social links | Done 2026-12-08, not deployed (Backend 0.41.0). The public read now carries `instagram` only under display consent. It shows as a link with `rel="nofollow noopener noreferrer ugc"` and opens in a new tab (`components/PotdParts.tsx` `Byline`). The old backend shape still drops it |
| WB-HOM-06 | App links for iOS and Android | Blocked by OI-20 (no store URLs). Today: the "Get the app" page (`/get-the-app`) |
| WB-HOM-07 | Featured partner section | **Done 2026-12-08, not deployed (T28).** The homepage shows `?featured=true` entries under "Aviation Community" with a link to the directory, and renders nothing when there are none or the backend is down. The homepage is now `force-dynamic` (the section is read per request, cached 60 s in-process). Decided (D1, 2026-12-02): Aviation Community entries carry a staff-set **featured** flag; the homepage section shows featured entries only. No entries yet (**Q17**) |
| WB-HOM-08 | Aviation ad placements | **Out of launch scope** (user 2026-12-01: no website ads at launch). Not built; revisit after launch |
| WB-HOM-09 | Call to action to submit photos | Done (`/contribute` buttons, banner) |

### 5.2 Plane of the Day gallery (WB-GAL)

| ID | Task | State |
|---|---|---|
| WB-GAL-01 | Complete archive | Done 2026-12-08, not deployed (Backend 0.41.0). `/plane-of-the-day/archive` reads `GET /v1/public/plane-of-the-day/archive`, with cursor paging ("Next page" carries `?cursor=`, validated before use). Cached per day, path and query, oldest key dropped past 500. Pages render in UTC: there is no browser zone on the server, so in zones ahead of UTC an entry reaches the archive a few hours late |
| WB-GAL-02 | Recent featured images | Done locally (A3): the archive grid shows every feature after today's (at most 99, the read's limit is 100) |
| WB-GAL-03 | Image detail page | Done 2026-12-08, not deployed (Backend 0.41.0). `/plane-of-the-day/<id>` reads `GET /v1/public/plane-of-the-day/{id}`. The id is checked against `^ed-[1-9][0-9]{0,14}$` before any backend call. A bad or unknown id is a real 404. Fixed 12-08: `.feature-grid` used `1fr` on narrow screens and stretched this page to 470 px at 320; it is now `minmax(0, 1fr)` |
| WB-GAL-04 | Aircraft information on the detail page | Done 2026-12-08, not deployed (Backend 0.41.0). Aircraft, airport, title and description on the detail page |
| WB-GAL-05 | Photographer information on the detail page | Done 2026-12-08, not deployed (Backend 0.41.0). The photographer's public name, linked to their name-link when set, plus the licence credit lines as on the homepage |
| WB-GAL-06 | Photographer social links on the detail page | Done 2026-12-08, not deployed (Backend 0.41.0). The consented Instagram handle, as WB-HOM-05 |
| WB-GAL-07 | Search by aircraft | Done 2026-12-08, not deployed (Backend 0.41.0). A plain GET search form on the archive (no JS needed): `aircraft`, "contains", 3–80 characters. Invalid input shows a field message and is not sent. Search pages are `noindex` |
| WB-GAL-08 | Search by airport | Done 2026-12-08, not deployed (Backend 0.41.0). Search by `airport` (trimmed, upper-cased, `^[A-Z]{3,4}$`). Photographers can now give the airport on `/contribute` (upload, new version, edit) |
| WB-GAL-09 | Search by photographer | Done 2026-12-08, not deployed (Backend 0.41.0). Search by `photographer` (public name). Photographers set the optional public name and link on `/contribute`; the name and link go together |
| MG-POD-10 | Archive URL the app links to for older images | Done 2026-12-08, not deployed (Backend 0.41.0). Agreed with Unity via the integration session: archive `/plane-of-the-day/archive`, one entry `/plane-of-the-day/ed-N`. No query parameters, and an unknown or malformed id is a clean 404. **Keep both paths stable** |
| T49 | Aircraft make, model and variant; featured label; gallery order (Backend T47, built in 0.58.0) | Done locally 2026-12-11, not pushed or deployed. **2026-12-14:** contract re-vendored byte-identical from Backend fb6fb4d (0.58.0, T47 built, migration 0049, not on hosted dev yet); the new keys are served and always present. The parser still takes the older shapes, since hosted dev serves them until the backend is deployed. 0.58.0 also fixes a public read: a submission with no airport now shows its public name, link and consented handle (test added; the byline shows each fact on its own). Contract gap reported to Backend (`MediaEditRequest`'s at-least-one list omitted `manufacturer`/`model`/`variant`); fixed in 0.58.1 (Backend 7d6b64b), re-vendored byte-identical, and the contract test checks the three branches. Contract re-vendored byte-identical from Backend c1fba5d (0.56.0: every T47 key is `x-planned`; hosted dev serves the old shape until Backend builds T47). **/contribute:** optional Manufacturer, Model and Variant (1–100 code points once trimmed, one line, no control characters or lone surrogates) on the upload, new version, the agreement move (prefilled from the item) and "Save my details". The upload and the v2 rights move replace the whole submission, so they always carry the current values; a blank field is left out (an omitted key clears it on 0.56.0, and a backend before 0.56.0 refuses the keys). The edit sends only a changed field (null clears). The website's own `X-Submission`, rights and edit checks take the keys. **Gallery:** the parser takes a third shape (0.41.0 keys plus `manufacturer`, `model`, `variant`, `featured`; `galleryOrder` refused, it is never public); the old shapes read as none and not featured. The homepage, `/plane-of-the-day`, the archive and the detail page show Manufacturer, Model and Variant facts when set and a "★ Featured" label (star and word, not colour alone). `/api/featured` picks today by date (`splitToday`: the feature dated the viewer's day, else the newest, first of equal dates), not `features[0]`; the recent list keeps the backend's gallery order. Archive order, cursor and T19 untouched. **Verified:** typecheck; `npm test` 348/348 (new: media aircraft text, the 0.56.0 parser, today-by-date, `/api/featured` with today later in gallery order); build; a local walk against a fake 0.56.0 backend (today second in gallery order shown as today; a featured older entry labelled on the home list, archive and detail; entries without the fields unchanged). **Not checked:** the `/contribute` form in a browser (needs a photographer session and the media routes), anything against a built T47 backend. **Risk until Backend builds T47:** a photographer who fills in an aircraft field on a pre-0.56.0 backend gets that backend's 400 (blank fields still upload) |
| T53 | Marketplace pages with staff-created categories and products (ruling M7, Backend T51 contract 0.59.0, planned) | Done locally 2026-12-14, not pushed or deployed. **Built:** contract re-vendored byte-identical from Backend 2124259 (0.60.0, T51 built, migration 0050, not on hosted dev yet); public reads unchanged; typecheck, `npm test` 349/349 and build pass. Contract first re-vendored from Backend 50cccc9 (0.59.0: staff create/rename/link edit are `x-planned` admin routes; public reads unchanged in shape). The listing, product and search pages already take names from the backend and find pages by slug, so a renamed category keeps its old links and shows the new name in breadcrumbs, headings, page titles and the search menu; a staff product is parsed and framed like an imported one; an empty new category is left out by the backend. **Fixed:** the "Coming soon" line matched Josh's list by name only, so a renamed client category (e.g. Books) would show as both live and coming soon; `comingSoon` now also matches by slug (the backend's slug rule). Breadcrumb keys use the position, so a subcategory named like its category no longer gives duplicate keys. **Verified:** typecheck; `npm test` 349/349 (new: renamed category and subcategory under the same slugs, a new category with a staff product, coming soon by slug); build. **Not checked:** a browser walk, anything against a built 0.60.0 backend |

### 5.3 Photographer submission portal (WB-SUB)

| ID | Task | State |
|---|---|---|
| WB-SUB-01 | Photographer registration and login | Done (sign-in + photographer role request, `ROLES_SOURCE=backend`) |
| WB-SUB-02 | Photo upload | Done in code (backend media, `MediaContribute`); not usable on dev until the backend is on `dev.api` |
| WB-SUB-03 | Aircraft information | Done as title + description; no separate make / model / variant fields |
| WB-SUB-04 | Photographer profile information | Done (full name, credit; submission v2) |
| WB-SUB-05 | Social media links | Done (Instagram handle + display consent) |
| WB-SUB-06 | Copyright and release acknowledgement | Done (v2 agreement, three confirmations) |
| WB-SUB-07 | Submission confirmation | Done (upload status on `/contribute`) |

### 5.4 User authentication (WB-AUT)

| ID | Task | State |
|---|---|---|
| WB-AUT-01 | Registration (email/password, Google) | Done; live Google sign-in on the new project is a human check |
| WB-AUT-02 | Login | Done |
| WB-AUT-03 | Forgot password | Done (Firebase reset in `AuthForm`); real email delivery is a human check |
| WB-AUT-04 | Shared authentication with the app | Partial: same Firebase project and principal; app-return handoff and Callsign linking open (job "Shared app/web principal") |
| WB-AUT-05 | Verified email before comments or submissions | Done for photos (the photographer role needs a verified email). Comments (WB-COM-01, 2026-12-10): the backend refuses an unverified member (`email_not_verified`); the comment box and /account say so and link to the account page, whose "Check again" force-refreshes the ID token |

### 5.5 First Class Pass hub (WB-FCP)

| ID | Task | State |
|---|---|---|
| WB-FCP-01 | Pass information page | Backlog; waits on Josh: prices (**Q1**, same as the stores) and benefits text (**Q2**). The 7-day trial is stores only |
| WB-FCP-02 | Subscription purchase | Backlog. Decided (B1, OI-21, 12-01): **Stripe Checkout + Billing** under Josh's account, same price as the stores, Stripe webhooks into the backend like store notifications, one entitlements table. Build once Josh sends prices (**Q1**) and benefits (**Q2**); needs the backend's Stripe routes and a review of what the store rules let the app say about web purchases |
| WB-FCP-03 | Member dashboard | Account page done (`/account`, progress); Pass section backlog, with WB-FCP-04 |
| WB-FCP-04 | Membership status on the account page | Done 2026-12-08 (T29), not deployed. `GET /api/account/pass` reads `GET /v1/me/entitlements` as the member (`X-Client: web`, so the backend's version gate is skipped and there is no 426) and returns only `{ firstClassPass, firstClassUntil }`. `commerceToken` and `productId` never reach the browser (`lib/entitlements.ts`, strict parse). The 404 `player_not_found` answer means no Pass. Backend errors show "Pass status unavailable right now". The section is hidden with no backend (mock). It uses the account-change fence (`X-Account-Session`, 409) and refetches when the session key changes. No purchase button, prices or perks (Q1/Q2). Contract re-vendored to 0.40.0, byte-identical to Backend `HEAD` (LF). Verified: typecheck, `npm test` 299/299 (`tests/entitlements.test.mjs`), build. A guest gets 401. Not seen signed in, and not run against a real backend |
| WB-FCP-05 | Exclusive member content | Backlog; nothing defined |
| WB-FCP-06 | Premium wallpaper downloads | Backlog. OI-17 decided 2026-11-25 (CQ-6): Josh's own photos only, wallpaper collections per aircraft type (737, 747, A320…), desktop and phone sizes. Waits for Josh's collections and the Admin/backend downloads desk (collections, not single photos) |
| WB-FCP-07 | Premium photo pack downloads | Backlog, with WB-FCP-06: a pack is one aircraft type's collection |
| WB-FCP-08 | Partner discounts | Backlog; waits on Josh (**Q19**). The perk shows as "coming soon" until then |
| WB-FCP-10 | More membership tiers later | Backlog; follows the backend's tier design |
| MG-FCP-02 | A Pass bought on the website works in the app | Backlog. Decided (B1): one backend entitlements table fed by Stripe webhooks and store notifications |

### 5.6 Marketplace (WB-MKT) and 5.7 Partner directory (WB-PTR)

| ID | Task | State |
|---|---|---|
| WB-MKT-01…08 | Marketplace home, categories, listings, detail, images, descriptions, affiliate links, featured | **Built on a fixture 2026-12-04** (brief `../docs/briefs/marketplace-bookshop-2026-12-04.md`, M2–M4). Josh's first products: 56 Bookshop.org books. `/marketplace` = category menu (categories with products link to their subcategories with counts; the rest of Josh's list says "Coming soon"); `/marketplace/<category>/<subcategory>` = listing, 24 per page (`?page=N`), featured first then title; `/marketplace/item/<slug>` = product page: Bookshop's widget iframe built from the fixed template `https://bookshop.org/widgets/book/book/<affiliateId>/<isbn>` (digits checked, `loading="lazy"`, fixed 450×268 max, sandboxed, no third-party script of ours), title, author, description as plain-text paragraphs, "Check it out" (`rel="sponsored noopener"`, new tab, https only) and the Flight Manual's affiliate disclosure on every page. No prices of ours, no checkout. Data (**wired to the backend 2026-12-07**): `lib/marketplace-server.ts` reads `GET /v1/public/marketplace/categories`, `/products?category&subcategory&page&pageSize=24` and `/products/:slug` (API 0.38.0) at `GAME_API_BASE_URL`, tokenless. `createMarketplaceReader` in `lib/marketplace.ts` checks each body against the contract, caches each URL in-process for 60 s and serves the last good copy for up to a day on network error, 429, 5xx or a bad body (with none: no categories = "coming soon", unknown product = 404). Slugs are checked before any call. Only **published** products show: publish them in the backend (`marketplace:publish`, Backend 6.13) after `marketplace:import`. The fixture, `scripts/marketplace-fixture.py` and `MARKETPLACE_SOURCE` are gone. Verified 12-07: typecheck, `npm test` (marketplace tests use a fake backend: routes, cache, stale copy, bad body, no backend), `npm run build`; not run against a live backend. Featured: none until Josh picks. **Image override rendered 2026-12-11 (WB-MKT-05, AD-MKT-04):** when a product has `imageMediaId` (the backend sends it only while the photo is published), the reader resolves it through `GET /v1/public/media?ids=` (anonymous, published-only, up to 50 ids per call). Each signed `ImageRef` is cached until an hour before `expiresAt`, an id left out is retried after 60 s, and on 429 or failure the cached ref is served until it expires. Cards and the product page then show the photo (lazy, `object-fit: contain` in the 450×268 box, credit line "Photo: <credit>", empty alt on cards, "Photo for <title>" on the product page) in place of the Bookshop widget; with no override, or no signed link, the widget stays. Verified: typecheck, `npm test` (2 new reader tests), `npm run build`, and a local dev-mode walk against a fake backend (card and product page with and without a photo). Not checked against a live backend |
| WB-MKT-SEARCH | Search, category filter and paging | Done 2026-12-07. A plain GET form (search box + category/subcategory select, works without JS) on `/marketplace` and every listing goes to `/marketplace/search?q=&in=<cat>[/<sub>]&page=N`. **The backend searches** (Backend `d814389`, API 0.39.0): `reader.search()` in `lib/marketplace.ts` calls `GET /v1/public/marketplace/products?q&category&subcategory&page&pageSize=24`; every word must appear (case-insensitive, literal) in title, author or description; order is the backend's (featured, title). A malformed `in` searches everything. Each distinct URL is cached 60 s like the other Marketplace reads (oldest-refreshed URL dropped past 500, since WB-AUDIT-1208). Accents are not folded and category names are not searched (the backend matches neither). The first version searched an in-memory copy of the catalogue; replaced the same day. Listings and search share the pager (Previous/Next, 44 px). The query is in the page title. Verified 12-07: typecheck, `npm test` (search builds the right backend URL, drops bad filters), in-app browser against a fake backend speaking the 0.39.0 contract: "jet ann" across categories, `in=books` page 2, `q` + subcategory, empty result, one backend request per search. UI pass: keyboard focus ring, no overflow at 320/768/1024/1440, contrast 4.6:1+ dark and 6.1:1+ light; field borders 1.9:1 come from the site-wide `.field` style, not changed. No axe run. Not run against the real backend (its database was not running here); needs Backend `d814389` deployed before hosted search works |
| WB-MKT-HOME | Featured row, category buttons, polish | Done 2026-12-07, after a reference pass (`docs/marketplace-references.md`: Wirecutter Store, Pilot Mall, FLYING/AOPA gift guides; patterns only). `/marketplace` now shows **Featured** (up to 6 products with `featured: true`, taken from the first unfiltered products page, which the backend orders featured-first; no backend change, hidden when none), then **Browse by category**: one row per live category with its subcategories as 44 px pill links with counts, and the rest of Josh's list on one "Coming soon:" line in place of 11 tiles. Card titles are h3 under a section h2 (`MarketplaceGrid titleTag`). Polish on all Marketplace pages: even breadcrumb gaps, hover underline/fill on links and pager, product description top-aligned beside the widget (it inherited `.prose` auto margins and 48 px top padding). Bookshop's disclosure rule (support article, FTC) is met by the existing disclosure line. Verified 12-07: typecheck, `npm test` (282), in-app browser against a local fake backend at 1366 and 375 (no overflow, headings h1 → h2 → h3); not against the real backend; light mode not looked at |
| WB-MKT-CSP | Framing on Marketplace pages | Done 2026-12-04 (`proxy.ts`): `/marketplace*` responses send `frame-ancestors 'none'; frame-src https://bookshop.org https://<FIREBASE_AUTH_DOMAIN>` (+ `http://<FIREBASE_AUTH_EMULATOR_HOST>` locally). The auth domain is there because Firebase `getAuth()` preloads its own iframe on every page; with Bookshop alone the browser blocked it (seen 2026-12-04). Other pages keep `frame-ancestors 'none'` only |
| WB-MKT-09 | Category structure (client 2026-11-25, CQ-2 decided: affiliate links only, the site sells only game items such as the Pass) | Partly done 2026-12-04: Josh's 11 top-level names are `CLIENT_CATEGORIES` in `lib/marketplace.ts`; subcategories come from the products (the sheet's Kids, Coloring Books, Middle Grade, Sticker Book, not the 11-25 list: client question in the brief §3.1). Travel Credit Cards shows only its name and "Coming soon" (no page). Move the list to the backend catalog when it carries empty categories |
| WB-MKT-10 | Product page fields | Done for Bookshop books 2026-12-04 (see WB-MKT-01…08). Uploaded images for other retailers: the Admin's photo override (AD-MKT-04) renders since 2026-12-11 |
| WB-MKT-QA | Verification 2026-12-04 | `npm run typecheck`, `npm test` (incl. `tests/marketplace.test.mjs`: fixture = 56 books with no script markup, counts Kids 48 / Coloring Books 5 / Middle Grade 2 / Sticker Book 1, paging and order, iframe template rejects non-digits, paragraphs, https-only links), `npm run build`, `npm run build:node` green. Built Node server on 127.0.0.1 with the fixture: routes 200, unknown subcategory and page 3 → 404, CSP header only on `/marketplace*`. In-app browser at 375×812, Kids page 1 (24 cards): LCP 724 ms (the disclosure text; widgets are not LCP candidates), CLS 0.0003, 8 of 24 widgets fetched (lazy), no horizontal overflow. Unthrottled local run, not a Lighthouse mobile profile (Lighthouse not installed here) and not hosted Core Web Vitals. Accessibility: one h1, h2 per card, titled iframes, breadcrumb `aria-current`, pager targets 44 px with "Page N" names, new text 6.9–13.75:1 in both themes (the red link colour measured 2.98:1 in dark and was replaced by the site's ink + brass underline). No axe run. Bookshop's cover images did not load in the in-app browser, even with the widget URL opened directly on bookshop.org (its image CDN refuses this browser, as the brief saw with plain requests): check covers in a normal browser |
| WB-AUDIT-1208 | Audit 2026-12-08 findings 4 and 5 (brief `../docs/briefs/audit-2026-12-08-website.md`) | Done 2026-12-08, not deployed. **4:** the Marketplace, FAQ and Plane of the Day readers send `X-Forwarded-For: <visitor IP>` on every backend read, the IP taken only from nginx's `X-Real-IP` (`lib/visitor-ip.ts`, `lib/visitor-ip-server.ts`; the visitor's own `X-Forwarded-For` is ignored; a value that isn't IP characters is dropped). There is no community public-read helper yet (forum not built). Marketplace cache: past 500 URLs the least recently refreshed one is dropped (each refresh re-inserts the URL), never the whole cache; a failed read of an uncached URL is remembered only while there is room, so failed random URLs never push out a good copy. Search makes no backend call or cache entry for text over 100 chars, or for empty text with no category filter (`/marketplace/search` alone now shows 0 items; `?in=<cat>` alone still lists the category). **5:** `lib/request/roles.ts` has no `.strict()` (all its schemas parse backend answers; extra fields are stripped, a missing/wrong required field still fails closed) and logs `Backend answer off contract METHOD route status issue.paths` (paths only, first 10) from `readOwnRoles` and the photographer route. `roles.ts` is the Admin session's 12-08 copy byte for byte (`cmp` clean; this also settled the old `roleActions` comment difference in the Admin's wording). Verified 12-08: `npm run typecheck`, `npm test` (288 pass; new: 501 URLs drop only the oldest and the other 500 serve their copies through a 429, empty/over-long search makes no call, X-Real-IP → X-Forwarded-For and visitor XFF ignored, FAQ and PotD send the header, extra role field keeps the role, missing field fails closed, log line has paths only), `npm run build`, eslint on changed files (0 errors). Not verified: `headers()` in a running server (no dev server run), against the real backend, or the hosted burst check in the brief |
| WB-AUTH-LOAD | Fewer auth requests per page load | Done 2026-12-08, not deployed. Every link is a full page load (`SiteLink`), so each page re-ran the whole account check (`/api/auth/config`, `POST /api/auth/session`, `/api/account`) behind "Checking…". Now, per tab in `sessionStorage`: the auth config is fetched once; the session cookie is re-posted only when the ID token changed (a 32-char signature-tail fingerprint is kept, not the token); the last confirmed account is shown at once and, if confirmed under 60 min ago (`accountCacheMs`), no check runs on page load. A different Firebase user on load, or a renewed token, still checks/mirrors; 401/403/409, sign-out and errors drop the saved account. Tab return keeps its 60 s re-check. UI only: the server still authorizes every request. **Sign-out race fixed the same day:** `signOut` fires `onIdTokenChanged` before the cookie DELETE lands, so a check could read the old user from the server and save it with Firebase uid null; the next page trusted it (`test:auth` staff step timed out on "Sign in to continue"). An account that disagrees with Firebase (user vs no uid) is now never saved. Verified 12-08 (emulator, demo-preview profile on 5173): `npm run typecheck`, `npm test` (289), `test:auth` 13 passed / 1 skipped (Google popup) / harness fails only on blocked `usercentrics.eu` scripts, the same with the pre-change code; `session-return-qa` 6/6 (5186 and 5173), `browser-qa` 8/8, `api-qa` 1/1; in-browser: signed-in reload of `/games` sends no `/api/` request. **Stale suites fixed the same day:** `role-auth-qa` expected the pre-11-26 dark `--surface #071724` (brand refresh made it `#132a4a`), and both `role-auth-qa` and `test:auth` failed on the client's Usercentrics consent script (every page since 11-24); it is still blocked, now counted as expected, not a failure. After: `test:auth` 13 passed / 1 skipped / 0 failed, `role-auth-qa` 10/10 (5186, no prefix; the `/play` prefix run not repeated) |
| WB-PTR-01…05 | Partner listing, profile, company info, website and affiliate links | **Done 2026-12-08, not deployed (T28).** `/aviation-community` reads `GET /v1/public/aviation-community` (contract 0.45.0, vendored byte-identical) through `lib/aviation-community.ts`: the FAQ reader pattern (60 s cache, one request in flight, ETag/304, last good copy for a day on 429/5xx, strict parser). Grouped by the seven categories in contract order; featured entries first in each category with a visible "Featured" label; plain-text descriptions; links open in a new tab and say so to screen readers. In the header menu, footer and sitemap. Shows "coming soon" until Josh publishes entries (Q17). Checked at 320 px with test entries from a fake backend: no overflow. Earlier notes: **Renamed "Aviation Community"** (CQ-3, 2026-11-25), categories Plane Spotting, Simulators, Mobile Games, Travel Forums, Aviation Events, Travel Sites, Airplane Information. Rename routes and labels (keep slugs stable or redirect). Decided (B11, OI-19, 12-01): managed in the CMS like the FAQ, so the website **reads the backend CMS document** (same reader pattern as `lib/faq.ts`). Entries carry a staff-set **featured** flag (D1, 2026-12-02): featured entries are listed first in each category and marked as featured (a visible label, not colour alone). Entries from Josh (**Q17**) |

### 5.8 Game information (WB-GAM)

| ID | Task | State |
|---|---|---|
| WB-GAM-01 | About the game | Done (`/about`) |
| WB-GAM-02 | Game overview | Done (`/games`) |
| WB-GAM-03 | Game features | Done (homepage, `/games`, ranks page) |
| WB-GAM-04 | A brief per module | Done (`/games/[slug]`, 8 modules) |
| WB-GAM-05 | Download links | Blocked by OI-20; `/get-the-app` holds the "in development" copy |
| WB-GAM-06 | Game banners | Done 2026-12-08 for 7 of 8, 2026-12-10 for all 8, not deployed. The client's banners (2026-11-28) are `public/media/games/banner-<backendId>.webp` (960×540) and `-640.webp`, converted with sharp, **kept 16:9 uncropped** (a 3:2 crop cut the titles). `GameVisual` shows a banner whole with `srcSet` and drops the roundel badge (the banner carries the logo and title). All game visuals, photos included, are now 16:9 (`brand-refresh.css`) so rows line up. Alt text is "<name> game banner". **Tail Identifier uses the uncorrected banner since 2026-12-10 (user ruling "use the tail banner anyway for now")**: it still reads "Tail Spotter" and shows tails styled on American, Delta and United liveries. Swap it when Josh sends the corrected one (**Q14**); alt "Tail Identifier game banner, titled Tail Spotter". `/media/tail.webp` is now unused, kept for a rollback. ⚠️ The Aircraft Identifier banner shows an airline livery (Delta), and the 12-01 ruling says marketing images use no airline designs: ask Josh. Verified 12-08: typecheck, `npm test` 294/294, in-app browser `/games`, `/games/tail-identifier`, `/games/atc-match` at desktop and 375 px (no overflow, no console errors) |

### 5.9 FAQ (WB-FAQ)

| ID | Task | State |
|---|---|---|
| WB-FAQ-01 | FAQ page | Reader built 2026-11-26 against the Backend's draft 0.33.0 `FaqPublic` (Backend working tree, not yet committed; re-vendor `contracts/openapi.yaml` byte-identical when it is): `lib/faq.ts` (strict parse, 60 s cache, one request in flight, ETag/304, last good copy for a day on 429/5xx), `app/faq/page.tsx`, `components/FaqList.tsx`; "coming soon" when nothing is published or the backend never answered. Verified against a local fake backend: sections, empty category hidden, links, markup shown as text, deep link, no-JS HTML, 320 px. Josh asked for a CMS (11-26): plan [briefs/faq-cms-plan.md](briefs/faq-cms-plan.md) passed review; Backend document `faq` + public read (API 0.33.0, after the pending dev deploy), Admin FAQ desk, then the website reader. Answer renderer done 2026-11-26 (`lib/faq-answer.ts`, `components/FaqAnswer.tsx`, `tests/faq-answer.test.mjs`; shared byte-identical with the Admin preview). Text from the client only |
| WB-FAQ-02 | FAQ search | Done 2026-11-26 in `FaqList` (client-side filter, count announced, hidden without JS) |
| WB-FAQ-03 | Gameplay guides | Backlog; the per-game sections of the Flight Manual (CQ-5) are the guide text |
| WB-FAQ-06 | Flight Manual as the FAQ | Backlog. CQ-5 delivered 2026-11-30: `../../docs/flight-manual.md` (95 Q&As, verbatim); Josh edits it himself in the CMS `faq` document. **Edits decided 12-01, applied when it is loaded into the CMS** (the root Markdown stays verbatim): link the "LINK TBD" spots (Pass page, `/contribute`, the Photo Submission Policy) and "(CONTACT US FORM)" → `/contact`; drop "refresh the page / browser" (the games are app-only); add a Military Aircraft Identifier section (**Q20**: Josh sends the text or approves ours; the Admin loads the Manual without it until then and we don't write game rules); `atc@airplanegames.com` → `atc@playairplanegames.com`; "Photo of the Day" → "Plane of the Day". Decided (D3, 2026-12-02): the Admin loads the Manual onto dev as a CMS draft with these edits (`../../docs/briefs/admin-faq-flight-manual-on-dev.md`); Josh reviews and publishes on dev; staff copy it to live. **The website only reads the published `faq` document** (`lib/faq.ts`); no website load step |
| WB-FAQ-04 | Account support | Partial: sign-in, reset and verification help in the auth screens; no support page or recovery workflow |
| WB-FAQ-05 | Subscription information | Backlog; text from the client (CQ-1, CQ-5) |

The client's marketplace and FAQ ask (2026-11-26) is in scope now. CQ-2 and CQ-5 were answered 2026-11-25/30; the rest was decided 2026-12-01/02 (no web ads, Stripe, contact mail sent by the backend over SMTP, one address). What remains is content from Josh: Q1/Q2 (Pass), Q15 (mailbox), Q16 (products), Q17 (Aviation Community), Q19 (discounts).

### 5.10 Contact us (WB-CON)

| ID | Task | State |
|---|---|---|
| WB-CON-01 | Contact form | Done 2026-12-08 (T24), not deployed. `/contact` posts through a server action (`app/contact/actions.ts`) to `POST /v1/public/contact` (Backend 0.44.0), forwarding the visitor IP like the public reads. No Authorization header. The website sends no mail and logs nothing typed. Works without JS: the page re-renders with the answer and the typed values, and nothing goes in the URL. With JS there is no reload, and focus moves to the message box. 201 and 202 show the same thanks. A backend 422 marks each named field with its rule. 429 gives "try again in N minutes" from Retry-After. Anything else gives a generic retry message, and nothing typed is lost. Honeypot `website` is off-screen, `tabindex=-1` and `aria-hidden`, and is forwarded as given. No backend configured → "isn't available right now". Fixed in review: with JS, the category reverted to the first option after an answer (React form reset), so the form now remounts per answer. Verified 12-08 on the built Node server against a fake backend, with and without JS, at 320 px: sent, 429, backend 422 and local email error; values and category kept; IP forwarded; no overflow. `tests/contact.test.mjs`, `npm test` 322/322, build. Not run against the real backend (dev answers 202 until Josh's SMTP details arrive) |
| WB-CON-02 | General inquiries | Done with WB-CON-01: category "General" |
| WB-CON-03 | Support requests | Done with WB-CON-01: category "Support" |
| WB-CON-04 | Partnership inquiries | Done with WB-CON-01: category "Partnership" |
| WB-CON-05 | Spam resistance (rate limits per IP and account, server validation) | Backend-owned (D2): 5 per IP per hour, 200 per hour for all visitors, validation and honeypot. The website forwards the visitor IP (nginx `X-Real-IP` only), mirrors the validation for usability and shows 429 with Retry-After. No CAPTCHA |

### 5.11 Community (WB-COM)

| ID | Task | State |
|---|---|---|
| WB-COM-01 | Community forum (approved 2026-10-26) | **T44 built 2026-12-10 against contract 0.53.0 (Backend 99b54b7), verified on a local fake only; not live until the backend ships the forum.** /community, /community/{category}, /community/{category}/{topic} (keyset paging, `?around=` permalinks, plain-text bodies, removed placeholders), comment box states from the viewer read, post/delete/like/report (reason labels PROVISIONAL, U-4) as server actions behind the account fence, and the /account "Your community standing" section with appeals (U-2: outcomes on the standing read only, no email). Footer link and sitemap only, no nav item. **Callsign from the website (user ruling 2026-12-10, "Yes, let it"):** for `callsign_required`, the comment box and /account offer an inline claim that calls `PUT /v1/me` (idempotent handshake, the backend's own player row) and then `POST /v1/callsigns/claim`; the backend validates and stores it, the website keeps no copy, and the app pointer stays as secondary text. /account shows the Callsign. Checked locally: 342 unit tests, typecheck, build; guest pages axe-clean light/dark at 1280 and 320 with no 320 px overflow; read paths against dev.api 0.53.0 (schemas, cache headers, 304, 404s); signed-in walk on the auth emulator through every `blockedBy` state, a pending post, delete, a 429 keeping the typed text, like, report, both appeal kinds, and the Callsign claim (format, taken, 429, success, handshake before claim), all axe-clean. **Dev walk 2026-12-10 (signed out, devwebsite at aeb3cba, dev.api 0.53.0):** /community and the 4 category pages match dev.api (4 client categories, 0 topics, comments closed), unknown slugs 404, a malformed cursor is ignored, the footer link is present, and the sitemap is 404 on dev by design (not indexable). Axe-clean. One fix: at 320 px the 56 px heading "Announcements" overflowed by 8 px (WCAG 1.4.10); forum headings now scale to 13vw under 480 px and wrap as a last resort. No topic page on dev to walk (the Admin test topic was hidden). Planned 2026-12-09 (user ruling "Yes, build it"): [COMMUNITY_FORUM_PLAN.md](COMMUNITY_FORUM_PLAN.md), with pages, comment-box states, actions, appeal, AA and questions B-1…B-8 (Backend) and F-7…F-9 (user). Built after Backend T43 lands its contract. Earlier: planned, not built ([APPROVED_WEBSITE_DIRECTION.md](APPROVED_WEBSITE_DIRECTION.md)); missing from the proposal (OI-04); needs backend storage (SH-13) and Admin moderation (AD-COM-01) |

### 8. Non-functional (NFR-01…05)

| ID | Task | State |
|---|---|---|
| NFR-01 | Responsive desktop, tablet, mobile | Done for current pages (checked 320–1440 px, 2026-11-23) |
| NFR-02 | Current major browsers | Target (B12, OI-22, 12-01): **the latest two versions of Chrome, Safari (iOS and macOS), Edge and Firefox**. Partial. Chrome and Edge green (12-11), WebKit green apart from two known page errors that are not site code, Firefox not run. Details in NFR-05's "Browser matrix" notes. **Matrix 2026-12-15** (dev server with the demo-preview profile and the Auth Emulator, Playwright 1.62.1, `QA_BROWSER`). The suites need the dev server: a production build refuses the demo project and emulator by design (`lib/firebase-config.ts`), so auth suites can't run on `dist-node`. Chrome 158.0.8127.108, WebKit 26.5. `firebase-auth-qa`: Chrome 13 passed, 1 skipped (Google popup, emulator); WebKit 13 passed, 1 skipped, exit 1 on the harness page-error check only (36× "Importing a module script failed", the dev server's entry, cause (a) of 12-11). `browser-qa`: Chrome 8/8; WebKit 8/8 checks pass, exit 1 on page errors, (a) plus Usercentrics' `api.usercentrics.eu` fetches failing WebKit's access-control check from `127.0.0.1` (b). `api-qa`: 1/1 on both. `frontend-ui-qa`: 64/64 on both, 0 browser errors (WebKit's first run logged one `/sign-in` `useId` hydration mismatch on the password label, the 12-11 dev-server first-load one-off; the rerun was clean). Firefox: every suite fails at launch (`spawn UNKNOWN`). Playwright's firefox-1538 still won't start on this Windows 10 19045 PC: SideBySide event "Dependent Assembly mozglue … could not be found". **Fixed 12-15 (QA scripts, not a browser bug):** `a85529f` made the games search `type="search"` (role `searchbox`), so `browser-qa` and `frontend-ui-qa` timed out on `getByRole("textbox", { name: "Search games" })` in every browser. Both now look up `searchbox`. **Not run:** Firefox (needs another machine); Edge this round (green 12-11, untouched code paths); previous major versions; real iOS/Android Safari and Chrome; WebKit against a production build (the emulator can't be used there), so (a) remains unconfirmed on a built site. **Found:** with `core.autocrlf=true`, a fresh worktree checks out `contracts/openapi.yaml` with CRLF and 4 contract tests in `tests/media.test.mjs` and `tests/roles.test.mjs` fail. With LF, 373/373 pass. Fixed by the `.gitattributes` `eol=lf` rule for `contracts/` (9a51939). **Matrix 2026-12-16 (after layout slices 2–3, 9a51939…efa94bd; dev server, demo-preview profile, Auth Emulator on Android Studio’s JBR (OpenJDK 25), Playwright 1.62.1):** Chrome green: `firebase-auth-qa` 13 passed, `browser-qa` 8/8, `api-qa` 1/1, `frontend-ui-qa` 64/64. WebKit: `api-qa` 1/1; `firebase-auth-qa` 5 passed, 2 failed and `browser-qa` stopped at its first screenshot, both because WebKit never fires `load` on `/`. Cause isolated: the home teaser `<video src=identify-placeholder.mp4>`. Removing the element makes `load` fire; blocking the mp4, `preload="none"` or dropping the attribute does not. The file answers ranges (206) on dev and the dev server, and `/faq` loads fine. The same hang shows on hosted dev, so it is not the dev server. The video dates from 11-23 and WebKit passed on 12-15, so this is Playwright’s Windows WebKit media stack on this PC, not a site change. `frontend-ui-qa` on WebKit was stopped (it hangs on `/` the same way). Not checked on real Safari. Evidence JSON/PNGs from these runs were not kept (the committed ones stay). |
| NFR-03 | SEO structure | Done 2026-12-08, not deployed. `app/robots.txt/route.ts` and `app/sitemap.xml/route.ts` are route handlers, not Vinext metadata routes: those can't read the host and send a shared-cache header with no `Vary`. Rules are in `lib/seo.ts`. **Only `playairplanegames.com` is indexable**, read from `Host` (nginx sets it; `X-Forwarded-Host` is ignored because a visitor can send it). Every other host gets `Disallow: /`, a 404 sitemap and `noindex`. The sitemap lists the public static pages only. The root layout's `generateMetadata` sets `metadataBase`, robots and Open Graph/Twitter defaults (image `hero.jpg`). Per-page descriptions reuse each page's existing copy. Replaces the old noindex-everywhere. **User ruling 2026-12-08: the apex is indexable** once deployed; `dev.` and every other host stay noindex. Per-page Open Graph/Twitter title and description since 12-08 (T37): `pageMetadata()` in `lib/seo.ts` repeats siteName and the image, because Next shallow-merges `openGraph`. Each page reuses its own copy; home, Marketplace lists, search and the legal pages keep the site description; `/contribute` uses its heading. Rendered tags checked on the built Node server for /, /games, /games/atc-match, /about, /contribute and /faq. Open: Reading headers in the layout renders pages per request, cost not measured (NFR-04). The info-page slug list is hard-coded in `lib/seo.ts`. Verified 12-08: `tests/seo.test.mjs`, typecheck, `npm test` 294/294, `npm run build` and `build:node`. The subagent curled the built Node server with apex and dev `Host`. Not checked on the real hosts **12-15 (SEO pass):** sitemap and robots re-checked: apex-only host, `sitePath` prefix on every `<loc>` and the `Sitemap:` line, static public pages only (no `/account`, `/sign-in`, `/sign-out`, `/play`, `/api`, `/admin`, search or per-item URLs). Added: canonical URLs (`alternates.canonical` plus `og:url`, the app path without query, resolved against `metadataBase`) on every public page through `pageMetadata({ path })`; not-found fallbacks get none. `robots.txt` on the apex now also has `Disallow: /api/`. `/account`, `/sign-in`, `/sign-out` and `/play` send `noindex, nofollow` on every host (they had inherited the apex's `index`). No new copy: titles are the pages' own headings. Tests in `tests/seo.test.mjs`. OG image stays `hero.jpg` everywhere; a Plane of the Day detail page could use its own photo later **Deployed to dev 2026-12-16 (f42e127):** `robots.txt` is `Disallow: /`, `/sitemap.xml` 404 and every page `noindex, nofollow` (not the production host); canonicals on `/`, `/games`, `/faq`, `/contact` are dev-host URLs; `/sign-in` and `/account` have no canonical. Production host not checked (not deployed). |
| NFR-04 | Performance | Target (B12, 12-01): **LCP ≤ 2.5 s on mobile**. **Measured 2026-12-08 (T38)** with Lighthouse 12.8.2 mobile on the local Node build (`dist-node`, 127.0.0.1, no nginx). **Simulated throttling overstates locally:** the page paints after the JS has arrived, so the 400 KB of JS counts as an LCP dependency. Numbers below use `--throttling-method=devtools`. **Fixed:** above-the-fold images were lazy or low priority. The first game card on `/games`, the visual on `/games/<slug>` and the coming-soon photo now load eagerly with `fetchPriority="high"` (`GameVisual priority`). /games 5.0 → 2.9 s, /games/atc-match → 3.0 s, /faq 5.1 → 2.9 s. LCP now equals FCP. **Remaining, not website code:** (1) ~~Usercentrics `uc-block.bundle.js` synchronous in `<head>`~~: removed 2026-12-08, see below. (2) On a first visit the cookie banner itself becomes the home page's LCP (16 s): its UI comes from Usercentrics. Home without the banner: 2.7 s. (3) Render-blocking CSS (`index` 39 KB + `PublicShell` 10 KB). (4) Firebase SDK and auth iframe on every page (Firebase `getAuth()`), about 0.3 s simulated. nginx HTTP/2 and caching are the server folder's. Measure on `dev.` once hosted. **Measured on `dev.` 2026-12-08** (deploy `4dfa3f1`, Lighthouse 12.8.2 mobile, from this machine). DevTools throttling LCP: `/games` 4.3 s, `/games/atc-match` 3.4 s, `/plane-of-the-day` 3.3 s, `/marketplace` 3.5 s. On `/` (15.5 s) and `/contact` (13.8 s) the first-visit cookie banner is the LCP. Simulated throttling gives 3.8–5.3 s, and 9.8 s on `/contact`. **With the Usercentrics script blocked:** `/` 3.2 s, `/games` 2.9 s, `/contact` 3.0 s, so on the real host it costs 1–1.4 s. Then LCP = FCP: render-blocking CSS (`index` + `PublicShell`, about 49 KB; Lighthouse estimates 1.4–1.8 s on this connection). Dev serves **HTTP/1.1** (no HTTP/2: server folder), Brotli on, `/_next/static` cached a year immutable, `/media` 1 h. Target 2.5 s not met on dev. **Consent change 2026-12-08 (user ruling "try loading it later"), not deployed.** `uc-block.bundle.js` and its preconnect/preload are gone from `app/layout.tsx`; the CMP loader stays async. Safe because the client's Usercentrics settings (`U4rmjBh4mHjiQf`) list no service but the CMP itself, so the auto-blocker blocked nothing. On dev it did not stop Bookshop.org either: the Marketplace iframes loaded before consent, with GTM, Cloudflare Insights and `__cf_bm`/`cf_clearance` cookies. Now `components/BookshopFrame.tsx` shows a placeholder with a "Show Bookshop.org preview" button; the iframe loads on that click (remembered for the tab) or when a Usercentrics service named "Bookshop" is consented (Josh would have to add it). Verified on the local build with a fake backend (first visit, no consent): `/`, `/contact`, `/aviation-community`, `/marketplace/books/kids` and `/marketplace/item/book-1` request only Usercentrics hosts, set no cookies, load no frames, and the banner appears. **After, local build, devtools throttling:** FCP `/` 2.7 s (dev before 4.3 s), `/contact` 2.4 s (3.7 s); LCP `/games` 2.6 s, `/marketplace` 2.4 s. **Not fixed:** on a first visit the banner is still the LCP on `/` (13.4 s) and `/contact` (13.8 s): the async loader fetches about 20 files in sequence before the banner text paints, and that text is larger than anything above the fold on those pages. Fixing it means a smaller banner (Usercentrics settings, Josh) or a larger first-screen element on those pages; returning visitors with consent don't get the banner. Local vs dev differ (no nginx, no network), so re-measure on `dev.` after deploy. **Banner LCP fixed 2026-12-08 (user ruling "Bigger page top"), not deployed.** Why the banner won on `/`: the hero used a `reveal` animation from `opacity: 0`, and Chrome never counts an element whose first paint is invisible, so the hero heading, text and photo were skipped although the heading is twice the banner text's area. The animation now moves only (still off under reduced motion). On `/contact` the heading alone was smaller than the banner text at mobile widths, so the client's banner photograph (`flight-line`, the homepage placeholder) sits under the title, `fetchPriority="high"`. Chrome LCP entries, first visit with the banner: `/` is the hero `p` at 320 px, the `h1` at 412 px, the photo at 1350 px; `/contact` is the photo at all three; the banner never replaces them. **Lighthouse devtools, local build, first visit:** `/` LCP 13.4 → 2.8 s (hero photo; FCP 2.4 s, CLS 0.03), `/contact` 13.8 → 2.3 s (LCP = FCP, CLS 0). Re-measure on `dev.` after deploy. **Critical CSS evaluated 2026-12-08, not shipped.** The first stylesheets are `index` 41.6 KB + `PublicShell` 9.6 KB, but only about 8 KB + 2 KB with brotli. The local Node build serves them uncompressed (Vinext compresses static files only when a precompressed `.br` sits beside them; nginx compresses on dev), so the local numbers above overstate the CSS cost. Measured through a local proxy that adds brotli like nginx (Lighthouse devtools, 2 runs each). **As built:** LCP `/` 1.9–2.1 s, `/contact` 1.7–1.8 s, `/games` 2.0–2.1 s, all within 2.5 s. **With the CSS inlined into the HTML:** FCP drops by about 0.8 s and LCP to `/` 1.2 s and `/contact` 1.5 s, while `/games` stays at 2.1 s (image-bound). But CLS rose to 0.23 on `/games` and 0.07 on `/`. Also, the plugin (`@vitejs/plugin-rsc`) renders the links as React precedence stylesheets and has no inline option, so shipping it means rewriting streamed HTML in the server and React re-adding the links on hydration. **Not dropping the font preloads either:** no measurable change. So no website change for now. The remaining gap on `dev.` is the transport: HTTP/1.1 with no HTTP/2 (server folder). Re-measure on `dev.` after deploy and HTTP/2 before reopening inlining **Hosted dev, 2026-12-16 (f42e127, first Hostinger deploy of `codex/cloudflare-prototype`, nginx + Node):** Lighthouse 12.8.2 mobile on `https://dev.playairplanegames.com/`, run from the dev machine. Default simulated throttling, 3 runs: LCP 5.0 / 3.3 / 3.3 s (median **3.3 s, misses 2.5 s**), FCP 2.4–2.5 s, TBT 30–50 ms, CLS 0–0.032, performance 74/85/83, accessibility 100, best practices 100 (SEO 58 is the dev host’s intended `noindex`). Devtools throttling, 2 runs: LCP 3.6 / 3.3 s. LCP element is the home `<h1>` text, so no image delay; the simulated TTFB phase is 1.4 s (44 %), root document 400 ms observed. Render-blocking: `index` CSS (13 KB) and `PublicShell` CSS (2 KB); page weight 1,126 KiB. Not a field (CrUX) measurement. Open: cut the server response and the render-blocking CSS before production. |
| NFR-05 | WCAG 2.1 AA | Target confirmed (B12, 12-01). Ongoing practice (keyboard, focus, contrast per change). **Audit 2026-12-08 (T39, no browser matrix):** axe-core 4 (WCAG 2.0/2.1 A and AA rules) on 18 public pages, dark and light themes, 1280 and 320 px, on the local Node build, plus `/` and `/contact` with the Usercentrics banner loaded. A keyboard pass covered tab order, focus visibility, the skip link and the mobile menu, and a screen-reader semantics check covered names, labels, the contact form's error alert and `aria-describedby`. **Fixed:** (1) the brand link's name ("Airplane Games home") left out its visible text and the two words ran together, failing 2.5.3 Label in Name; it is now "Airplane Games The Aviation Arcade home" with a space in the visible text. (2) Escape closed the mobile menu but dropped focus to the page; focus now returns to the menu button. (3) 2026-12-10 (T44 signed-in axe run): the header account button was named "Account menu" without its visible display name (2.5.3); it is now "<display name> account menu", and role-auth-qa.mjs matches /account menu$/i. The Admin repo fixes its own copy. **Open, third party:** `/privacy` has a link inside a `<summary>` (axe nested-interactive) in the Termageddon policy HTML; the fix belongs in the Termageddon policy, not our markup. The Usercentrics banner showed no axe violations. **Browser matrix 2026-12-11 (T39):** the suites take `QA_BROWSER` (`chrome` default, `msedge`, `chromium`, `firefox`, `webkit`; `scripts/qa-browser.mjs`). Run on the local dev server (demo-preview profile, Auth Emulator, Playwright 1.62.1) with **Chrome 158.0.8127.108 and Edge 158.0.4370.61**, all green on both: `firebase-auth-qa` 13 passed, 1 skipped; `browser-qa` 8; `api-qa` 1; `frontend-ui-qa` 64 (dark and light at 320/768/1024/1440 px on 7 routes, keyboard, skip links, mobile menu, iPhone 13 emulation). `frontend-ui-qa` now blocks the Usercentrics/Termageddon hosts as `firebase-auth-qa` already did: once loaded, the banner takes focus and adds its own `<h1>Privacy Settings</h1>`, which failed the one-h1 check and stalled the mobile-menu tap. It also ignores the console line for `/api/featured`'s 503, the designed "unavailable" answer with no game backend locally. **WebKit 26.5 (Playwright webkit-2336, installed 2026-12-11 on the user's yes):** `api-qa` 1 passed; `frontend-ui-qa` 64 passed, 0 browser errors (on a warm server: the first run, right after the dev server started, logged a sign-in hydration `useId` mismatch from the dev server's first-load rebuild that did not recur); `browser-qa` all 8 checks pass and `firebase-auth-qa` 13 passed, 1 skipped, but both exit 1 on their page-error assertion. The page errors are not site code: (a) "Importing a module script failed" thrown at `virtual:vite-rsc/entry-browser:7`, the dev server's top-level `await import()` of the app bundle, which WebKit rejects when a test navigates away before the dev module graph has loaded (Chrome cancels silently; a production build bundles the entry differently); (b) in `browser-qa`, which does not block third parties, Usercentrics' own `api.usercentrics.eu` settings/translations fetches fail WebKit's access-control check from a `127.0.0.1` origin. Not yet run against a production build in WebKit, which would settle (a). **Firefox not run:** Playwright's Firefox build (firefox-1538) downloads but won't start on this Windows 10 19045 PC, even after a forced reinstall: Windows reports "side-by-side configuration is incorrect", and the event log names the dependent assembly `mozglue` 1.0.0.0. Every suite fails at launch (`spawn UNKNOWN`); try another machine or the installed Firefox. Also not run: the previous major version of each browser (only the installed one is available locally); real iOS/Android devices. **Third party, not patched:** the Termageddon `/privacy` `<summary>` link (above) and the Usercentrics banner's extra `h1`. **Screen-reader pass (user, NVDA + Chrome or Firefox on Windows; VoiceOver + Safari on macOS and iOS), not done yet:** (1) `/`: landmarks banner/main/contentinfo, one h1, "Skip to content" moves into main; (2) header: brand link reads "Airplane Games The Aviation Arcade home", the menu button says expanded/collapsed, Escape closes it and focus returns to the button; (3) `/sign-in`: every field has its label, a wrong password is announced, "Create an account" moves focus to the "Create your account" heading; (4) `/contact`: required fields, the error alert and field hints are read, the sent message is announced; (5) `/contribute`: file input and agreement checkboxes are labelled, upload errors are announced; (6) a community topic signed in: the comment box label and character count, the Callsign field hint and errors, the like button's pressed state, the report form; (7) `/marketplace`: card titles are links, the product page photo reads "Photo for <title>", the Bookshop preview button, "Check it out" says it opens a new tab; (8) `/plane-of-the-day`: image description and photo credit; (9) the Usercentrics banner: reachable, named Accept/Deny buttons, focus returns to the page after a choice (third party: report, don't patch); (10) `/account`: Callsign, Pass state and forum standing are read. Note anything unclear or silent with the page and step **Pass 2026-12-16 (after layout slices 2–3):** axe-core (wcag2a, wcag2aa, wcag21a, wcag21aa) on `/`, `/games`, `/faq`, `/contact`, `/sign-in`, `/account`, `/plane-of-the-day` × light/dark × 1280/375 px × signed out/signed in (56 runs, Chrome, dev server): **0 violations**, colour contrast included. Keyboard walk (Tab, consent banner blocked as in the suites), light and dark: every page starts at “Skip to content”, no focused element without a visible outline or ring, no backward jumps in order. With `prefers-reduced-motion: reduce` no animation is running. Each page has one h1, one main, `lang=en` and a skip link. **Fixed:** `/games` jumped h1 → h3 (game cards); the catalog now has a visually hidden h2 “Games” (`a46c9f6`). Not done: screen-reader pass (NVDA/VoiceOver), 200 % zoom/reflow, the cookie-consent dialog (third-party), WebKit and Firefox. |

## Self-serve photographers and contract 0.33.0 (2026-11-26, Backend c0a2b62)

Brief `../docs/briefs/self-serve-photographer.md` (user ruling 2026-11-26: any registered account with a verified email may
send photos, no approval; staff still review every photo). `contracts/openapi.yaml` is the 0.33.0 byte copy (sha256
fdc5efd8…; brings 0.31.0 Code Search, game only, 0.32.0 self-serve photographer, 0.33.0 FAQ).

- `/contribute` (`PhotographerAccess`): a verified, unblocked account turns photo submission on by itself
  (`POST /v1/me/roles/photographer`, once per page) and the page reloads into the photo form; a failure shows the
  reason and "Try again". Unverified → verify first (account page link). Blocked → "This account can't send photos",
  nothing else. No request, approval or "wasn't approved" states.
- `SUBMISSION_LIMIT` (backend 429 `submission_limit`, 20 photos waiting for review): its own message, classed as an
  error, not "the service is busy".
- `roleActions` drops approve/reject (removed in 0.32.0). "Approved photographer" wording replaced on the account page,
  server messages, README, AGENTS.md and scenario C1.

Verification: typecheck, `npm test` 273/273 (contract test on 0.33.0; new SUBMISSION_LIMIT cases), eslint (no errors).
Browser (auth emulator, `store-qa` profile, a local fake of the role routes): a verified account with no role opened
`/contribute`, one POST was made and the photo form opened; a blocked account saw only the blocked message. Not checked
in the browser: the unverified-email state and the limit message on a real upload. Not run against the real backend.

## Brand refresh: game blue, logo, game roundels, new screens (2026-11-26)

Design round from "website notes 1" and the SRS website screens. Client copy is unchanged (user ruling
2026-11-26: keep the client's text). All styling is in `components/brand-refresh.css`, loaded after
`globals.css`. Dark (default) uses the game's Atlantic livery; light keeps cream with #132a4a ink. Logo lockup
larger (60px mark, brass rim, brass descriptor), header links 16px. The eight game tiles and game pages use the
game's own module roundels (`public/media/games/`, from Unity `Art/Branding/ModuleIcons`) on their ticket
colours with the radar rings, replacing generic icons; photo tiles carry the roundel as a corner badge. Game
pages put the roundel beside the title and the client's "Your Mission" line in a card. The rank ladder has a
numbered brass slot per rank for the insignia. The homepage video sits beside its heading. The "coming soon"
screens (Marketplace, FAQ before publish) are a split layout with a client Plane of the Day photograph.
Not done: game screenshot carousels (no release screenshots yet), insignia art, Pass/Partners/Contact pages
(client content, CQ-1/CQ-3, OI-19).

Verification: typecheck, `npm test` 273/273, `npm run build`; eslint on changed files: only the existing
`PublicShell` set-state-in-effect errors and `<img>` warnings. In the browser pane (dev, 5173): home, games,
Airport Spotter and Tail Identifier pages, ranks and Marketplace at 1440 in dark, a game page in light, home
header at 390; no horizontal overflow. Browser QA suites not run.

## Sign-in fixes: Google button, revealed password, local project (2026-11-26)

Brought over from the Admin session's sign-in fixes (Admin `docs/TASKS.md`, 2026-11-26; copied modules
`components/AuthForm.tsx`, `components/account.css`), plus one website bug.
- **Google button** follows Google's Sign in with Google branding guidelines: the standard colour "G" (inline SVG),
  40 px tall, Roboto/Arial 14 px medium, 12 px padding, 10 px gap, 4 px radius, light `#FFFFFF`/`#747775`/`#1F1F1F`,
  dark `#131314`/`#8E918F`/`#E3E3E3`, 8% hover layer. Same accessible name and `.auth-google` class (QA scripts).
  The website's 48 px override in `community-sign-in.css` no longer applies to it. Roboto is not self-hosted, so
  Windows shows Arial (same as Admin).
- **"Password seen":** the show/hide state was never reset. A password revealed on Sign in carried over, so "Create
  your account" opened with the new-password field as `type="text"`: the password showed as it was typed, password
  managers ignored the field and the browser could keep it in its ordinary form history. Every mode switch now
  clears the password and hides it (`changeMode`), and submitting hides it before anything is sent.
- **Wrong-password copy** on the emulator says it has only the seeded test accounts.
- **"Sign-in not working" locally:** `.dev.vars` still pointed at the retired `airplane-games-auth-20261022`
  (ruling 2026-11-16), so `airplane-games-9fe1e` accounts can't sign in on 5173 with it. Both hosted sites
  (`playairplanegames.com`, `dev.`) serve `airplane-games-9fe1e`. Run locally with the emulator profile
  (`DEV_VARS_PROFILE=demo-preview`, launch config `website-demo-5194`) or put the 9fe1e web config in `.dev.vars`.
  The Usercentrics blocker was ruled out: Firebase's Google scripts and auth iframe load unblocked.

Verification: typecheck, `npm test` 273/273, eslint clean on `AuthForm.tsx`. In the browser pane on the emulator
profile: button computed values in dark and light; reveal → Create an account opens hidden and empty; a new
emulator account signs up and lands on `/account?verify_email=1`; a wrong password shows the emulator copy; the
seeded account signs in. **Not walked:** Google sign-in (the pane blocks popups), hosted sign-in, `test:auth`.

## Plane of the Day from the backend (2026-11-27, server hosting A3)

Brief `../docs/briefs/website-a3-plane-of-the-day.md`. The plan passed the review gate with changes (senior lead and
frontend expert); the diff review's three findings (next-day copy, `Etc/GMT+5` zones, the archive note before an
answer) are fixed. The homepage (`<Featured compact />`) and `/plane-of-the-day` read the backend's anonymous
`GET /v1/public/plane-of-the-day` (contract 0.33.0) through this server. No login is needed anywhere.

- `lib/plane-of-the-day.ts`: a strict parser for `PlaneOfTheDay` / `PublicFeature` / `ImageRef` / `MediaLicence` (a
  body that doesn't match is a failure) and an in-process cache. **Key = the viewer's day** (the route computes it from
  the browser's `timeZone`: a name `Intl` refuses is 422; a real name outside the contract pattern, such as
  `Etc/GMT+5`, reads as UTC). The backend is asked with that zone. The answer is always labelled with the key day and
  features dated after it are left out (the backend's clock may already be on the next day near midnight). Per day: one request in flight, fresh for 60 s; 429/5xx/timeout
  (2.5 s)/malformed keep the last good copy for up to 24 h (Retry-After honoured, max 10 min). Signed links last
  hours, so each 60 s refresh renews them long before `expiresAt`; in a stale copy a link past `expiresAt` is served
  as no image. A new day with no answer yet falls back to the previous day's copy.
- Only https image, licence and source links are shown (anything else is dropped, never a mixed-content request).
  `photographer` (staff-typed) and `instagram` (not consent-gated, WB-HOM-05) are dropped in the reader and never
  reach the browser. The one public credit is `image.licence.credit`.
- `/api/featured` keeps `{ featured, archive }` and adds `day`; `archive` is every feature after the first. 503 when
  the backend is not configured or there is no good copy. `GET /api/photos/:id` is retired: the browser loads
  `image.url` from the CDN. `RouteDeps` lost `db`/`photos`/`content` (no website route used them; the Admin's copy
  already has only `principal` and `backend`) and gained `planeOfTheDay`.
- `components/Featured.tsx`: four states. Loading = an empty frame (no sample flash). Feature = image (the backend's
  width/height; `onError` and a null link show the frame), "Today's Featured Aircraft" only when the feature's date
  is the served day (otherwise "Recently Featured Aircraft"), credit and date, then licence (linked when set), Source
  and attribution lines only when set. **No feature and unreachable show no photo and a short note (user,
  2026-11-27)**; the client sample photo is no longer shown. The note is a live region mounted from the start.
- Retired: `lib/editorial/{content,content-d1,store}.ts`, `lib/military.ts` (the withdrawn Claude-drafted roster),
  `tests/content-store.test.mjs`, `tests/military.test.mjs`. Kept for `npm run media:export` (hosting I-4):
  `lib/submissions/*`, `lib/d1/kernel.ts`. Now unused, left for a later trim: `lib/server.ts` `database()`/`audit()`/
  `bucket()`, `EditorialData`/`EditorialRecord` (still used by `lib/demo-samples.ts` and `lib/rules.ts`).
- Env: `GAME_API_BASE_URL` (already in `web.env.example`); no new key. `../server/` notes are outside this repo.

**Assumptions, asked of the Backend 2026-11-27 (another session), not waited for:** (1) dev-waived photos
(`licence_waiver='dev-demo'`, no licence) appear in this read on dev; the route text says only photos "with a licence
credit" are returned, so if they don't, dev shows the empty note until licences exist, and the fix belongs to the
backend. A null licence is handled either way (no credit, licence or source line). (2) `instagram` stays hidden until
the backend gates it on display consent.

Verification: typecheck clean, `npm test` 275/275 including the new `tests/plane-of-the-day.test.mjs`
(20 tests: parse good and bad bodies, empty list, null image link, null licence, http links dropped, per-day key,
one in flight, 429 with a stale copy and Retry-After, 5xx and malformed bodies, 24 h stale limit, timeout, expired
link in a stale copy, the midnight fallback, a backend already on the next day, no backend configured, the route's mapping, 200/503/422 and the UTC fallback), `npm run
build` passes, eslint has no errors on the changed files.
In the browser pane on `npm run dev` (port 5195, `GAME_API_BASE_URL` pointing at a local fake of the 0.33.0
contract; nothing hosted was touched): **unreachable** (fake answers 503, no copy) shows no photo and "Plane of the
Day is unavailable right now"; **empty** (`features: []`) shows the frame and "No Plane of the Day has been
published yet"; **feature** shows the image (not lazy, 1600 px natural width), "Today's Featured Aircraft", the
licence credit and date, the licence and Source links (`rel="noopener noreferrer"`, same tab), and an archive item
with a null link and null licence shows the frame and no credit, licence or source line. The staff-typed photographer
and the instagram value from the fake never reach the page. A fake answer slower than 2.5 s timed out and the last
good copy stayed. The first render (loading) carries the frame and `aria-busy` and no sample text. At 375 px all
three states hold with no horizontal scroll; desktop checked for the feature. Console: no errors on the feature and
empty loads; the unreachable state logs the browser's own line for the intended 503 from `/api/featured`.
**Not verified:** the hosted dev site (deploy is the user's step, and dev has no published photo yet), real signed
Bunny CDN links, light theme, the 24 h stale path and the midnight fallback outside unit tests.


## Dead Admin workspace CSS removed (2026-12-08)

`app/globals.css` still held the Admin workspace styles from before the Admin split (sidebar, layout, tables, panels,
stats, review panel). None of their classes is rendered by the website. Removed with PostCSS, rule by rule: 97 rules
whose every selector names one of 30 classes no website source file uses (453 lines). Kept: `.admin-gate*`,
`.skeleton`, `.photo-preview-label`, `.brand-*` and every public rule in the same media queries. Admin's own fixes
(sidebar collapse, table scoping, heading and text sizes) are in the Admin repo, `756d134`, `0fa3237`, `fd92ae5`.
Verification: `npm run build` complete; on the dev server the CSS no longer has `.admin-table` and still has
`.admin-gate`; home at desktop, and `/contribute`, `/account`, `/faq`, `/marketplace`, `/plane-of-the-day` at 375 px
render with no horizontal scroll. **Not verified:** the admin gate pages (no route rendered one locally), light theme.

## Layout boundary: Tailwind owns layout, CSS owns skin (2026-12-15)

Rule in `AGENTS.md` ("Layout boundary"). Breakpoints are px in `@theme` (`md` 768, `lg` 901), so `max-md:`/`max-lg:`
match the old `max-width: 767px`/`900px` rules; outliers 899/699/380 were aligned to 900/767/374. The legacy
`.field`/`.form-grid`/`.actions`/`.section` layout sits in `@layer components` so utilities override it.
`components/layout/primitives.tsx` (`FormGrid`, `Field`, `Actions`) now carries Contact, the forum forms and the
Marketplace and archive searches; the Games and FAQ searches use utilities directly. No `style={}` left (eslint
`react/forbid-dom-props`); `tests/css-boundary.test.mjs` fails on new plain-CSS layout for the shared classes.
Also: theme-color meta, scrolling policy tables, `…` in loading labels, spellcheck off on email inputs.
Field gap is 8 px (was 7 px) on migrated forms. Verification: computed styles and boxes on 12 pages compared before and
after at 375 and 1024 px (only the 1 px field gap differs); breakpoints checked at 320, 767/768 and 900/901; typecheck,
351 tests and `npm run build` pass; lint unchanged (21 errors, 33 warnings, all predating this work).
**Kept on the legacy classes:** `AuthForm` (5 px vs 7 px field gap per page), `MediaContribute`, `MediaSubmission`.
**Not verified:** forum forms and `/contribute` signed in (no backend locally), the embedded policy table (embed not
loaded locally), dark theme, 200% zoom. `components/SubmissionForm.tsx` is imported nowhere (1,244 lines).

## One account lookup URL, server-owned schema (2026-12-15)

- [x] `lib/account-view.ts`: one strict zod `accountViewSchema` (the server's response model) and one builder,
  `accountView(principal, include, clientFor)`. Pass and forum standing are read in parallel, and each fails on its own
  (`ok` / `unavailable` / `hidden`). Pass carries only `firstClassPass` and `firstClassUntil`.
- [x] `GET /api/account?include=pass,forum` is the only account lookup. Without `include` it returns the old
  snapshot fields. An unknown `include` gets 400 `INCLUDE_INVALID`; a different `X-Account-Session` gets 409
  `ACCOUNT_CHANGED`; a sign-in outage gets 503. Guests and the demo account get 200.
- [x] Deleted outright: `/api/account/pass`, `/api/account/forum`, `lib/account-server.ts`, and the hand-written shape
  checks in `AccountPage` and `ForumStanding`.
- [x] `/account` renders on the server from `currentPrincipal()` (one verification per request). Sections show
  only when the server's `sessionKey` matches the account `AccountSession` confirmed. Otherwise they show "Checking…" and
  call `router.refresh()`. The Callsign claim's own `refresh()` replaces ForumStanding's re-read.
- Verified: typecheck; `npm test` 359/359 (6 new in `tests/account-view.test.mjs`); lint no new errors; against the dev
  server: `/api/account` 200, `include=pass,forum` 200 (guest, sections hidden), `include=roles` 400, old route 404,
  wrong fence 409. **Not verified:** signed in (the dev server uses the real Firebase project, not the emulator), so
  `/account` with live sections and the fence-mismatch refresh were not seen in a browser; the new `scripts/api-qa.mjs`
  checks were not run (Playwright is not installed here). Admin, Backend and Unity follow-ups are coordinated by the
  "Pipeline tasks and SRS planning" session.

## Audit findings 4–18 (2026-12-15)

- [x] 5 media uploads: one buffer from Content-Length (short body is 400), at most 8 per process (503 `UPLOADS_BUSY`,
  `Retry-After: 5`). 15: one `MEDIA_MAX_BYTES` and one sniffer (`lib/media-form.ts`).
- [x] 6, 10, 11, 12 sign-in: no roles read; 60 s iat/auth_time leeway and `clockTolerance: 5`; bad body 400,
  misconfiguration 503; cookie builder and status mapping in `lib/auth-session.ts` with tests.
- [x] 7 marketplace and Plane of the Day serve a copy under 24 h at once and refresh it in the background.
- [x] 8 forum: non-200 bodies cancelled; the topic page refuses unknown categories before the topic cache.
- [x] 9 router: every non-GET route gets the origin check unless it sets `mutation: false`.
- [x] 13 removed 14 unused packages; kept `class-variance-authority`, `radix-ui`, `lucide-react` for the shadcn branch.
- [x] 17 Bunny `get()`: 15 s to headers, then 60 s for the photo.
- [x] 18 `/api/health` reports `visitorIp`. The deploy script (`../server/web-deploy.sh`, not this repo) should
  check `"visitorIp":true` on the public URL.
- Not done: 4 (a cross-request roles cache breaks the "read per request" rule; `/account` is down to one roles read
  since the account-view change); 14 (D1 code stays until the remote `npm run media:export` runs); 16 (the role helpers
  are shared with the Admin copy, so they're deleted only if both repos agree).
- Verified: typecheck, `npm test` 371/371, lint unchanged (21 errors, 25 warnings, all older), `npm run build`.
  Not verified: real uploads, sign-in or the topic page in a browser.

## D1 archived and its code removed (2026-12-15)

- [x] User ruling: archive only. The old D1 photos are owned by accounts in the retired Firebase project and can't be
  reassigned, so they are not imported.
- [x] `npm run media:export -- --remote` ran read-only against live D1. The database held only the two demo sample
  proposals (`demo-submission-aircraft`, `demo-submission-atc`), so the bundle is empty; `--verify` found no drift. The
  bundle is under git-ignored `outputs/media-export/20261215T125846Z` (no photos).
- [x] Deleted (audit finding 14): `lib/server.ts`, `lib/submissions/`, `lib/d1/`, `lib/demo-samples.ts`, `db/`, `drizzle/`,
  `drizzle.config.ts`, `limitedForm`, the export script and `scripts/media-export/`, their tests, the `media:export` and
  `db:generate` scripts and the `drizzle-orm`/`drizzle-kit` packages.
- Kept: the D1 database itself and Bunny `submissions/` in Cloudflare (deleting them needs the user's yes);
  `wrangler`, still referenced by `scripts/tool-environment.mjs`.
- Verified: typecheck, `npm test` 297/297, `npm run build`, lint unchanged (21 errors, all older).
