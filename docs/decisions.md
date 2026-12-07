# Decisions

- **Dec 2: replace Supabase with local SQLite (`expo-sqlite`).** Why: user wants faster `expo start` on slow wifi. Caveat told to user: Supabase never slowed Metro, and the change drops sync, shared invites across phones and photo storage; user still chose full migration. Kept service APIs and model row shapes so screens, contexts and models are unchanged; `RealtimeService` is a no-op and `NetworkService` always online.

One entry per decision: what, why. Newest at the bottom. Dates come from `docs/planning/timeline.md`.

- **Expo + React Native + Supabase** (Sep 21): one TypeScript codebase for iOS and Android, hosted Postgres with auth, realtime and Row Level Security.
- **MVVM structure** (Sep 21): rules testable without React or a network; maps to the rating sheet's architecture item. Providers act as the view models.
- **Security in the database, not just the app** (Oct 10-12): RLS on every table; joining goes through a database function so non-members can't read trips. Details in README → Row Level Security.
- **Validation at two levels** (Oct): zod in the app plus constraints/triggers in Postgres, so rules hold if the app is bypassed.
- **Offline cache per user** (Oct 12): keyed by user id, cleared on sign-out (`context/AuthContext.tsx`) and when leaving or deleting a trip (`hooks/useTripManagement.ts`), so data never leaks between accounts.
- **Design tokens + shared components** (Oct 14): consistent look; contrast checked in light and dark.
- **Integer cents for money** (Oct 15): no rounding errors; settle-up yields the fewest payments.
- **Offline edits are refused, not queued** (README → Offline behavior): avoids conflict handling; the message says a connection is needed.
- **Live sync via Supabase Realtime** (Oct 22): other phones' changes appear without refresh; falls back to pull-to-refresh and reload on reconnect if Realtime is unavailable.
- **Share posts never include the invite code** (Oct 22): public X posts can't leak access (`services/ShareService.ts`). WhatsApp/Messages invites do include it.
- **No QR codes** (Oct 22): judges may not scan or click links; invites are shown as codes on screen, plus `trippal://join/CODE` links.
- **Invite codes: 6 characters from a 31-character alphabet without 0/O/1/I/L** (`utils/inviteCode.ts`): codes are read aloud and typed by hand; random bytes are rejection-sampled to avoid bias.
- **Settle-up payments are a separate `settlements` table** (Oct 25): balances = expenses + recorded payments, so expenses stay untouched and a payment can be undone. Payer, payee or an organizer may record/undo; rows are never edited. Settlements load quietly in `ExpenseContext` (a failure, e.g. migration not run, is logged not shown).
- **Third-party skills from social media reviewed, not installed** (Oct 25): ponytail, i-have-adhd and ui-ux-pro-max run hooks/scripts, overlap existing notes and design, and add vendored content we already plan to remove. Details and install commands in [[candidate-skills]].
- **Only the payee (or an organizer) records a settlement** (Oct 25, `011_audit_fixes.sql`): a payer could otherwise clear their own debt without the other person agreeing. Either side can undo, so mistakes are cheap. The confirm text says to confirm only money actually received.
- **PRODUCT.md added at the repo root** (Oct 25, via Impeccable `init`): product truth only (users, purpose, positioning, constraints). Platform recorded as `adaptive` (one Expo app, own design system, native affordances per OS). Visual decisions stay in `docs/design-system.md`. Note: Android guidance asks for 48 dp targets; the app uses 44 pt.

- **Trip Hub as a boarding pass** (Oct 25, skills: impeccable, frontend-design): a trip is a journey, and the ticket's countdown answers the first question people have. Reuses the Route and the existing Midnight & Sunset palette instead of a new look. See [[trip-hub]].
- **Bricolage Grotesque for titles and numerals only** (Oct 25, ui-ux-pro-max style guidance, frontend-design): gives the app a voice that system fonts can't; body text stays native for legibility and Dynamic Type. Free (SIL OFL), logged in [[references/index|references]]. Costs one font load at startup; if it fails the system font stands in (`FontGate` in `App.tsx`).
- **Glance tiles open their tab** (Oct 25, impeccable/UX review): the home screen is a dashboard, so each fact is also the shortcut to where you act on it. Next stop's tile replaces the first Coming Up row to avoid saying it twice.
- **Keep the existing app icon** (Oct 25): it already matches the palette; a new one would not improve the score and risks looking unfinished. Icon exploration stays in `icon-options/`.
- **Motion: one staggered entrance, nothing looping** (Oct 25, accessibility review): `Reveal` plus the Route fill; all honor Reduce Motion.
- **Stay on the latest Expo SDK before the event** (Oct 26): iOS Expo Go cannot run older SDKs, so the demo phones force the version. Do not upgrade again before presenting unless Expo Go changes.

- Delete account is a SECURITY DEFINER function (012), since the app can't touch `auth.users`. It refuses (`hand_over_trip`) if the user is the only organizer of a trip with other members, and deletes trips where they are the only member. Expenses they paid are deleted by the existing cascade.

- **README is for judges, the manual is `docs/technical-reference.md`** (Oct 26): FBLA judges and non-coders read the README first, so it is a short plain-language pitch (problem, features, topic mapping, accessibility, how to try it) with screenshots. The old 550-line README moved intact to `docs/technical-reference.md`; its SDK/font credits were corrected. Screenshots live in `docs/screenshots/` with fixed filenames.

- Supabase MCP (so Claude could run SQL) was considered and skipped: needs an account-level access token, and migrations are run by hand in the SQL editor (about 30 seconds each). Revisit only if migrations become frequent. If added, scope with `--project-ref` and use a dev project only.

- **Liquid Glass only on the functional layer** (Nov 10, apple-design skill, HIG Materials): the tab bar and the pinned action footer of form sheets are glass (`components/Glass.tsx`); cards and lists stay solid, lifted by soft shadows in light mode and a hairline in dark. Glass in the content layer hurts legibility and the HIG says not to.
- **Custom JS tab bar drawn with `GlassView`, not React Navigation's native tabs** (Nov 10): `@react-navigation/bottom-tabs/unstable` gives the system bar but has no web version and its docs ask for a dev build; ours looks the same on web (so it can be checked) and still uses real Liquid Glass on iOS 26 through `expo-glass-effect`, which Expo Go includes.
- **Three tiers of glass** (Nov 10): iOS 26 = `GlassView`; older iOS and web = `expo-blur`; Android and Reduce Transparency = opaque `glassSolid`, so text on glass always has a checked contrast.
- **Palette unchanged in the overhaul** (Nov 10): Midnight & Sunset was already contrast-checked; only glass, shadow and `heroDeep` tokens were added, radii grew (lg 20, xl 28), controls are 52 pt.
- **Skill repos jeffallan/claude-skills, ComposioHQ/awesome-claude-skills, AgriciDaniel/claude-obsidian reviewed, not installed** (Nov 10): see [[candidate-skills]].
- **Tab bar pill slides and is draggable** (Nov 10, user request): press the bar and slide sideways, the pill follows and swells, release opens the tab under it. Built with `PanResponder` and `Animated` (no new dependency); taps and screen-reader tabs are unchanged, and Reduce Motion makes the pill jump instead of spring.
- **Reminders run in Expo Go** (Nov 10): they are local notifications, which Expo Go still supports; only web is excluded. This removes the need for an installed build for the demo, except for `trippal://` links.
- **Chat is one thread per trip, separate from announcements and activity comments** (Nov 10): the three kinds of message have different rules (organizer-only broadcasts, per-activity threads, open chat), so chat got its own table (`trip_messages`) instead of overloading them. A chat message can be tagged with an activity, which opens that activity's comments. Latest 200 messages load; no editing, delete by author or organizer. Unread counts are kept per trip on the phone.
- **Removing someone changes the invite code, in a database trigger** (Nov 29, migration 017), rather than keeping a ban list: no extra screen, and it works for any app version. Leaving or deleting an account keeps the code.
- **Activities are placed by time only when their spot disagrees with it** (Nov 29): hand ordering stays; re-sorting the whole day would undo it.
- **Offline sign-out removes the saved login itself** (Nov 29): Supabase leaves an expired one in place when it can't reach the server.
- **One photo per ticket, in a private bucket, copied to the phone** (Nov 28, user request; `expo-image-picker` and `expo-file-system` approved): a gate may have no signal. No PDFs.
- **Tickets get their own tab and table** (Nov 28, user request): typed details plus a photo; shared with the whole trip. Six tabs is one over Apple's guideline of five; labels still fit at 320 pt.
- **Sample tickets live in the app, not the database** (Nov 28, "fake ones for now"): shown only while a trip has none. Delete `models/SampleTickets.ts` and its two imports to remove.
- **Money already agreed is never recomputed by a rename** (Nov 28): if amount, payer and split are as opened, the saved split is sent back unchanged, so people who left keep their share.
- **People who left can still be paid off, and stay named** (Nov 28, migration 014), instead of blocking anyone from leaving with a balance.
- **Dev login bypass removed** (Nov 28): `__DEV__` is true in Expo Go, so judges would have seen it. Sign in with a normal test account.
- **Per-trip data resets without remounting screens** (Nov 10): switching trips used to key the providers, which rebuilt the whole navigator and left the trips sheet stuck on iOS. `PerTripProvider` keys only the data hook.
- **Planning stage before the trip** (Dec 5, user request; the 2026-27 prompt says "from planning through completion"): ideas, then an organizer-opened vote, one vote each, no voting for your own idea, votes changeable until close, ties broken by the organizer. Dates and budget stay required at creation; only the destination is voted on. Demo crew grew to 7 (Maya, Jordan, Priya, Marcus, Sofia, Ethan + you); demo adds Spring Break 2027 with voting open at a 3-3 tie.
- **Deck is a Morph walkthrough, not feature slides** (Dec 5, user and a friend's idea): one phone, a tap dot gliding to each tap, side text to talk over, presenter-paced (no video). Feature slides 4-11 removed; intro (Meet, Prompt, Problem) and close kept.
- **Reverted: feature slides are the main deck again, walkthrough is the backup** (Dec 5, user). The 11-slide deck gets 1 s Morph transitions between all slides instead; the walkthrough file stays for a backup run.

- **Renamed TripHub to TripPal (2026-12-06).** Display name, `trippal://` scheme, android package, storage keys, DB file (`trippal.db`), docs and both decks. Kept `slug: triphub` in app.json because it must match the existing EAS projectId. Logos: `assets/TripPalNewLogoLight/Dark.png`; `logo-light.png` is the white-keyed copy used by `AppMark`. "Trip Hub" (the home screen) is a screen name and was left alone.
- **Deck follows the rating sheet, not a feature tour (2026-12-06, user review).** Judges score per rubric row, so each content slide names its row in a pill and slide 17 maps every row to slides. Title slide is a plain event title; no "Meet TripPal" opener (user preference).
- **Decks use the app's orange, not blue (2026-12-06, user).** Accent `C2410C`, tint `FDEBE4`, navy `152B5C` panels as in the app hero, text `111827`. Recolor script maps hex values in the slide XML.
- **X sharing removed (2026-12-06, user).** Invites go to WhatsApp and Messages (plus the share sheet); a public post doesn't fit a private group trip. `ShareTarget` is now `whatsapp | sms`; `TripModel.socialPost` and the Home "Share the Trip" section are gone.
- **Deck restyled to a corporate grid (2026-12-06, user: "no AI slop").** One title position on every slide, small orange eyebrow for the rating-sheet item, hairline rules and tables instead of shadowed cards, no glow blobs, pills, letter badges or filler stats; phones sit on a warm-grey panel.
