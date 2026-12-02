# Airplane Games — public website

The standalone website repository is **`H:\Work\TheAviationArcade\website`**.
Run every command below from this directory. It contains the branded homepage, eight-game catalog,
Plane of the Day, the player area and the photographer area (`/contribute`).

**The Admin (staff desks) is its own repo**, `H:\Work\TheAviationArcade\Admin`, served at
`admin.playairplanegames.com` / `dev.admin.playairplanegames.com` (decision I-1, 2026-11-13). This repo has
no `/admin` pages or admin API; for staff accounts the account menu links to the Admin host.

Product login uses **Firebase email/password, Google and Apple** (Apple since 2026-11-27, Unity ADR-0006 amendment). Account controls include My account,
the photo area, email verification, password reset and logout.

## Demo account

With the Auth Emulator running, use `npm run demo:preview` and open http://127.0.0.1:5186/sign-in.
The local-only account is `demo-pilot@sites.test`, password `LocalPreview-2026!`.
This dedicated profile leaves `.dev.vars` and other local servers alone.

On this website the demo account lands in the player area, view only; it can't send photos. The view-only
demo of the editorial desks is on the Admin (its own repo). See [demo setup and boundaries](docs/DEMO_PREVIEW.md).

## First-time local setup

Use Node.js 24 (minimum 22.13). Install the locked dependencies and create local settings:

```powershell
Set-Location 'H:\Work\TheAviationArcade\website'
npm run install:ci
if (!(Test-Path -LiteralPath '.dev.vars')) {
  Copy-Item -LiteralPath '.dev.vars.example' -Destination '.dev.vars'
}
```

Keep `.dev.vars` private. The example connects to the local Firebase Auth Emulator and the local game
backend. Preserve other settings if the file already exists.

### Staff and photographer roles

There is no website allowlist. `ROLES_SOURCE` picks where roles come from:

- **`mock` (the default, and what deployments use until the backend is hosted).** Roles come from
  `MOCK_ADMIN_EMAILS` and `MOCK_PHOTOGRAPHER_EMAILS` (comma-separated; a verified email is required and
  the demo account never matches). The admin Users section and photographer requests are hidden, and
  `/contribute` tells other accounts that photographer access is set up by the team. Deployments upload
  the lists as secrets. Locally, `.dev.vars.example` makes the seeded `seedy@sites.test` editor the
  mock admin.
- **`backend`.** Roles come from the game backend (`GET /v1/me/roles` with the member's own token at
  `GAME_API_BASE_URL`); the mock lists are ignored. Staff means an active `admin` row, a verified email
  and not the demo account. Photo submissions need an active `photographer` row. Since openapi 0.32.0
  (vendored in `contracts/openapi.yaml`) a verified account gets it with no approval: `/contribute` turns
  it on for the account and opens the photo form. In the Admin's Users section "Remove" revokes the role
  (the account can turn it on again); "Block" stops an account sending photos until it is unblocked; an
  account may have at most 20 photos waiting for review. An admin's email is typed by an
  admin, shown as unverified and editable, and never grants anything. To run it locally: start
  the Backend with `FIREBASE_PROJECT_ID=demo-airplane-games` in its `.env`, set `ROLES_SOURCE=backend`
  and `GAME_API_BASE_URL` in `.dev.vars`, sign in once, then grant the first admin from the Backend
  folder with `npm run roles:grant -- <uid> admin --yes` (only while no active admin exists; further
  admins use the backend grant route, and the website has no grant UI). If the backend can't be
  reached there are no admins: admin routes answer 503 (`ROLES_UNAVAILABLE` or `BACKEND_NOT_CONNECTED`).

The website runs on plain Node (dev server and production). There is no D1 database any more:
routes that still read or write D1 (the Military, Aircraft Identifier and Plane of the Day desks, the old
submissions, the audit log and the featured photo) answer 503 until each moves to the game backend
(server hosting A3). Firebase Auth is a separate emulator.

## Start the local servers

Keep two terminals open. In **terminal 1**, start authentication:

```powershell
Set-Location 'H:\Work\TheAviationArcade\website'
npm run auth:emulator
```

Wait for `All emulators ready`. In **terminal 2**, seed the local accounts and start the website:

```powershell
Set-Location 'H:\Work\TheAviationArcade\website'
npm run demo:seed
npm run dev
```

Open:

| Destination                 | Local URL                        |
| --------------------------- | -------------------------------- |
| Homepage                    | http://127.0.0.1:5173/           |
| Email / Google sign-in      | http://127.0.0.1:5173/sign-in    |
| Account and logout controls | http://127.0.0.1:5173/account    |
| Photographer portal         | http://127.0.0.1:5173/contribute |

Photographers and players share `/sign-in`, which retains the destination from their action
without asking them to choose a role. Both use the same website Firebase account/session.
Editors sign in on the Admin, which has its own host and session cookie:

| Audience     | Sign-in                    | Area          |
| ------------ | -------------------------- | ------------- |
| Photographer | `/sign-in?as=photographer` | `/contribute` |
| Player       | `/sign-in?as=player`       | `/play`       |

Legacy `as` links retain their destination area. A safe `return_to` retains the original
action, including its query and fragment. Bare `/sign-in` returns to the public homepage.
Audience hints never grant anything: authorization remains a server check. `/admin` is not a page
here (404); a staff account's menu links to the Admin derived from the host (`dev.` → `dev.admin.`,
apex → `admin.`; none on local hosts).
The player area displays sample stats and a sample name tag. App profile linking is
coming soon; it will use the existing Callsign. No app login, activity or linkage is claimed.

The Auth Emulator runs at `127.0.0.1:9099`. Demo accounts share the **local-only** password
`LocalPreview-2026!`:

| Email                       | Access                                      |
| --------------------------- | ------------------------------------------- |
| `seedy@sites.test`          | Editor and contributor                      |
| `photographer-a@sites.test` | Contributor                                 |
| `photographer-b@sites.test` | A separate contributor for ownership checks |

The seed command is repeatable and creates verified local accounts. Re-run it after restarting an
empty Auth Emulator. It never connects to a real Firebase project. Google accounts and email links
are simulated by the emulator; verification/reset links appear in terminal 1. These credentials have
no production meaning. Old host-owned records are not automatically transferred to Firebase users.

Stop each server with **Ctrl+C** in its terminal. If port 5173 or 9099 is occupied, stop the server
that owns it before restarting. Do not kill unrelated Node processes or the Unity Editor.

### Windows command fallback

If the `npm` launcher fails, call its JavaScript CLI directly, or use the framework runner:

```powershell
node 'C:/Program Files/nodejs/node_modules/npm/bin/npm-cli.js' run install:ci
node scripts/firebase-cli.mjs emulators:start --only auth --project demo-airplane-games
node scripts/seed-auth-emulator.mjs
node scripts/run-framework.mjs dev
node scripts/run-framework.mjs build
```

`firebase-cli.mjs` reuses your Firebase CLI authorization and invokes `firebase-tools@latest` with
an isolated cache. It does not require a global Firebase installation or store credentials in Git.

### Serve under a URL prefix

`SITE_BASE_PATH` is the single setting for the URL prefix. Set it in the shell before
starting the server or building; it is compiled into the server and browser bundles.
The default is an empty string (site root). Use a leading slash and no trailing slash:

```powershell
$env:SITE_BASE_PATH='/arcade'
npm run dev
# Homepage: http://127.0.0.1:5173/arcade
# Sign-in: http://127.0.0.1:5173/arcade/sign-in
```

Rebuild when changing this value for deployment. It is not a Cloudflare request-time
binding. To return to the root in the current shell:
`Remove-Item Env:SITE_BASE_PATH -ErrorAction SilentlyContinue`.

Code keeps application paths unprefixed: pass `/contribute` to `SiteLink`, `sitePath` or
`navigateTo`. `sitePath` always adds the configured prefix, even when the app route
starts with the same word. Convert a browser pathname back with `appPath` before
using it as an application path. Next/Vinext server `redirect()` receives app paths
and adds the prefix itself; do not pre-prefix those destinations.

## Verification commands

Run the focused source checks:

```powershell
npm run typecheck
npm test
npm run build
```

With both local servers running, execute the browser suites. They use Playwright with installed
Chrome. Point `PLAYWRIGHT_MODULE` at an available Playwright module when it is not installed locally:

```powershell
$env:PLAYWRIGHT_MODULE='file:///C:/Users/PC/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'
npm run test:auth
node scripts/browser-qa.mjs
node scripts/api-qa.mjs
node scripts/frontend-ui-qa.mjs
```

For the role-flow regression under a nonempty prefix, start the demo preview in its
own terminal with `$env:SITE_BASE_PATH='/play'; npm run demo:preview` (Auth Emulator
running, port 5186 available), then run:

```powershell
$env:QA_ORIGIN='http://127.0.0.1:5186'
$env:QA_BASE_PATH='/play'
node scripts/role-auth-qa.mjs
```

This deliberately uses an application-area name as the prefix: the player route is
`/play/play`. The harness only contacts
loopback services, creates/deletes a throwaway emulator user, checks the public
sign-in page, safe returns (an old `/admin` return lands on the homepage), recovery, permissions, the
demo account, themes, assets and logout, and saves evidence in `docs/evidence/role-auth/`. Google consent
is not exercised by this suite. From Git Bash, set `MSYS_NO_PATHCONV=1` first, or it rewrites `/play` into a
Windows path. `QA_BASE_PATH=` (empty) runs it unprefixed.

With an unprefixed `npm run demo:preview` (port 5186) and the seeded Auth Emulator,
`node scripts/session-return-qa.mjs` checks tab-return behaviour on the signed-in `/account` page. The
editors' suites (`military-qa`, `military-release-qa`, `demo-admin-qa`) moved with the desks to the Admin repo,
and since 2026-11-17 the suites here have no admin steps: they check only that `/admin` and `/api/admin/*` are
404s and that a loopback host shows staff no editors' link (it has no known Admin). `npm run test:auth`
(`firebase-auth-qa.mjs`) runs only on port 5173, so for it start the demo profile there:
`$env:DEV_VARS_PROFILE='demo-preview'; npm run dev` after `npm run demo:preview` has written the profile.
`frontend-ui-qa.mjs` passes all its layout checks but fails on console errors until A3: the Plane of the Day
read (`/api/featured`) answers 503 while that desk moves to the game backend.

The browser suites above cover mock-roles mode (`ROLES_SOURCE=mock`, the default): the member
`/api/submissions` routes answer `404 SUBMISSIONS_CLOSED`, `/contribute` shows the closed panel, the account
page shows the Photo area card. The old
`submissions-ui-qa.mjs` suite tested the retired proposal form and was deleted.

TODO (not yet covered): browser coverage of `ROLES_SOURCE=backend` needs a running game Backend, so there
is none yet. It should cover the guest sign-in panel, an approved photographer's `MediaContribute` area,
and the non-photographer `PhotographerAccess` panel.

The Firebase harness is restricted to loopback/demo services. Browser suites create local fixture
records; they are not cloud tests. Results and screenshots are saved under `docs/evidence`.
The unit suite passes 43 account-path, JWT-validation, private-storage, submission, editorial
and deployment cases. The current prefixed role suite passes seven browser workflows.
Earlier root-level runs passed eight core workflows and the API retry/layout checks.
The earlier full authentication run had 13 passes and one skipped Google provider flow: its external helper
script was blocked, and a recoverable error was shown. Local evidence does not prove live Google login.
Historical Lighthouse results predate the Firebase change and are not a new performance measurement.

## Development guidelines

- Keep website/admin changes in this repository. Use the Unity project only as a reference for
  approved branding/content; do not recreate a website directory there.
- Preserve Jost for the wordmark, Barlow Condensed for headings, Poppins for body text, and the
  existing light/dark brand tokens. Check keyboard controls, focus and narrow mobile layouts.
- Use Firebase identity verified by the server. Never grant access from browser-supplied roles,
  names, contact email, hosting headers or local demo credentials. Staff needs a verified email
  and an active `admin` role: a backend row, or a mock-list entry until the backend is hosted (see
  Staff and photographer roles).
- **Callsign is the community player name tag.** It is a public profile attribute, not a password
  or account identifier. Do not create an independent website Callsign registry or claim game
  account linking until the authoritative game contract is integrated.
- Keep contact email, photo credit and account ownership separate. Approval needs all review checks;
  creating/publishing an editorial record is a separate action with source and usage checks.
- Preserve session-generation guards, the account-change request fence and draft base versions.
  Never automatically retry a failed write under a different account.
- Keep `.dev.vars`, credentials, runtime caches, dependencies, builds and publication archives out
  of Git. `.firebaserc` contains only the selected project ID; it is not a credential.
- Make focused commits, inspect staged files, run relevant checks and update `docs/TASKS.md`.
  Use Luna for scoped implementation and 6.1 Sol low/medium for complex planning/review.
- Public links use native anchors through `SiteLink`; this avoids a verified Vinext beta prefetch
  issue. Verify framework behavior before removing that workaround.

## Cloud setup and product boundaries

Firebase project: `airplane-games-9fe1e` (since 2026-11-16; it replaced the retired
`airplane-games-auth-20261022`, see [docs/intent/hosting-dev-demo.md](docs/intent/hosting-dev-demo.md)). [Firebase setup and provisioning](docs/FIREBASE_SETUP.md)
records the exact workflow. Runtime configuration uses `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`,
`FIREBASE_AUTH_DOMAIN`, `FIREBASE_APP_ID` and `GAME_API_BASE_URL`. Keep `FIREBASE_AUTH_EMULATOR_HOST` unset
in production. The deployed app rejects development/unsigned emulator tokens.

The private review website is [here](https://airplane-games-community-prototype.givingstar7.chatgpt.site).
The task board records which source checkpoint is deployed. Preserve its current audience.
Real game-account linking/progress migration, production staff capability roles/MFA, public-launch
upload hardening, final publishing rights and retention/deletion policy remain separate work.
JWT signatures and expiry are checked; immediate Firebase revocation/disabled-user enforcement is
not claimed for an already-issued token. No payments or real game-content delivery are activated.

Further context: [task board](docs/TASKS.md), [account review](docs/AUTH_FLOW_REVIEW.md),
[scope](docs/PROTOTYPE_SCOPE.md), [security review](docs/SECURITY_REVIEW.md), and
[asset provenance](docs/ASSET_PROVENANCE.md).

## Node server deployment

The website runs as a Node process on our Hostinger server (brief `../docs/briefs/website-admin-hosting.md`,
server scripts in `../server/`). The Admin is its own repo and build (decision I-1):

```powershell
npm run build:node          # Vinext build in dist/ plus the server entry dist-node/server.mjs
node --env-file=<settings file> dist-node/server.mjs
```

Settings come from the process environment only; [web.env.example](web.env.example) lists every key.
The server refuses to start without a valid `PORT`, or with `SITE_SURFACE` set to anything but `public`
(an Admin env file used by mistake). There is no admin surface here: `/admin` and `/api/admin/*` are 404.
`GET /api/health` answers 200. The server trusts `X-Forwarded-Proto` from the one nginx hop in front of it
(hosting headers never authorize anything). Locally, `npm start` runs the built server with `.dev.vars`; set
`PORT` first.

Private Bunny photo storage is supported for zone `aviation-arcade-website`, Frankfurt (`de`),
at `https://de-s3.storage.bunnycdn.com` (`PHOTO_STORAGE_PROVIDER=bunny` and the `BUNNY_STORAGE_*` settings;
see [Bunny setup](docs/BUNNY_STORAGE_SETUP.md)). `npm run bunny:check` runs a private upload/read/delete probe.

Cloudflare Workers is retired as a deployment target: the Worker adapter, the Cloudflare Vite plugin and the
deploy scripts are gone. The old Cloudflare prototype stays up as last deployed until it is switched off;
[Cloudflare setup](docs/CLOUDFLARE_SETUP.md) is kept as history. Moving old D1 photo proposals into the game
backend's media store is a read-only export that still uses Wrangler (`npm run media:export`); operator steps
are in [Migrating D1 proposals](docs/MEDIA_PLAN.md#migrating-d1-proposals-operator).
