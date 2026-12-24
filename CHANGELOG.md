# Changelog — Cincailah

What changed in this project, newest first. Claude Code, Codex and OpenClaw all read this file and add to it.

**Adding an entry:** in the same commit as the change, under today's `## YYYY-MM-DD` heading (create it at the top if missing).
One line per change: - **Type:** what changed and why it matters (<short hash>; <branch if not default>; <who: user / Claude / Codex / OpenClaw>).
Types: Added, Changed, Fixed, Removed, Security, Deployed, Decision, Docs.
`Deployed` names the target and the evidence. `Decision` attributes it to the user. Don't record tests as passing unless they were run; write "checks: <what ran>".

## In progress (not on `main`)

Nothing in progress.

## 2026-12-24

- **Added:** an Exit button on the We Fight countdown page. Whoever taps it is left alone for the rest of that fight and keeps a "Back to the fight" button with the same countdown on every page; a vote they already gave still counts. When the result is in, they are told and can open it. Everyone else is still held on the countdown page, and the next fight pulls everybody in again (`components/arena/ExitButton.tsx`, `components/arena/FightPill.tsx`, `lib/fight-exit.ts`, `lib/group-page.ts`) (Claude; checks: typecheck, lint, 57 unit tests, 26 browser scenarios in Chromium and WebKit on a production build with a throw-away database).
- **Changed:** the fight music is off unless someone turns it on with the ♪ button on the countdown page; sound effects stay on (requested by user) (`lib/sound.ts`) (Claude).
- **Changed:** the reset after a fight now counts from the moment the fight ended, so a You Pick made while a fight was running is cleared as well (`lib/vote-resolution.ts`) (Claude).
- **Fixed:** a fight that is still running showed as "No result" in History and "Decision recorded" in Activity; both now say "Vote in progress" (Claude).
- **Fixed:** on phones, long group names on the countdown page end in "…" instead of being cut at both ends, and the "<30s" card on History no longer runs out of its box (Claude).
- **Deployed:** `d842fab` to the live site; no database or dependency change (checks: 28 browser scenarios on the deployed build, public pages after the switch) (Claude, approved by user).
- **Decision:** people may leave the countdown page with an Exit button; "reset the shops" means all shops are back in the draw, none is deleted; the website comes first, the mobile app and push notifications later (user).

## 2026-12-23

- **Deployed:** `9d32c28` to https://cincailah.suntzutechnologies.com (container `server-restore-cincailah-1` on this Mac), no database or dependency change. Evidence: every app file, picture, sound and font served is byte-identical to the build that passed the checks; 11 public URLs answer as expected; 7 public pages load in Chromium and WebKit; no server errors. Checks on that same Linux build against a throw-away database: 53 unit tests and 20 browser scenarios, among them pull-in from every page, the countdown lock, results after a server restart, sound, invites and account chores (Claude; user-approved).
- **Fixed:** on the live site all visitors shared one limit of 5 log-ins a minute, because the tunnel and the gateway each add an address. `TRUSTED_PROXY_HOPS=2` is now set there (Claude).
- **Added:** We Fight is now a live food fight: a stage that follows the time of day (morning, lunch, night market), six food stickers cut out of the brand logo, a 3-2-1 opening, K.O. and podium, music and sound effects, emoji reactions, champion and win badges, and a choice of 3/5/10/15 minutes. English, BM and 中文 (Claude).
- **Added:** when a fight starts, every signed-in member with the site open is taken to it (`components/FightWatcher.tsx`, `GET /api/vote/active`), and every page of the group leads back to it until it is finished (`lib/group-page.ts`) (Claude).
- **Changed:** every fight draws from all shops. The no-repeat rule now applies to You Pick only, and a finalised fight clears it. No shop is ever deleted (Claude).
- **Fixed:** the result is recorded when time is up even if nobody has the page open or the server restarted; before, such votes stayed without a result (`lib/vote-timer.ts`). Two people starting at once get one fight, fast taps give one ballot, and a last-second vote is either counted or refused (Claude).
- **Fixed:** sound on phones (Web Audio instead of `<audio>` elements), confetti that the site's own security policy blocked, an error page for people whose password was changed on another device, and a date mismatch on My Groups (Claude).
- **Fixed:** invite links gave a server error to anyone already logged in, because the page wrote the session cookie while rendering (`app/join/[code]/page.tsx`); a test now guards all pages. The group you open last is the one the app opens with next time (`components/GroupShell.tsx`) (Claude).
- **Fixed:** a group that had ever held a fight could not be deleted, nor could its owner's account (`app/api/groups/[id]/route.ts`, `lib/account-deletion.ts`) (Claude).
- **Fixed:** You Pick starts over once every matching shop was picked in the last week; before, a group with few shops was told its filters were too picky (`app/api/decide/route.ts`) (Claude).
- **Fixed:** phone layout: the landing page and top bar no longer run off the screen, the wheel stays round at 320 px, headlines on Solo and You Pick are not crossed by the decoration, and short pages show one background (Claude; checks: 23 pages at 8 width and language combinations).
- **Security:** the History page sent complete user records (including password hashes and reset tokens) of decision makers to the browsers of their group; it now sends only name and picture, and a test guards it (Claude).
- **Security:** login only follows `?redirect=` links that stay on this site; names are escaped in vote emails (Claude).
- **Decision:** once voting starts, people stay on the countdown page until the result; shops reset after every finalised vote; History keeps every result; a fight pulls everyone in, with sound (user).

## 2026-11-09

- **Removed:** remote branch `codex-redesign-fast-decide-and-fixes` (already fully contained in `main`, checked with `git merge-base --is-ancestor`) (Claude; user-approved).

## 2026-10-24
- **Docs:** added the shared project changelog and rewrote the brief from repository, Git, and supplied runtime evidence (uncommitted; `main`; who: Codex).

## 2026-10-12
- **Changed:** aligned group decision and voting flows with the flowchart; added localization, sound mute, filters, server tie resolution, and early vote finalization (`19001c5`; who: Claude).
- **Security:** updated Next.js, Nodemailer, and PostCSS dependency versions to address advisories (`660c3b0`).

## 2026-07 (summary)
- **Fixed:** adjusted vote-page behavior and added active vote-session reuse (`8b61811`, `b6c5e3a`).
- **Changed:** simplified web/mobile session and registration flows (`1deaed0`).

## 2026-06 (summary)
- **Security:** added vote resolution, request validation and rate-limit safeguards across auth and API routes; added token-version checks for mobile sessions (`2f38bd1`).

## 2026-05 (summary)
- **Changed:** refreshed restaurant, decision, landing, and mobile winner experiences (`899d1a4`, `ad7d9c1`).
- **Added:** user account deletion and related privacy controls (`f5e0b45`).
- **Changed:** aligned group decision and vote rules with the flowchart (`2ee5867`).
- **Fixed:** hardened deploy health checks and mobile QA/release configuration (`e58d7e6`, `d3ead23`).
- **Docs:** added mobile roadmap and App Store/TestFlight guidance; the roadmap records guest mode, web parity, release hardening, and device QA as complete (`d4ba849`, `dfee540`).

## 2026-04 (summary)
- **Added:** initial web app, authentication, restaurants, group and solo decision flows, voting, and database schema (`725b7df`, `0ce46d3`, `bb857bc`).
- **Changed:** standardized the VPS Next.js port and added a deploy script (`85a0fbc`, `367fa17`).
- **Security:** added build-phase environment handling and runtime safeguards (`33e1680`).
- **Removed:** GitHub Actions, preview deployment, and uptime monitoring workflows (`7e25c22`).
