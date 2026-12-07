# Current work

Update at the end of every session. Last updated: 2026-12-06.

## Now
- Dec 6: **Judge Q&A PDF** `docs/presentation/TripPal-Judge-QA.pdf` (32 questions, short answers, Firebase-era). Source `judge-qa.html`; rebuild with Edge headless `--print-to-pdf`. Not slides, so the PPTX-only rule doesn't apply. `qa-cheatsheet.md` and `known-limits.md` are still pre-Firebase.
- Dec 6: **Deck updated for Firebase** (after PR #1 merged): slides 6 (Firebase box, live sync), 7 (27 service files), 14 (Auth, server rules, photos), 17 (Firebase SDK and docs credited); README and technical-reference credits too. Then Rating Sheet Coverage slide removed and slide 3's pill shortened to "UX design" (user): 18 slides, 700 words, ~6:26. `docs/technical-reference.md` then rewritten for Firebase (setup with `.env`, where data lives, live updates, Firestore collections, security rules, EAS env vars); README setup step now asks for `.env`. Offline detection restored with `expo-network` (banner, saves refused at once; checked on web Dec 6).
- Dec 6: **Rubric fixes (not Firebase, not delivery)**: intro step 4 maps each prompt part to its tab (`screens/WelcomeScreen.tsx`); requirements map rewritten as a traceability matrix with user stories and deck slides; timeline gains Dec milestones and industry terms; self-assessment re-scored 66/70. Both decks back to the app's orange (navy kept, no blue, no top bar, warm background), backup title slide no longer "Meet TripPal". Main deck notes: 697 words, about 6:26, with a Delivery cue per slide.
- Dec 6: **Main deck rebuilt around the rating sheet** (19 slides, ~6:49 script): standard title slide, new Development Process, Planning and Wireframes, Architecture and Data Flow, How the Code Is Organized, Input Validation, Data Handling and Security, Rating Sheet Coverage, Sources and Credits slides; rubric pill on each content slide. Expense and activity validation phones are HTML mockups with the app's real error text (live capture blocked while Firebase is mid-migration); sign-up is a live capture. Data slide says "moving to Firebase"; update it once the migration lands. Backup deck unchanged (see [[five-minute-pitch]]).
- Dec 6: **SQLite replaced by Firebase (JS SDK)**, uncommitted on `main`. All services ported to `services/firebase/` (Store interface, Auth backend, memory test doubles); ticket photos shrunk with `expo-image-manipulator` and saved in Firestore `ticket_photos` (no Blaze plan, so no Storage); `firestore.rules`, `firebase.json`, `.env.example` added; `expo-sqlite` removed. tsc, lint, 332 jest tests pass; web and Android bundles build. Firebase project `trippal-fbla-mobile-app-dev` (Spark plan, Firestore nam5, Email/Password auth) is in `.env` and `.firebaserc`. Rules deployed Dec 6. **Full web test Dec 6 (localhost:8081 + 127.0.0.1:8081 as a second user), all passing:** sign-up/in/out, Load Demo Trip, join by code, live sync between tabs, create trip, activity, comment, expense, checklist, ticket with photo (shrunk, loaded from Firestore), chat, idea voting and close, settle-up and undo, edit trip, make organizer, remove member (code rotates, old code refused, removed user's Home empties live), leave trip, delete trip (photo cascade), change name, Delete Account (recent-login guard, then deleted). Two bugs found and fixed: duplicate rows from own pending writes, and Delete Account always refused (see [[gotchas]]). **Not done:** Expo Go, ticket photo upload on a phone, add the `EXPO_PUBLIC_FIREBASE_*` vars to the EAS `preview` env.
- Dec 6: **Both decks restyled**: new TripPal logo on title and closing slides, every phone screenshot retaken in light mode, minimal white/sky-blue background. Name changed TripHub to TripPal everywhere (see [[decisions]]).
- Dec 6: **Deck design pass**: navy and brand-blue palette (replaces coral/grey), white cards with soft shadows, gradient top bar, soft glow behind phones, footer with page numbers (main deck).
- Dec 5: **Deck back to the 11 feature slides**, now with Morph transitions on every slide (checked by exporting a video); closing slide has the presenters' names. Script retimed for the 7-minute slot (about 6:30, 762 words). The Morph click-through walkthrough (45 slides, 25 clicks, `bca527e`) is kept as `TripPal-FBLA-State-Walkthrough-Backup.pptx` (see [[five-minute-pitch]]).
- Dec 5: **Planning stage (ideas + voting)** built, committed `f267e40` (deck `c361886`) on `fix-audit-high-bugs` and pushed: migration 2, IdeaService, Idea Board, Home planning card, Create Trip "Let the group decide where". Demo crew is 7; Load Demo Trip also adds Spring Break 2027 (voting open, 3-3 tie). 331 tests, tsc, lint pass; tried on web (8082). Deck now 11 slides with **Decide Together** (slide 5), retimed to ~4:35; new shots `shot-create-vote`, `shot-home-voting`, `shot-ideas-*` in `deck-screenshots/`.
- Dec 2: **State slide deck** `docs/presentation/TripPal-FBLA-State.pptx` (PPTX only; PDF removed Dec 5 at the user's request), cut to a 5-minute show (10 slides incl. a Prompt slide, no backups, scripted speaker notes; see [[five-minute-pitch]]), plain-language pitch for judges (no tech-stack slide; slide 10 is "Made for the Whole Crew" personas), on the Canva template ("FBLA Mobile App Dev.pdf" in Downloads), speaker notes on each slide. Screens are real web captures (localhost:8082) of a hand-built trip: Winter Break in San Diego, code DA8CZM, $2,000 budget, Alex (organizer) + Maya + Jordan; raw PNGs in `docs/presentation/deck-screenshots/`. Web sign-up, join, expenses, chat all worked. Build scripts lived in a temp scratchpad (not kept).
- Dec 2: **Supabase replaced by local SQLite** (`expo-sqlite`), committed `54b102a` on `fix-audit-high-bugs` and pushed (Dec 2). App is now single-phone: accounts, trips, invite codes work between accounts on the same phone only; no sync, realtime or cloud photos. tsc, eslint, 323 jest tests pass (`services/__tests__/localDatabase.test.ts`). **Not yet tried in Expo Go.** `supabase/` folder is legacy (unused); `test:db`, supabase-js, netinfo, pglite removed. Demo trip is now Settings → Load Demo Trip (`services/DemoService.ts`, tested). README and `docs/technical-reference.md` rewritten for SQLite; Presentation notes, `human-todo`, `human-todo-later` and `self-assessment` updated for single-phone SQLite (Dec 2). Old audit and bug-list notes still describe Supabase on purpose (history). Web preview works again (Dec 2, `metro.config.js`; loads to Welcome, sign-up on web not tried).
- Nov 29: medium bugs M1 to M6 fixed (migration 017, **not run**), uncommitted on `fix-audit-high-bugs`. 323 tests and `test:db` pass. 6 low still open.
- Nov 28: Tickets tab with photo uploads built (migrations 015 and 016, **not run**), committed on `fix-audit-high-bugs`. 306 tests and `test:db` pass; tried on web against a local mock. Camera, offline copies and the iPhone not tried.
- Nov 28: audit ([[bug-list-2026-11-28]]), then H1 to H7 fixed, committed on branch `fix-audit-high-bugs`. Lint, tsc, 281 tests, `test:db` pass.

## Next
- Finish the Firebase migration: try it in Expo Go on two phones (sign-up, join, photo, live chat), EAS env vars, commit. Redeploy rules after any `firestore.rules` change: `npx firebase-tools deploy --only firestore:rules`.
- Two-phone tests ([[human-todo]]), including delete-on-A-watch-B and join-while-A-is-open.
- Presentation rehearsal (log in [[rehearsal-log]]), offline backup recording, usability sessions ([[human-todo-later]]).

## State of the build
- Expo SDK 58, React Native 0.88. Demo phones are two iPhones in Expo Go (no `trippal://` links; reminders work since Nov 10). The Oct 26 Android apk is unused and predates chat and the glass redesign. EAS linked, `preview` env vars set.
- Supabase migrations 006 to 012 run (Oct 26). **014 to 017 not run.** **013 (trip chat) not recorded as run**; until then chat shows "Something went wrong".
- The Nov 18 bumps (expo 58.0.26, jest-expo 58.0.15, `allowScripts`) are their own commit on the same branch. Dec 5: `fix-audit-high-bugs` fast-forwarded into `main` (`ec8a08a`) and pushed; `main` matches `origin/main`.
- Local-only branches: merged ones plus `backup-before-rebase` (old; merging it would undo current work).
- `docs/Untitled.base` and `Untitled.canvas` are empty scratch files.

## Not yet verified on an iPhone
- Liquid Glass and transparent headers (open every tab; fallback switches in [[gotchas]]), tab bar drag with a finger, reminders, trip switcher sheet, chat and live delivery, VoiceOver, large text, sharing to WhatsApp and Messages (X sharing removed Dec 6), Delete Account and Your Name.
- README screenshots and [[app-screens]] still show the pre-glass look.

## Test data on Firebase `trippal-fbla-mobile-app-dev` (delete before submitting)
- `firebase.qa.87485@example.com` / `Tp-oTMm-L0m` (QA Tester; organizer of Spring Break 2027, left the Smokies demo trip, which Maya and the demo crew still hold). Remove with Delete Account, plus the orphaned Smokies trip and `demo-*` profiles in the Firestore console. QA Joiner was deleted with Delete Account.

## Test data on the old Supabase project (delete before submitting)
- `tester@example.com` (dev bypass, no `profiles` row), `dev.bypass@example.com` (profile added by SQL Nov 18; trips "QA Trip A" and "QA Trip B"), `glass.qa.50646@example.com` (trip "Lisbon Getaway"), `verify.bot.1026@example.com`.

## History (short)
- Oct 22: group features, demo seed, planning docs. Oct 24: LICENSE, self-assessment, `docs/` notes.
- Oct 25: settle-up payments and Trip Summary (010), audit fixes (011, [[bug-list-2026-10-25]]), redesign started (Trip Hub, all tabs).
- Oct 26: SDK 57 to 58, account controls (012), README rewritten with 12 screenshots, pushed.
- Nov 10: Liquid Glass overhaul (`4c694ad`), draggable tab bar, trip switching fix, group chat (013). Nov 15: SDK patch bumps (`ce681ce`).
- Nov 18: switcher "nothing populates" report not reproduced on web; if it recurs it is native only.
- Forms (add/edit screens, Welcome, Trip Settings, Summary) were the last to keep the old look; check on a phone.

## Open notes
- `CLAUDE.md` points to `.claude/commands/wrap-up.md`, which doesn't exist; the checklist is [[wrap-up]].
