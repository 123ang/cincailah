# Cincailah — project brief

Snapshot: **2026-10-24 MYT**, written by Codex from a full repo read, reviewed by Claude; We Fight, deployment and live status updated **2026-12-23** and the Exit button **2026-12-24** by Claude. Dated orientation, not a live dashboard: recheck Git and runtime before status claims. History lives in [CHANGELOG.md](CHANGELOG.md).

## What it is

Cincailah (“Makan Mana?”) is a Malaysian food-choice app for deciding where to eat alone or with a group. Members manage restaurant spots, filter options, spin a solo or group pick, and vote on group choices. The repo contains a Next.js website and an Expo mobile app. The source does not state a client or separate project owner. ([README.md](README.md), [mobile/app.json](mobile/app.json))

## Where things are

- Local checkout: `/Users/123ang/Desktop/Websites/cincailah`; branch `main`.
- GitHub: [`123ang/cincailah`](https://github.com/123ang/cincailah), public, default branch `main` (facts 2026-10-24).
- Runtime copy: `~/server-runtime/projects/cincailah`, commit `d842fab` on `main`, bind-mounted into Docker container `server-restore-cincailah-1`; later commits on 2026-12-24 change documentation only (checked 2026-12-24).
- Public URL: [https://cincailah.suntzutechnologies.com](https://cincailah.suntzutechnologies.com) through a Cloudflare tunnel and the nginx container `server-restore-gateway`, hence `TRUSTED_PROXY_HOPS=2` in the live env (checked 2026-12-23).

## Technology

| Layer | Technology | Version | Source |
|---|---|---|---|
| Web framework | Next.js App Router | `^15.5.27` | [package.json](package.json) |
| Web UI | React, React DOM | `^19.0.0` | [package.json](package.json) |
| Language | TypeScript | `^5.7.3` | [package.json](package.json) |
| Styling | Tailwind CSS, PostCSS | `^3.4.17`, `^8.5.29` | [package.json](package.json) |
| Database and ORM | PostgreSQL, Prisma | PostgreSQL version not pinned; Prisma `^5.22.0` | [prisma/schema.prisma](prisma/schema.prisma), [package.json](package.json) |
| Web auth | iron-session; mobile JWT | `^8.0.3`; jsonwebtoken `^9.0.3` | [package.json](package.json), [lib/session.ts](lib/session.ts), [lib/mobile-auth.ts](lib/mobile-auth.ts) |
| Mobile | Expo, React Native, React Navigation | Expo `~54.0.34`; React Native `0.81.5`; Navigation `^7.1.8` | [mobile/package.json](mobile/package.json) |
| Email | SMTP via Nodemailer or Resend | Nodemailer `^10.1.0`; Resend `^6.12.0` | [package.json](package.json), [lib/email.ts](lib/email.ts) |
| Monitoring and analytics | Sentry, PostHog | Sentry Next.js `^10.49.0`; PostHog Node `^5.29.2` | [package.json](package.json), [instrumentation.ts](instrumentation.ts), [lib/analytics.ts](lib/analytics.ts) |
| Image processing | Jimp | `^1.6.1` | [package.json](package.json), [lib/upload.ts](lib/upload.ts) |
| Payments | No payment integration found | — | [package.json](package.json), `app/api/` |
| Runtime / deploy | Docker runtime observed; PM2 VPS script documented | Runtime image/version unknown | facts 2026-10-24; [deploy.sh](deploy.sh), [docs/VPS_DEPLOY_BEGINNER.md](docs/VPS_DEPLOY_BEGINNER.md) |

## Architecture

- `app/` holds Next.js pages, layouts, and API route handlers for authentication, groups, restaurants, decisions, voting, comments, ratings, uploads, and reminders.
- `components/` contains the web interface, including solo and group decision flows, restaurant management, voting, account forms, and navigation.
- `lib/` contains shared business logic, access checks, web sessions and mobile JWTs, Zod schemas, Prisma access, logging, email, localization, rate limiting, and upload helpers.
- We Fight (since 2026-12-23): the live screen is `components/VotePageClient.tsx` with `components/arena/`; `components/FightWatcher.tsx` pulls members in; `lib/group-page.ts` is the entrance of every group page and holds people at a live fight, unless they tapped Exit (a cookie per fight and device, `lib/fight-exit.ts`); `lib/vote-timer.ts` records results on time. Pages poll (1.5–2.5 s), there are no websockets. Who is online and the emoji are kept in memory, so run one server process.
- `prisma/schema.prisma` defines PostgreSQL models for users, groups, spots, decisions, votes, favorites, comments, ratings, push subscriptions, and rate-limit buckets.
- `mobile/App.js` wires React Navigation and deep links. `mobile/src/screens/` contains guest, account, group, restaurant, decision, and vote screens. The mobile API client sends bearer JWTs to the web API.
- Mobile guest favorites, history, and reminders use `AsyncStorage`; the app can offer to migrate favorites and solo history after sign-in (`mobile/src/lib/guestStorage.js`, `mobile/src/lib/guestMigration.ts`).
- `public/` contains brand assets, food images, web-app metadata, a service worker, and the runtime upload location. Uploaded files are stored on the server filesystem by `lib/upload.ts`.
- Email delivery uses configured SMTP or Resend; Sentry and PostHog are optional integrations (`lib/email.ts`, `lib/analytics.ts`, `instrumentation.ts`).

## Run, test, deploy

Commands below are documented in [package.json](package.json), [README.md](README.md), [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md), and [docs/VPS_DEPLOY_BEGINNER.md](docs/VPS_DEPLOY_BEGINNER.md); they were not run for this documentation update.

- Web setup: `npm install`; configure `.env` using [`.env.example`](.env.example); run `npx prisma generate` and `npx prisma db push`.
- Web development: `npm run dev` (binds `127.0.0.1:3001`).
- Automated tests: `npm test` (`node --test tests/*.test.js`). Test files are present; no tests were run for this documentation update.
- Web lint and build: `npm run lint` and `npm run build`. These commands are documented, not verified here; `npm run lint` maps to `next lint`.
- Local health helper: `scripts/check-local-health.sh` checks required environment variables, Prisma/database access, and `/api/health`; documented, not run.
- Live deploy on this Mac (used 2026-12-23): `~/server-runtime/candidates/cincailah-STAGE.sh <commit>` builds that commit for Linux beside the live site, then `cincailah-DEPLOY.sh <short>` checks that no vote is running, prepares a rollback in `~/server-runtime/rollback/`, switches and smoke-checks. Both refuse to run when the lock file or the Prisma schema differs from live.
- VPS deploy script: `./deploy.sh` pulls, installs, generates Prisma, pushes the schema by default, builds, restarts PM2, then checks health. It has `--no-git`, `--no-db`, and `--no-install` options. Documented, not verified as the active deployment path; review the database and restart effects before use.
- Mobile development: `cd mobile && npm install && npm run start`; mobile lint is `cd mobile && npm run lint`.
- Mobile release commands are in `mobile/package.json` and [mobile/eas.json](mobile/eas.json), including `npm run build:ios`, `npm run testflight`, and `npm run build:apk:prod`; documented, not run or verified here.

## Status

### Live (verified)

- `9d32c28` went live on 2026-12-23. `/api/health` answers ok with its database; the files served are byte-identical to the tested build; public pages load in Chromium and WebKit without app errors (checked 2026-12-23).
- Signed-in flows (sign-up, invites, groups, spots, You Pick, We Fight, History, account chores) passed in a browser on that same Linux build with a throw-away database, not on the live database: a fight there would pull in and email real members (2026-12-23).

### Built, not verified live

- `d842fab` went live on 2026-12-24: the Exit button on the We Fight countdown page, the "Vote in progress" label in History, and fight music off by default. Health and public pages answer; a fight was not tried on the live site. Checks on the deployed Linux build with a throw-away database: typecheck, lint, 57 unit tests and 28 browser scenarios in Chromium and WebKit (leaving, coming back by button, Vote tab and browser Back, the result while away, two groups, logging out, 320 to 390 px phones in three languages), no server errors.
- Web source implements account registration/login, email verification and reset, solo decisions, groups, restaurant management, favorites, history, group voting, activity/comments/ratings, reminders, and account deletion (`app/`, `components/`, `lib/`; [prisma/schema.prisma](prisma/schema.prisma)).
- Group decision source applies budget, cuisine, vibe, halal/vegetarian and favorites filters, plus an anti-repeat window for You Pick (`lib/decision-service.ts`). Vote resolution and early finalization are server-side (`lib/vote-finalize.ts`, `app/api/vote/[decisionId]/finalize/route.ts`).
- Source includes web English, Bahasa Malaysia, and Chinese translations (`lib/i18n.ts`, `lib/locales/`).
- Mobile source includes guest and authenticated navigation, groups, solo picks, favorites, local reminders, history, voting, profile/restaurant editing, and deep links (`mobile/App.js`, `mobile/src/`). The repository does not prove a currently distributed store build.

### In progress

Nothing in progress. The merged remote branch `codex-redesign-fast-decide-and-fixes` was deleted on 2026-11-09; only `main` remains.

### Planned / backlog

- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) §11 records deferred work: extracting structured fields from `constraintsUsed`, mobile offline solo-history retry, Expo push sending, and a gradual mobile TypeScript migration. These are documentation-listed proposals, not active work.
- [docs/MOBILE_QA_CHECKLIST.md](docs/MOBILE_QA_CHECKLIST.md) is an unchecked device and production checklist. [docs/MOBILE_ROADMAP.md](docs/MOBILE_ROADMAP.md) marks its April 2026 mobile parity tasks and real-device QA complete; the supplied facts do not include newer device evidence.
- [JIAK_HAMI_GAP_TODO.md](JIAK_HAMI_GAP_TODO.md) marks the flowchart-alignment items complete. Its checked typecheck/build entries are historical documentation, not a current run.

### Known issues and unknowns

- Not confirmed: email delivery from the live site, the mobile distribution status, and how the music sounds to a person (levels and timing were measured; it is off by default since 2026-12-24 at the user's request).
- Votes from before 2026-12-23 that never got a result stay as they are; new ones are always recorded.
- Members with the site closed are not pulled into a fight; they get an email. Web push needs VAPID keys, which are not set.
- The Expo app has none of the new fight screens; its API calls still match (compared in source, 2026-12-23).
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) has stale statements: production rate limiting uses PostgreSQL by default (`lib/ratelimit.ts`), `tokenVersion` validation/invalidation is implemented (`lib/mobile-auth.ts`, `lib/session.ts`, `app/api/auth/logout-all/route.ts`), and test files exist under `tests/` despite the doc saying there are no unit tests.
- `docs/README.md` points to historical root documents that are absent from this checkout, including `BUILD_SUMMARY.md`, `ROADMAP.md`, and `V2_PLAN.md`. `mobile/README.md` describes the generic Expo Router starter, but the app uses React Navigation in `mobile/App.js`.

## Decisions and rules

- The group flow follows [jiak_hami_flowchart_documentation.md](jiak_hami_flowchart_documentation.md): You Pick is owner-only; the no-repeat rule applies to You Pick only, starts over when nothing is left, and a finalised We Fight clears it (user, 2026-12-23); members stay on the countdown page while a fight is live (user, 2026-12-23) unless they tap Exit (user, 2026-12-24); cuisine and vibe use OR within each filter group and AND across groups; rerolls cap at three; each member has one vote; ties are decided server-side. The flowchart TODO marks these alignments complete ([JIAK_HAMI_GAP_TODO.md](JIAK_HAMI_GAP_TODO.md); implementation at `19001c5`).
- The website comes first; the mobile app and push notifications come later (user, 2026-12-24).
- The mobile roadmap records these user choices: production API origin is `https://cincailah.suntzutechnologies.com`; ask before uploading guest data; guest mode and reminders remain local; activity, comments, and ratings stay web-only ([docs/MOBILE_ROADMAP.md](docs/MOBILE_ROADMAP.md)).
- Follow [AGENTS.md](AGENTS.md): keep live, implemented, planned, and unverified separate; add a dated changelog entry with authorized work; this documentation request does not authorize deployment or scope changes.
- [README.md](README.md), [QUICKSTART.md](QUICKSTART.md), [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md), and [LOGIN_AND_ACCESS.md](LOGIN_AND_ACCESS.md) are named as primary user docs by [docs/README.md](docs/README.md). The flowchart and mobile roadmap are the product/workflow references; deployment instructions do not prove the current runtime path.

## Read next

- [README.md](README.md)
- [docs/README.md](docs/README.md)
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)
- [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md)
- [LOGIN_AND_ACCESS.md](LOGIN_AND_ACCESS.md)
- [jiak_hami_flowchart_documentation.md](jiak_hami_flowchart_documentation.md)
- [JIAK_HAMI_GAP_TODO.md](JIAK_HAMI_GAP_TODO.md)
- [docs/MOBILE_ROADMAP.md](docs/MOBILE_ROADMAP.md)
- [docs/MOBILE_QA_CHECKLIST.md](docs/MOBILE_QA_CHECKLIST.md)

## Keeping this brief current

Before answering, compare this snapshot with current Git, source and runtime. If they disagree, say so; don't repeat a stale note as fact. After authorized work: add a CHANGELOG.md entry in the same commit, and update the affected facts here with the date and the evidence or checks actually run. Don't keep a competing status summary in any assistant's personal memory.
