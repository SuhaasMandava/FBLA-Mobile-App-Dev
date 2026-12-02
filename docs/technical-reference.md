# TripHub: technical reference

The full developer manual (setup, EAS builds, demo seed, architecture, database schema, access rules, credits). The friendly overview for judges is the root `README.md`.

TripHub is a group trip planner for phones, built with Expo and React Native, with all its data in a SQLite database on the phone. A group creates or joins a trip with an invite code, plans the days together, splits what it spends, shares a packing and to-do list, and talks it through.

## FBLA Mobile Application Development

TripHub is our entry for the **FBLA Mobile Application Development** event, 2026–2027 topic **"Together We Go: Group Trip Planner"**. The topic asks for an app that helps a group organize and manage a shared trip from planning through completion, with support for collaboration, communication, scheduling, budgeting, organization and trip management for multiple users. The event guidelines and rating sheet are published by FBLA on the [Mobile Application Development event page](https://www.fbla.org/competitive-events/mobile-application-development/).

- **Platform.** iOS and Android phones (tablets work too) from one TypeScript codebase. It runs standalone as an installed build (see [Building a preview](#building-a-preview-eas)); no app store needed.
- **Planning documents.** [Timeline](planning/timeline.md), [wireframes and user journey](planning/wireframes.md), [requirements map](planning/requirements-map.md), [rating sheet self-assessment](planning/self-assessment.md), [design system and UX audit](design-system.md).

### How TripHub answers the prompt

| The prompt asks for | TripHub |
| --- | --- |
| **Multiple users** | Accounts; create a trip (you're its organizer) or join one with a 6-character invite code or a `triphub://join/CODE` link. Everyone on a trip sees the same data. |
| **Collaboration** | Any member can plan the itinerary and share the checklist; everyone on the trip sees the same lists (accounts share one phone's database). |
| **Communication** | A group chat for each trip, organizer announcements (latest one on Home) and a comment thread on every activity. |
| **Scheduling** | Day-by-day itinerary within the trip's dates, reorderable, with "Coming Up" on Home and reminders 30 minutes before each timed activity. |
| **Budgeting** | Trip budget, expenses split evenly or by shares in exact integer cents, what's left, and a settle-up in the fewest payments. Alerts when someone else logs an expense. |
| **Organization** | Shared checklist in Packing / To-Do / Bookings, with assignees, "done by", progress, and quick add for whole lists. A Tickets tab keeps flights, passes and confirmation codes together. |
| **Trip management** | Trip Settings: edit details, make organizers, remove members, leave, delete. Switch between trips. |
| **Planning through completion** | Trip progress on Home ("Day 2 of 4"), and settle-up to close out the money afterwards: mark each payment as paid until balances reach zero, then open the end-of-trip Trip Summary (spending vs. budget, who paid what, plan and checklist). |
| **Social media** (rating sheet) | Invites go straight to WhatsApp or Messages, and **Post on X** starts a public post; each opens the app directly, with a web fallback. |

The full map from prompt and rating sheet to screens and code is in [docs/planning/requirements-map.md](planning/requirements-map.md).

### Demo steps

About 7 minutes with two phones (A = organizer, B = member). Before presenting, load the demo trip ([Demo mode](#demo-mode)), sign in on both phones, and turn on notifications on both.

1. **Why** (30 s). Group trips fall apart across group chats, spreadsheets and payment apps; TripHub keeps them in one place.
2. **Join** (1 min). On A, Home → Invite Friends → **WhatsApp** or **Text** shows the invite with the code. On B, Join with Code and type it; B appears in A's crew list. (`triphub://` links only open an installed build, not Expo Go.)
3. **Plan together** (1.5 min). On A, add an activity with a start time; it appears on B without refreshing. On B, open its comment bubble and ask a question; A sees it, and answers in Trip Chat. Mention the reminder 30 minutes before.
4. **Money** (1.5 min). On B, log an expense split by shares; A gets an alert and the budget and settle-up change. Point out integer cents and validation (try $0 or a blank name). Then tap a settle-up payment, **Mark as paid**, and open **Trip Summary**.
5. **Organize** (1 min). On A, paste a packing list into Checklist quick add; tick one on B and watch it tick on A ("Done by …").
6. **Manage** (30 s). Trip Settings: Make Organizer, Remove from Trip, the confirmation, and why the last organizer can't leave.
7. **Reliability and access** (30 s). Airplane mode on A: saved data, offline banner, edits refused politely; back online, it catches up. Dark mode and large text.
8. **Under the hood** (30 s). MVVM layers below, the access rules in `services/`, and the unit and database tests.

Judges may not scan QR codes or click links, so show invites on the phones themselves.

## Getting started

```bash
npm install
npx expo start
```

There is nothing to configure: no server, account or `.env` file. The app keeps all its data in a SQLite database on the phone (`expo-sqlite`, included in Expo Go). Start with `npx expo start --offline` on a slow connection, so Expo doesn't wait on network checks. Checks to run before committing:

```bash
npx tsc --noEmit   # types
npx expo lint .    # lint (the bare `expo lint` only checks components/)
npm test           # unit tests (Jest): models, validation, links, dates, and the database services
npm run check:contrast  # WCAG contrast of the color tokens
```

The database tests (`services/__tests__/localDatabase.test.ts`) run the real schema in Node's built-in SQLite and check the access rules as several different accounts. They need Node 22.13 or newer.

### Where the data lives

One file, `triphub.db`, in the app's private storage, created on first launch (`services/db/openExpoDatabase.ts`). The schema is a list of numbered steps in `services/db/schema.ts`; the phone remembers how far it got (`PRAGMA user_version`) and only runs new steps. To change the schema, add a step, never edit an old one. Ticket photos are files in the app's folder (`services/TicketPhotoFiles.ts`), named by the path saved on the ticket. Uninstalling the app erases everything. **Data is not backed up or synced to any other device.**

### Building a preview (EAS)

`eas.json` defines three build profiles. None of them has been run yet; builds happen in Expo's cloud under your Expo account.

| Profile | What you get | Use it for |
| --- | --- | --- |
| `preview` | An installable Android `.apk`, and an iOS build for registered devices (internal distribution) | Judges' and teammates' phones, two-phone testing and `triphub://` invite links (which don't open Expo Go) |
| `preview-simulator` | The same, but an iOS Simulator build | Demoing on a Mac without an Apple Developer account |
| `production` | Store builds (Android `.aab`, App Store iOS) with the build number bumped automatically | Publishing |

**Environment variables.** None. The app has no server address or keys; everything is stored on the phone.

**First build.** Link the project to your Expo account once (this adds `extra.eas.projectId` to `app.json`), then build:

```bash
npx eas-cli@latest init
```

```bash
npx eas-cli@latest build --profile preview --platform android
```

The first build asks for an Android package name and iOS bundle identifier (for example `com.yourteam.triphub`) and saves them in `app.json`. iOS device builds also need an Apple Developer account; `preview-simulator` doesn't.

### Demo mode

**Settings → Load Demo Trip** (`services/DemoService.ts`) fills the phone with **Smoky Mountains Weekend** (invite code `DEMO26`), starting today, with 7 activities (one later today, so a reminder can fire during the demo), 4 expenses ($838.95 of a $1,500 budget, split evenly), 8 checklist items with some done, an announcement, comment threads, 3 chat messages and a ticket. You are its organizer; two crew accounts, Maya and Jordan (`demo.member@example.com`, `demo.friend@example.com`), are created as members. Loading it again deletes the old demo trip and rebuilds it around today's date.

To show joining: sign out, create a second account, and join with `DEMO26` from the Welcome screen. Both accounts live on the same phone.

### If the database can't open

- **The database file can't be opened** (almost always a full phone). A "TripHub can't open its saved data" screen appears instead of a crash (`DatabaseGate` in `App.tsx`).
- **Anything unexpected while drawing a screen.** A "Something went wrong" screen with Try Again (`components/ErrorBoundary.tsx`), never a blank or red screen.

## Architecture (MVVM)

TripHub follows Model–View–ViewModel. Screens only draw and forward taps; view models (React context providers and hooks) hold state and turn taps into changes; models are plain TypeScript with the rules, testable without React or a network; services are the only code that talks to the phone's database or the device.

```mermaid
flowchart TB
  subgraph View["View: screens/ and components/"]
    screens["Screens: Home, Itinerary, Budget, Checklist, Settings, and sheets"]
    comps["Shared components on design tokens (theme/)"]
  end
  subgraph ViewModel["ViewModel: context/ and hooks/"]
    providers["Providers: Trip, Itinerary, Expense, Checklist, Communication"]
    forms["Form and tool hooks: useExpenseForm, useEditTripForm, useTripManagement, useQuickAdd"]
    sync["useLiveSync, useActivityReminders"]
  end
  subgraph Model["Model: models/"]
    types["Domain types and row mapping"]
    rules["Zod validation and rules: TripForm, ExpenseForm, ChecklistForm, MessageForm, BudgetCalculator, ReminderModel"]
  end
  subgraph Services["Services: services/"]
    data["TripService, ExpenseService, ChecklistService, CommunicationService, AuthService"]
    device["CacheService, NetworkService, NotificationService, ShareService, RealtimeService"]
  end
  subgraph Database["On the phone"]
    db[("SQLite: triphub.db")]
  end
  phone[("Phone: saved data, notifications, other apps")]

  screens --> providers
  screens --> forms
  comps --> screens
  providers --> rules
  forms --> rules
  providers --> data
  forms --> data
  sync --> device
  data --> db
  device --> phone
```

A change flows one way: a screen calls a view-model function (for example `addExpense`), which validates with a model, saves through a service, and updates state; the screen redraws. There is no server, so nothing arrives from elsewhere.

### How the code is organized

| Folder | What lives there |
| --- | --- |
| `models/` | Plain data types, row mapping, and rules. Validation lives here as zod schemas (`TripForm`, `ItineraryForm`, `ExpenseForm`, `ChecklistForm`, `MessageForm`, `AuthForm`); the money math (splits, budget summary, settle-up) is `BudgetCalculator`. No React, no network. Unit tests sit next to them in `models/__tests__/`. |
| `services/` | Everything that talks to the SQLite database (`services/db/`) or the device: `TripService`, `ExpenseService`, `ChecklistService`, `CommunicationService`, `AuthService`, `CacheService`, `NetworkService`, `ShareService` (system share sheet, WhatsApp, Messages and X links), `NotificationService` (local reminders and alerts), `RealtimeService` (a no-op now), `DemoService` (the sample trip). They throw typed errors with user-safe messages. |
| `context/`, `hooks/` | App state (auth, trips, itinerary, expenses, checklist, messages, network, theme) and the form hooks that tie react-hook-form to the models and services. |
| `theme/` | Design tokens (`theme.ts`): colors for light and dark, type roles, spacing, radii, motion. Read through `useTheme()`. |
| `screens/`, `components/` | Presentation only. Navigation is React Navigation (`App.tsx` → `screens/RootNavigator.tsx`). Screens are built from the shared components; none defines its own button, row, or field styles. |
| `scripts/` | `check-contrast.js` (WCAG check of the color tokens) and `make-icons.py` (builds the app icon, Android icon layers, splash, and favicon from `assets/TripHub Icon.jpg`). |
| `services/db/` | The SQLite layer: `Database.ts`, `openExpoDatabase.ts`, `schema.ts` (numbered steps), `support.ts` (signed-in user, membership checks). `supabase/` is the old server's SQL, kept for history and unused. |

Forms use react-hook-form, with the rules themselves written in zod under `models/` so they can be tested without React.

## Itinerary

The Itinerary tab is the trip day by day, from the start date to the end date, hung on the Route (the dotted line from the app icon). Today is marked, and the Route is drawn lighter for days still ahead.

- **Time order.** A new or retimed activity slots in before the first one that starts later; the order people set by hand is otherwise kept. Home's Next stop skips activities that have already started.
- **Plan together.** Any member can add an activity (title, day, optional time, place and notes), edit it, or reorder a day with **Edit** and the arrows. Screen-reader users get Move earlier / Move later on every activity at any time. Only whoever added an activity, or an organizer, can delete it.
- **Talk about it.** The bubble on each activity shows how many comments it has and opens its thread (see Announcements and comments).
- **Validation.** Syntactic: a title (up to 100 characters), a real date, a time like 9:30 pm, and length limits on place and notes. Semantic: the day must fall within the trip's dates (also enforced by a database trigger), and trip dates can't later be shortened around a planned activity.
- **Reminders** go off 30 minutes before activities with a start time (see Reminders).

## Budget and settle-up

The Budget tab shows what the active trip has spent against its budget (with how much is left, or how far over it is), who owes whom, and every expense.

- **Expenses.** Description, amount, category, who paid, and how it's split: **evenly** among the people you pick, or **by shares** (a couple takes 2). Each person's amount previews as you type, and the sheet warns before an expense takes the trip over budget.
- **Exact money.** Amounts are integer cents. A split always adds up to exactly the expense; leftover cents go to the largest remainders, ties in roster order (`BudgetCalculator.splitByShare`).
- **Settle-up in the fewest payments.** Each person's balance is what they paid minus what they owe. People can always settle in one fewer payment than there are people with a balance, and every group within them whose balances cancel out saves one more. `BudgetCalculator.settleUp` searches for the largest number of such groups exactly (fine for groups up to 15 people; larger groups fall back to pairing the largest debtor with the largest creditor), then settles each group. The tests include a case where the simple pairing needs 4 payments and TripHub needs 3.
- **Mark as paid.** Tapping a suggested payment (if you're the person being paid, or an organizer) records it in the `settlements` table. Recorded payments are added to the balances, so the remaining settle-up shrinks to zero; either person or an organizer can undo one.
- **Who can change what.** You log what you paid; an organizer can log an expense for anyone. Only whoever paid, or an organizer, can edit or delete it. The app hides editing from everyone else, and the database enforces the same rule (see `expenses` below).
- **Validation.** Syntactic: description required and under 80 characters, an amount like `42.50`, whole-number shares from 0 to 99. Semantic: more than $0 and at most $1,000,000, the payer and everyone in the split are on the trip, and at least one person shares the cost. The database checks the split again with a trigger.

## Checklist

The Checklist tab is one shared list per trip, in three groups: **Packing**, **To-Do** and **Bookings**. A header card shows progress ("5 of 12 done"), and each group shows its own count.

- **Everyone sees the same list.** Items live in the database, so any member can add an item, tick it off, rename it, move it to another group, assign it to a member, or reopen it. Pull down to refresh; it also reloads when the connection returns. Open items sit above finished ones.
- **Who did it.** A finished item says "Done by Alex". The database records who ticked it and when (from the caller's own id, in a trigger), so nobody can tick an item on someone else's behalf.
- **Who can delete.** The member who added an item, or a trip organizer, like the itinerary. The app only offers Delete to them.
- **Ticking is instant.** The check appears straight away and is put back, with a message, if it can't be saved.
- **Quick add.** The box under the progress card adds items fast: pick Packing, To-Do or Bookings once, then type an item and press return, again and again (the keyboard stays up). Pasting a list adds one item per line, with bullets, numbers and checkboxes stripped and repeats skipped, up to 25 at a time. If one can't be saved, what wasn't added stays in the box.
- **Validation.** Syntactic: a name is required and at most 100 characters, and the group is one of the three. Semantic: the assignee must be a member of the trip (an item assigned to someone who later leaves shows as assigned to "a former member" and can still be ticked or reassigned). The database checks the same rules with constraints and a trigger.

## Tickets

The Tickets tab holds the active trip's tickets and bookings (flights, trains and buses, attractions, shows), coming ones first.

- **One ticket** shows its confirmation code in large type, then who it is for, where, the seat or gate, and notes. Saved tickets open offline.
- **Who can see and change them.** Everyone on the trip sees every ticket, including its code. Any member adds one; whoever added it, or an organizer, can edit or delete it.
- **Validation.** Syntactic: a name under 80 characters, a real date and time, a code made of letters, numbers, spaces and `- . _ / #`. Semantic: the date is within a week of the trip, and the holder is on the trip. A trigger checks both again (`015_tickets.sql`).
- **Samples.** While a trip has no tickets, four made-up ones (codes starting `DEMO`) show how the tab looks. They are never saved (`models/SampleTickets.ts`).
- **Photo.** One picture per ticket (JPEG, PNG, WebP or HEIC, up to 5 MB), chosen from the phone or taken with the camera. Tapping it fills the screen on white for scanning. Pictures are files in the app's own folder on the phone; whoever added the ticket, or an organizer, can add or remove them. On the web they can't be saved.
- **Offline photos.** While there's a connection, the app saves a copy of each ticket photo on the phone (`services/TicketPhotoFiles.ts`, not on the web). Copies are removed on sign-out and when leaving a trip.
- PDF files and wallet passes aren't supported.

## First run

A three-step intro (`screens/WelcomeScreen.tsx`) opens the first time the app is launched on a phone, before signing in: plan the trip together, invite with a code, and how friends join (typing the code or opening the link). **Skip** or **Get Started** goes to sign-in, and it isn't shown again on that phone. **Settings → How TripHub Works** replays it.

## Organizer tools

**Trip Settings** (from the bottom of Home, or Settings → Current Trip) shows the trip's details and members.

- **Edit the trip** (organizers). Name, destination, dates and budget, with the same rules as creating a trip, plus two more: a trip that has already started keeps its start date (only a *new* start date can't be in the past), and the dates must still cover every planned activity. The database checks the second rule too.
- **Manage members** (organizers). Tap someone to **Make Organizer** or **Remove from Trip**. Removing someone gives the trip a new invite code, so theirs stops working (`017_new_code_on_removal.sql`). Screen-reader users get both as actions on the row.
- **Leave the trip** (anyone). Every trip keeps at least one organizer, so the last organizer is told to make someone else organizer first, or delete the trip.
- **Delete the trip** (organizers). Removes it for everyone, along with its itinerary, expenses, checklist and messages.
- **Confirmation and safety.** Every one of these asks first and says what will happen. They need a connection (and say so offline). Leaving or deleting also clears that trip's saved data from the phone. Expenses involving someone who leaves stay in the budget under their name, marked "(left)", and can still be renamed or marked as paid (`014_departures_and_crew_sync.sql`). A deleted account shows as "Former member".

## Announcements and comments

Two lightweight ways for the group to talk, both stored per trip in the database.

- **Announcements.** Organizers post updates for everyone (meeting times, changes, reminders). Home shows the latest one; **Announcements** lists them all, newest first, with the composer at the bottom for organizers. Members read them.
- **Comments on activities.** Every itinerary activity has a comment thread. The bubble button on each activity on the Itinerary shows how many comments it has and opens the thread; any member can comment.
- **Who can delete.** An announcement: any organizer. A comment: whoever wrote it, or an organizer. Nothing is ever edited: post a correction instead. The app only shows Delete to people allowed to use it, and the database enforces the same rules (see `trip_announcements` and `activity_comments` below).
- **Validation.** Syntactic: some text, at most 500 characters (line endings tidied and runs of blank lines collapsed first). Semantic: only an organizer can post an announcement, and a comment's activity must still exist. The database checks the length again and works out a comment's trip from its activity, so a comment can't be attached to a trip you aren't on.
- **Offline.** Messages are saved on the phone with everything else and readable offline; posting needs a connection and says so up front.

## Group chat

One conversation per trip, opened from the **Trip chat** tile on Home, which counts unread messages. Any member sends; a message can be tagged to an itinerary activity. Whoever wrote a message, or an organizer, can delete it; nothing is edited. The latest 200 messages are loaded and saved for offline reading (`013_trip_chat.sql`, `context/ChatContext.tsx`).

## Sharing and invite links

- **Invite by link.** Every invite carries a link, `triphub://join/CODE`, along with the code itself. Opening the link opens TripHub's **Join Trip** sheet with the code filled in; the person still taps **Join Trip** to join. If nobody is signed in yet, the sign-in screen says there's an invite waiting and the Join sheet opens right after signing in or creating an account. A link for a trip you're already on offers **Open Trip** instead. Malformed links are ignored (`utils/inviteLink.ts`).
- **Straight to the app.** Home's Invite Friends card has **Share Invite Code** (the system share sheet) plus **WhatsApp** and **Text** buttons that open those apps with the invite ready to send. **Post on X** under *Share the Trip* starts a public post about the trip; it never includes the invite code, so strangers can't join from it.
- **When the app isn't there.** TripHub tries the app first and then a web link that opens the app or its website (`wa.me`, `twitter.com/intent/tweet`), so a missing WhatsApp or X never dead-ends. A device that can't send texts (an iPad, a simulator) gets a message pointing to the share sheet instead. No URL schemes need declaring, because the app never asks `canOpenURL`.
- **Trying a link while developing.** `triphub://` links need a development or preview build (the scheme is set in `app.json`). In Expo Go, use the Expo form of the link instead, replacing the address with the one `npx expo start` prints:

  ```bash
  npx uri-scheme open "exp://192.168.1.5:8081/--/join/K7M9PQ" --android
  ```

  With a build installed, `npx uri-scheme open "triphub://join/K7M9PQ" --ios` (or `--android`) opens it directly.

## Design system & accessibility

The full design plan, UX audit, user journey, and rationale are in [docs/design-system.md](design-system.md). In short:

- **Look and feel.** Familiar iOS patterns that also work on Android: a bottom tab bar with icons, native large-title headers on iOS (a standard top bar on Android), grouped lists, native sheets for forms and the trip switcher, and system confirmations (action sheets on iOS, dialogs on Android) for destructive actions. Midnight & Sunset palette: navy carries the identity (icon, trip hero card) and sunset orange is used only for things you can tap, selection, and the Route.
- **Signature element: the Route.** A dotted sunset-orange line with round stops. It links each day's activities on the Itinerary, shows trip progress on Home, and appears as the trail of dots leading to the pin in the app icon, splash screen, and empty states.
- **Tokens.** Everything visual comes from `theme/theme.ts`. Colors follow the system light or dark setting by default; Settings → Appearance can pin the app to Light or Dark instead. When the system asks for more contrast (Increase Contrast on iOS, High contrast text on Android), secondary text and separators get stronger.
- **Icons.** Ionicons from `@expo/vector-icons`, through `components/Icon.tsx`. No Apple logos, trademarks, or SF Symbols artwork. The app icon is the team's own artwork (`assets/TripHub Icon.jpg`); rebuild every icon size from it with `python scripts/make-icons.py`.

Accessibility commitments, checked before each release:

| Area | What the app does |
| --- | --- |
| Text size | All text uses the token type styles and scales with the system setting. Rows, headers, and segmented controls stack vertically at accessibility sizes (`useLargeText`). Icons grow with the text. Only bar labels (tab bar, header buttons) are capped, at 1.4–1.5x, because the system fixes their height. |
| Contrast | Every text pair meets WCAG AA (4.5:1) and every control outline 3:1, in light and dark. Run `npm run check:contrast` after changing a color. |
| Touch targets | Every interactive element is at least 44 x 44 pt. |
| Screen readers | Every control has `accessibilityRole` and a label; icon-only buttons are labeled; decorative graphics are hidden; headings are marked; field errors are announced and repeated when you return to the field; itinerary rows offer "Move earlier / Move later" actions. |
| Color alone | Errors, offline, today, and the current trip always have an icon, a badge, or words as well as color. |
| Motion | Only the Route fill-in on Home and the loading-skeleton pulse animate. Both stop when Reduce Motion is on. |

## Live updates

There are none, because there is only one phone's database: every screen updates from its own saves. `hooks/useLiveSync.ts` and `services/RealtimeService.ts` remain as a no-op so the screens that call them didn't have to change; `RealtimeService.subscribe` reports `live` immediately and never sends changes.

## Reminders

Local notifications, scheduled by the phone itself (`services/NotificationService.ts`, rules in `models/ReminderModel.ts`):

- **Activity reminders.** 30 minutes before every activity on the open trip that has a start time. They're rescheduled automatically when an activity is added, retimed, renamed, moved or deleted, including by someone else (live updates), and cleared when you leave or delete the trip, sign out, or turn them off. At most 20 per trip are kept scheduled (iOS allows 64 pending notifications per app).
- **New-expense alerts.** When someone else on the trip logs an expense while TripHub is open or running: "Sam paid $42.50 for Dinner." Your own expenses never alert you.
- **Settings → Reminders** has a switch for each. Both start on, but nothing appears until the phone grants permission: TripHub asks the first time you save an activity with a start time (or turn a switch on, or tap **Allow Notifications**). If notifications are off for TripHub in the phone's settings, the screen says so and links there.
- **Where they work.** On phones: Expo Go, development, preview and store builds (they are local notifications; Expo Go only lost remote push on Android). The web doesn't support them, so there the switches are disabled with an explanation. Reminders for a trip are refreshed whenever that trip is open. Alerts while the app is fully closed would need server push notifications, which TripHub doesn't use.

## Offline behavior

Nothing needs a connection. `services/NetworkService.ts` always reports online, so the offline banner never appears and no change is ever refused for lack of signal. Trips, itineraries, money, tickets and photos are read from the phone. Per-user saved copies (`services/CacheService.ts`) still make screens show their last data instantly while the database answers. Signing out keeps all trips on the phone; deleting an account removes that person and the trips only they were on.

## Database schema

SQLite, defined in `services/db/schema.ts`. Ids are random UUID text. Dates are `YYYY-MM-DD` text, times `HH:MM`, timestamps ISO text, money integer cents; `splits` and `shares` are JSON text. Foreign keys are on. Deleting a trip removes everything on it; deleting a profile removes their trip memberships, expenses they paid and payments they took part in, and blanks "created by", assignee and ticket-holder fields.

| Table | Holds | Notes |
| --- | --- | --- |
| `accounts` | email (unique, case-insensitive), salted SHA-256 password hash | Sign-in is local to the phone. |
| `profiles` | display name (1 to 50 characters) | One per account; what other members see. |
| `app_state` | key and value | Remembers who is signed in (`current_user`). |
| `trips` | name (3 to 50), destination, dates, budget, invite code | End date is not before the start; code is 6 characters A to Z and 0 to 9, unique. |
| `trip_members` | trip, user, role (`organizer` or `member`) | A trip always keeps one organizer. |
| `itinerary_items` | day, title, time, location, notes, `sort_order` | Day must fall within the trip. |
| `expenses` | payer, description, amount, category, `splits`, `shares` | Amount 1 cent to $1,000,000. |
| `settlements` | from, to, amount | The two people differ. |
| `checklist_items` | title, category, assignee, done, completed by and at | |
| `trip_announcements`, `activity_comments`, `trip_messages` | body (1 to 500), author, time | Comments belong to an activity; chat can mention one. |
| `tickets` | title, kind, day, time, location, confirmation code, seat, notes, holder, `photo_path` | |

### Access rules

SQLite has no row-level security, so the rules are checked in the service files before anything is written (`services/*Service.ts`, using `Session` and the membership helpers in `services/db/support.ts`). They are the same rules the old server enforced, and `localDatabase.test.ts` covers them:

- You only see and change trips you are a member of. Only an organizer can edit or delete a trip, post announcements, promote or remove members.
- Any member can plan the itinerary, add checklist items, tickets, comments and chat messages. Whoever added an item, or an organizer, can delete it (tickets: edit too).
- An expense can be added or changed by whoever paid, or an organizer. The payer and everyone in the split must be on the trip and the split must add up to the amount. Editing only the wording of an old expense still works after someone in it has left.
- A payment can be recorded by the person paid or an organizer; either person or an organizer can undo it. People who left a trip can still be settled with while they appear in its money.
- Trip dates can't be changed to leave an activity outside them. A ticket may be up to 7 days outside the trip.
- Removing someone else from a trip changes the invite code, so a shared code can't bring them back. Leaving yourself doesn't.
- Deleting an account is refused while you are the only organizer of a trip that has other members.

These are checks in the app, not a security boundary: anyone with access to the unlocked phone's files could read the database. That matches the app's purpose (a trip planner, no payments, no sensitive data).

## Credits and licenses

TripHub's own code and artwork are by the TripHub team. Everything else it uses is listed here.

### Libraries the app ships with

| Package | Version | License |
| --- | --- | --- |
| [Expo](https://expo.dev) (`expo`, `expo-blur`, `expo-crypto`, `expo-file-system`, `expo-font`, `expo-glass-effect`, `expo-haptics`, `expo-image-picker`, `expo-linear-gradient`, `expo-notifications`, `expo-splash-screen`, `expo-status-bar`, `@expo/metro-runtime`) | SDK 58 | MIT |
| [React](https://react.dev) and React DOM | 19.3 | MIT |
| [React Native](https://reactnative.dev) | 0.88 | MIT |
| [React Native Web](https://github.com/necolas/react-native-web) | 0.21 | MIT |
| [React Navigation](https://reactnavigation.org) (`native`, `native-stack`, `bottom-tabs`, `elements`) | 7 | MIT |
| [react-native-screens](https://github.com/software-mansion/react-native-screens) | 4.26 | MIT |
| [react-native-safe-area-context](https://github.com/AppAndFlow/react-native-safe-area-context) | 5.7 | MIT |
| [@react-native-async-storage/async-storage](https://github.com/react-native-async-storage/async-storage) | 2.2 | MIT |
| [@react-native-community/datetimepicker](https://github.com/react-native-community/datetimepicker) | 9.1 | MIT |
| [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/) | 58.0 | MIT |
| [react-hook-form](https://react-hook-form.com) | 7.90 | MIT |
| [Zod](https://zod.dev) | 4.6 | MIT |
| [@expo/vector-icons](https://github.com/expo/vector-icons) | 15.1 | MIT |

### Tools used to build and test it (not shipped in the app)

| Package | License |
| --- | --- |
| [TypeScript](https://www.typescriptlang.org) | Apache-2.0 |
| [ESLint](https://eslint.org) and `eslint-config-expo` | MIT |
| [Jest](https://jestjs.io) and `jest-expo` | MIT |
| `@types/jest`, `@types/react` ([DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped)) | MIT |
| [Pillow](https://python-pillow.org) and [NumPy](https://numpy.org) (Python, used by `scripts/make-icons.py`) | MIT-CMU; BSD-3-Clause |

Licenses are as declared by each package (`npm ls` and each package's `package.json`). The libraries those packages depend on are listed in `package-lock.json`.

### Icons, artwork and fonts

- **App icon, splash and in-app mark.** The team's own "Pin & Orbit" artwork (`assets/TripHub Icon.jpg`); every icon size is generated from it by `scripts/make-icons.py`.
- **Interface icons.** [Ionicons](https://ionic.io/ionicons) by Ionic, MIT license, through `@expo/vector-icons`.
- **WhatsApp and X logos.** The Ionicons `logo-whatsapp` and `logo-x` glyphs label the share buttons only. WhatsApp is a trademark of WhatsApp LLC and X is a trademark of X Corp.; TripHub isn't affiliated with or endorsed by either.
- **Fonts.** Bricolage Grotesque (SIL Open Font License 1.1) for titles and numerals, via `@expo-google-fonts/bricolage-grotesque`; body text uses the phone's system font.
- **Database.** SQLite on the phone, through [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/); tests run in Node's built-in SQLite.

### Sources

- FBLA, *Mobile Application Development* 2026–2027 guidelines and rating sheet ([event page](https://www.fbla.org/competitive-events/mobile-application-development/)). Referenced, not reproduced.
- Apple [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/) and Google [Material Design](https://m3.material.io) for platform conventions, and W3C [WCAG 2.2](https://www.w3.org/TR/WCAG22/) for contrast and accessibility (see [docs/design-system.md](design-system.md)).
- [Expo](https://docs.expo.dev) and [React Navigation](https://reactnavigation.org/docs/getting-started) documentation for the APIs used.

## Before submitting

- **Remove the vendored design-review skill.** `.claude/skills/apple-design/` (and `skills-lock.json`) is a third-party Claude Code skill containing summaries of Apple's Human Interface Guidelines. It was a development aid for the design review, isn't part of the app, and its content isn't ours to redistribute. Delete it from the copy of the repository you submit, or check its license first. It is flagged here and left in place for now.
- **LICENSE.** Make sure `LICENSE` names the team, not the Expo template.
- **Secrets.** None: the app has no server keys. Delete `.env` (it only held the old Supabase keys).
