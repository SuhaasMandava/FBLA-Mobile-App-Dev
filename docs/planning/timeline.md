# Project timeline

How TripPal was planned and built, in the order the work happened. Dates come from the project's commit history, so they show when each piece actually landed. We worked in short **iterations**: each one picked the next most valuable slice of the prompt, built it end to end (database migration → model and validation → service → view model → screens → tests → docs), and reviewed it before starting the next.

```mermaid
gantt
  title TripPal build timeline (2026)
  dateFormat YYYY-MM-DD
  axisFormat %b %d
  section Plan
  Topic analysis, scope, scaffold        :done, p1, 2026-09-21, 2d
  Design system plan and UX audit        :done, p2, 2026-10-14, 1d
  section Core
  Trips, invite codes, join flow         :done, c1, 2026-10-10, 3d
  Accounts, profiles, Row Level Security :done, c2, 2026-10-12, 1d
  Itinerary and offline cache            :done, c3, 2026-10-12, 1d
  section Design
  Tokens, components, restyle, icon      :done, d1, 2026-10-14, 1d
  section Features
  Budget and settle-up                   :done, f1, 2026-10-15, 1d
  Appearance, typed dates, polish        :done, f2, 2026-10-20, 1d
  Checklist                              :done, f3, 2026-10-21, 1d
  Communication, sharing, organizer tools:done, f4, 2026-10-22, 1d
  Live sync, reminders, quick add, intro :done, f5, 2026-10-22, 1d
  section Ship
  Demo build setup and seed data         :done, s1, 2026-10-22, 1d
  Preview builds and two-phone testing   :active, s2, 2026-10-23, 7d
  Presentation rehearsal                 :s3, after s2, 7d
```

## Milestones

| Date | Milestone | What it delivered |
| --- | --- | --- |
| Sep 21–22 | **Kickoff** | Read the topic, chose Expo + React Native + Supabase, set up the MVVM folders (models, services, context, screens). |
| Oct 10–12 | **Core loop** | Create a trip, get an invite code, join with it. Email accounts and profiles. Row Level Security on every table. Day-by-day itinerary with reorder. Offline cache. WCAG contrast fixes. First README with schema and policies. |
| Oct 14 | **Design system** | UX audit and design plan (`docs/design-system.md`), typed design tokens, shared component library, native headers and sheets, the team's Pin & Orbit icon and splash, light and dark palettes. |
| Oct 15 | **Budget** | Expenses with even or by-shares splits in integer cents, budget summary, settle-up in the fewest payments, with unit tests. |
| Oct 20 | **Usability pass** | Light/dark/device appearance setting, typed dates and times, live password match, Cancel on forms. |
| Oct 21 | **Checklist** | Shared packing, to-do and booking items with assignees, "done by" and progress. |
| Oct 22 | **Group features** | Announcements and activity comments; sharing to WhatsApp, Messages and X; `trippal://join/CODE` links; organizer tools; live sync; reminders; quick add; first-run intro; database rule tests (`npm run test:db`). |
| Oct 22 | **Demo readiness** | EAS preview build profiles, demo-trip seed, graceful failure when the server is unreachable, credits and licenses, these planning documents. |
| Nov 28 – Dec 2 | **Bug audits** | Two full bug audits fixed; backend moved from Supabase to on-phone SQLite to simplify the demo. |
| Dec 5 | **Planning stage** | Ideas and group voting on the destination; Decide Together slide. |
| Dec 6 | **Firebase (in progress)** | Moving storage to Firebase so trips sync between phones; deck rebuilt around the rating sheet. |
| Next | **Device testing and rehearsal** | Two phones on one trip, usability sessions, timed 7-minute run-throughs. |

## How we decided what to build next

1. **Prompt coverage first.** Each topic area (collaboration, communication, scheduling, budgeting, organization, trip management) needed at least one complete feature before any got a second. See [requirements-map.md](requirements-map.md).
2. **Rating sheet second.** Items worth points that a feature alone doesn't earn (input validation on two levels, data security, social media, accessibility, documentation) were built into every feature rather than added at the end.
3. **Risk third.** Things that only show up on real devices (notifications, invite links, live updates between phones) were built early enough to test on two phones before the competition.

## Definition of done (every feature)

- Access rules checked in the service layer (and by the database's own rules), with tests.
- Validation in a zod model with syntactic and semantic rules, covered by unit tests.
- Works offline for reading, and says so clearly when a change needs a connection.
- Accessible: labels for screen readers, 44 pt targets, large-text layouts, color never the only signal.
- Built on the design tokens and shared components.
- Typecheck, lint and tests pass; README updated.

## Process and terms
Agile, iterative and incremental: a **backlog** of **user stories** ([requirements-map.md](requirements-map.md)), an **MVP** first (trips, invites, itinerary), then one feature per **iteration**, each with **acceptance criteria** (the definition of done above). **Regression tests** (Jest), typecheck and lint on every change; **version control** in Git; **lo-fi wireframes** and **personas** before code; this **Gantt** timeline for scheduling. Entries before Dec 2 describe the Supabase build as it was.
