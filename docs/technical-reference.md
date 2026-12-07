# TripPal: technical reference

The full developer manual (setup, EAS builds, demo seed, architecture, Firestore collections, security rules, credits). The friendly overview for judges is the root `README.md`.

TripPal is a group trip planner for phones, built with Expo and React Native, with its data in Firebase (Cloud Firestore and Firebase Authentication) so everyone on a trip sees the same plan live. A group creates or joins a trip with an invite code, plans the days together, splits what it spends, shares a packing and to-do list, and talks it through.

## FBLA Mobile Application Development

TripPal is our entry for the **FBLA Mobile Application Development** event, 2026–2027 topic **"Together We Go: Group Trip Planner"**. The topic asks for an app that helps a group organize and manage a shared trip from planning through completion, with support for collaboration, communication, scheduling, budgeting, organization and trip management for multiple users. The event guidelines and rating sheet are published by FBLA on the [Mobile Application Development event page](https://www.fbla.org/competitive-events/mobile-application-development/).

- **Platform.** iOS and Android phones (tablets work too) from one TypeScript codebase. It runs standalone as an installed build (see [Building a preview](#building-a-preview-eas)); no app store needed.
- **Planning documents.** [Timeline](planning/timeline.md), [wireframes and user journey](planning/wireframes.md), [requirements map](planning/requirements-map.md), [rating sheet self-assessment](planning/self-assessment.md), [design system and UX audit](design-system.md).

### How TripPal answers the prompt

| The prompt asks for | TripPal |
| --- | --- |
| **Multiple users** | Accounts; create a trip (you're its organizer) or join one with a 6-character invite code or a `trippal://join/CODE` link. Everyone on a trip sees the same data. |
| **Collaboration** | Any member can plan the itinerary and share the checklist; everyone on the trip sees the same lists, updated live on every phone. |
| **Communication** | A group chat for each trip, organizer announcements (latest one on Home) and a comment thread on every activity. |
| **Scheduling** | Day-by-day itinerary within the trip's dates, reorderable, with "Coming Up" on Home and reminders 30 minutes before each timed activity. |
| **Budgeting** | Trip budget, expenses split evenly or by shares in exact integer cents, what's left, and a settle-up in the fewest payments. Alerts when someone else logs an expense. |
| **Organization** | Shared checklist in Packing / To-Do / Bookings, with assignees, "done by", progress, and quick add for whole lists. A Tickets tab keeps flights, passes and confirmation codes together. |
| **Trip management** | Trip Settings: edit details, make organizers, remove members, leave, delete. Switch between trips. |
| **Planning through completion** | Trip progress on Home ("Day 2 of 4"), and settle-up to close out the money afterwards: mark each payment as paid until balances reach zero, then open the end-of-trip Trip Summary (spending vs. budget, who paid what, plan and checklist). |
| **Social media** (rating sheet) | Invites go straight to WhatsApp or Messages, opening the app directly (WhatsApp has a web fallback); the share sheet covers any other app. |

The full map from prompt and rating sheet to screens and code is in [docs/planning/requirements-map.md](planning/requirements-map.md).

### Demo steps

About 7 minutes with two phones (A = organizer, B = member). Before presenting, load the demo trip ([Demo mode](#demo-mode)), sign in on both phones, and turn on notifications on both.

1. **Why** (30 s). Group trips fall apart across group chats, spreadsheets and payment apps; TripPal keeps them in one place.
2. **Join** (1 min). On A, Home → Invite Friends → **WhatsApp** or **Text** shows the invite with the code. On B, Join with Code and type it; B appears in A's crew list. (`trippal://` links only open an installed build, not Expo Go.)
3. **Plan together** (1.5 min). On A, add an activity with a start time; it appears on B without refreshing. On B, open its comment bubble and ask a question; A sees it, and answers in Trip Chat. Mention the reminder 30 minutes before.
4. **Money** (1.5 min). On B, log an expense split by shares; A gets an alert and the budget and settle-up change. Point out integer cents and validation (try $0 or a blank name). Then tap a settle-up payment, **Mark as paid**, and open **Trip Summary**.
5. **Organize** (1 min). On A, paste a packing list into Checklist quick add; tick one on B and watch it tick on A ("Done by …").
6. **Manage** (30 s). Trip Settings: Make Organizer, Remove from Trip, the confirmation, and why the last organizer can't leave.
7. **Reliability and access** (30 s). Airplane mode on A: saved data, offline banner, saves refused politely; back online, it catches up. Dark mode and large text.
8. **Under the hood** (30 s). MVVM layers below, the security rules in `firestore.rules`, and the unit and service tests.

Judges may not scan QR codes or click links, so show invites on the phones themselves.

## Getting started

```bash
npm install
npx expo start
```

The app needs a Firebase project. Copy `.env.example` to `.env` and fill in the six `EXPO_PUBLIC_FIREBASE_*` values from the Firebase console (Project settings → Your apps → Web app). None of them is secret: what each person can read or change is decided by `firestore.rules`. The project needs Cloud Firestore and the Email/Password sign-in provider turned on; the free Spark plan is enough. Deploy the rules after any change to them:

```bash
npx firebase-tools deploy --only firestore:rules
```

Everything used is in Expo Go (the Firebase JS SDK has no native code). Start with `npx expo start --offline` on a slow connection, so Expo doesn't wait on network checks. Checks to run before committing:

```bash
npx tsc --noEmit   # types
npx expo lint .    # lint (the bare `expo lint` only checks components/)
npm test           # unit tests (Jest): models, validation, links, dates, and the services
npm run check:contrast  # WCAG contrast of the color tokens
```

The service tests (`services/__tests__/firestoreServices.test.ts`) run every service against an in-memory store and sign-in (`services/firebase/testing/`) and check the access rules as several different accounts. They don't touch the real Firebase project, and they don't test `firestore.rules` itself; the rules were checked by hand with two accounts on the web (Dec 6, 2026): every feature, including refusals such as a removed member's old code.

### Where the data lives

- **In Firestore.** Every trip and everything on it, in flat collections (see [Firestore collections](#firestore-collections)). Firebase keeps it, so it survives uninstalling the app and follows the account to any phone.
- **In Firebase Authentication.** Email and password. TripPal never sees or stores passwords. The login is kept on the phone (AsyncStorage) between launches.
- **On the phone.** A per-user copy of what each screen last showed (`services/CacheService.ts`, AsyncStorage, keys starting `cache:v1`), so screens draw at once, and copies of ticket photos (`services/TicketPhotoFiles.ts`, not on the web). Both are cleared on sign-out; a trip's copies are cleared when you leave or delete it.

### Building a preview (EAS)

`eas.json` defines three build profiles. None of them has been run yet; builds happen in Expo's cloud under your Expo account.

| Profile | What you get | Use it for |
| --- | --- | --- |
| `preview` | An installable Android `.apk`, and an iOS build for registered devices (internal distribution) | Judges' and teammates' phones, two-phone testing and `trippal://` invite links (which don't open Expo Go) |
| `preview-simulator` | The same, but an iOS Simulator build | Demoing on a Mac without an Apple Developer account |
| `production` | Store builds (Android `.aab`, App Store iOS) with the build number bumped automatically | Publishing |

**Environment variables.** The six `EXPO_PUBLIC_FIREBASE_*` values from `.env` must also be set in the EAS environment the profile uses (`preview` or `production`), because `.env` isn't uploaded with the build. Without them the build opens to "TripPal isn't set up yet".

**First build.** Link the project to your Expo account once (this adds `extra.eas.projectId` to `app.json`), then build:

```bash
npx eas-cli@latest init
```

```bash
npx eas-cli@latest build --profile preview --platform android
```

The first build asks for an Android package name and iOS bundle identifier (for example `com.yourteam.trippal`) and saves them in `app.json`. iOS device builds also need an Apple Developer account; `preview-simulator` doesn't.

### Demo mode

**Settings → Load Demo Trip** (`services/DemoService.ts`) adds **Smoky Mountains Weekend** (invite code `DEMO26`) to the signed-in account, starting today, with 7 activities (one later today, so a reminder can fire during the demo), 4 expenses ($838.95 of a $1,500 budget, split evenly), 8 checklist items with some done, an announcement, comment threads, 3 chat messages and a ticket. You are its organizer; a sample crew (Maya, Jordan, Priya, Marcus, Sofia and Ethan) are members. They are profiles with ids starting `demo-` and have no logins. It also adds **Spring Break 2027** (code `VOTE27`), still in its planning stage with destination voting open. Loading again deletes both demo trips and rebuilds them around today's date. If another account's demo already holds a code, a fresh code is used.

To show joining: sign in with a second account on another phone (or another browser), and join with the trip's code. Changes then appear on both live.

### If something goes wrong

- **Firebase settings missing** (no `.env`, or EAS env vars not set). A "TripPal isn't set up yet" screen appears instead of a crash (`FirebaseGate` in `App.tsx`, message from `firebaseConfigError`).
- **A change the rules refuse, or a network failure.** Services turn it into a plain-language message (`services/errors.ts`); the screen shows it and keeps what was typed.
- **Anything unexpected while drawing a screen.** A "Something went wrong" screen with Try Again (`components/ErrorBoundary.tsx`), never a blank or red screen.

## Architecture (MVVM)

TripPal follows Model–View–ViewModel. Screens only draw and forward taps; view models (React context providers and hooks) hold state and turn taps into changes; models are plain TypeScript with the rules, testable without React or a network; services are the only code that talks to Firebase or the device.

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
  subgraph Backend["Firebase (services/firebase/)"]
    db[("Cloud Firestore + firestore.rules")]
    auth[("Firebase Authentication")]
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
  data --> auth
  device --> db
  device --> phone
```

A change flows one way: a screen calls a view-model function (for example `addExpense`), which validates with a model, saves through a service to Firestore, and updates state; the screen redraws. Changes made on other phones come back through `RealtimeService` (Firestore listeners), which `useLiveSync` feeds into the same view models.

### How the code is organized

| Folder | What lives there |
| --- | --- |
| `models/` | Plain data types, row mapping, and rules. Validation lives here as zod schemas (`TripForm`, `ItineraryForm`, `ExpenseForm`, `ChecklistForm`, `MessageForm`, `AuthForm`); the money math (splits, budget summary, settle-up) is `BudgetCalculator`. No React, no network. Unit tests sit next to them in `models/__tests__/`. |
| `services/` | Everything that talks to Firebase (`services/firebase/`) or the device: `TripService`, `ExpenseService`, `ChecklistService`, `CommunicationService`, `AuthService`, `CacheService`, `NetworkService`, `ShareService` (system share sheet, WhatsApp and Messages links), `NotificationService` (local reminders and alerts), `RealtimeService` (Firestore listeners for live updates), `TicketPhotoService` (photos in Firestore), `DemoService` (the sample trip). They throw typed errors with user-safe messages. |
| `context/`, `hooks/` | App state (auth, trips, itinerary, expenses, checklist, messages, network, theme) and the form hooks that tie react-hook-form to the models and services. |
| `theme/` | Design tokens (`theme.ts`): colors for light and dark, type roles, spacing, radii, motion. Read through `useTheme()`. |
| `screens/`, `components/` | Presentation only. Navigation is React Navigation (`App.tsx` → `screens/RootNavigator.tsx`). Screens are built from the shared components; none defines its own button, row, or field styles. |
| `scripts/` | `check-contrast.js` (WCAG check of the color tokens)|
| `services/firebase/` | The Firebase layer: `firebase.ts` (config from `.env`), `Store.ts` (the small read/write/listen interface services use), `firestoreStore.ts` (it, on Firestore), `authPort.ts` and `authBackend.ts` (Firebase Auth), `support.ts` (signed-in user, collection names, membership checks, deleting a trip with everything on it), `testing/` (in-memory versions for Jest). `supabase/` is an older server's SQL, kept for history and unused. |

Forms use react-hook-form, with the rules themselves written in zod under `models/` so they can be tested without React.

## Itinerary

The Itinerary tab is the trip day by day, from the start date to the end date, hung on the Route (the dotted line from the app icon). Today is marked, and the Route is drawn lighter for days still ahead.

- **Time order.** A new or retimed activity slots in before the first one that starts later; the order people set by hand is otherwise kept. Home's Next stop skips activities that have already started.
- **Plan together.** Any member can add an activity (title, day, optional time, place and notes), edit it, or reorder a day with **Edit** and the arrows. Screen-reader users get Move earlier / Move later on every activity at any time. Only whoever added an activity, or an organizer, can delete it.
- **Talk about it.** The bubble on each activity shows how many comments it has and opens its thread (see Announcements and comments).
- **Validation.** Syntactic: a title (up to 100 characters), a real date, a time like 9:30 pm, and length limits on place and notes. Semantic: the day must fall within the trip's dates (checked again in `TripService`), and trip dates can't later be shortened around a planned activity.
- **Reminders** go off 30 minutes before activities with a start time (see Reminders).

## Budget and settle-up

The Budget tab shows what the active trip has spent against its budget (with how much is left, or how far over it is), who owes whom, and every expense.

- **Expenses.** Description, amount, category, who paid, and how it's split: **evenly** among the people you pick, or **by shares** (a couple takes 2). Each person's amount previews as you type, and the sheet warns before an expense takes the trip over budget.
- **Exact money.** Amounts are integer cents. A split always adds up to exactly the expense; leftover cents go to the largest remainders, ties in roster order (`BudgetCalculator.splitByShare`).
- **Settle-up in the fewest payments.** Each person's balance is what they paid minus what they owe. People can always settle in one fewer payment than there are people with a balance, and every group within them whose balances cancel out saves one more. `BudgetCalculator.settleUp` searches for the largest number of such groups exactly (fine for groups up to 15 people; larger groups fall back to pairing the largest debtor with the largest creditor), then settles each group. The tests include a case where the simple pairing needs 4 payments and TripPal needs 3.
- **Mark as paid.** Tapping a suggested payment (if you're the person being paid, or an organizer) records it in the `settlements` collection. Recorded payments are added to the balances, so the remaining settle-up shrinks to zero; either person or an organizer can undo one.
- **Who can change what.** You log what you paid; an organizer can log an expense for anyone. Only whoever paid, or an organizer, can edit or delete it. The app hides editing from everyone else, and `firestore.rules` enforces the same rule on the server.
- **Validation.** Syntactic: description required and under 80 characters, an amount like `42.50`, whole-number shares from 0 to 99. Semantic: more than $0 and at most $1,000,000, the payer and everyone in the split are on the trip, and at least one person shares the cost. `ExpenseService` checks the split again before saving.

## Checklist

The Checklist tab is one shared list per trip, in three groups: **Packing**, **To-Do** and **Bookings**. A header card shows progress ("5 of 12 done"), and each group shows its own count.

- **Everyone sees the same list.** Items live in Firestore, so any member can add an item, tick it off, rename it, move it to another group, assign it to a member, or reopen it, and every phone on the trip updates live. Pull down to refresh. Open items sit above finished ones.
- **Who did it.** A finished item says "Done by Alex". `ChecklistService` records who ticked it and when, from the signed-in account, never from what the screen sends.
- **Who can delete.** The member who added an item, or a trip organizer, like the itinerary. The app only offers Delete to them.
- **Ticking is instant.** The check appears straight away and is put back, with a message, if it can't be saved.
- **Quick add.** The box under the progress card adds items fast: pick Packing, To-Do or Bookings once, then type an item and press return, again and again (the keyboard stays up). Pasting a list adds one item per line, with bullets, numbers and checkboxes stripped and repeats skipped, up to 25 at a time. If one can't be saved, what wasn't added stays in the box.
- **Validation.** Syntactic: a name is required and at most 100 characters, and the group is one of the three. Semantic: the assignee must be a member of the trip (an item assigned to someone who later leaves shows as assigned to "a former member" and can still be ticked or reassigned). `ChecklistService` checks the same rules again before saving.

## Tickets

The Tickets tab holds the active trip's tickets and bookings (flights, trains and buses, attractions, shows), coming ones first.

- **One ticket** shows its confirmation code in large type, then who it is for, where, the seat or gate, and notes. Tickets already opened show at once from the phone's saved copy.
- **Who can see and change them.** Everyone on the trip sees every ticket, including its code. Any member adds one; whoever added it, or an organizer, can edit or delete it.
- **Validation.** Syntactic: a name under 80 characters, a real date and time, a code made of letters, numbers, spaces and `- . _ / #`. Semantic: the date is within a week of the trip, and the holder is on the trip. `TicketService` checks both again.
- **Samples.** While a trip has no tickets, four made-up ones (codes starting `DEMO`) show how the tab looks. They are never saved (`models/SampleTickets.ts`).
- **Photo.** One picture per ticket (JPEG, PNG, WebP or HEIC, up to 5 MB), chosen from the phone or taken with the camera. Tapping it fills the screen on white for scanning. Pictures are shrunk to at most 1200 px on the long side and under 700 KB (`PhotoPickerService`, with `expo-image-manipulator`) and saved in Firestore, one document per photo in `ticket_photos`, so everyone on the trip sees them. Firebase Storage isn't used because it needs the paid Blaze plan. Whoever added the ticket, or an organizer, can add or remove a photo.
- **Photo copies.** Once a photo has been shown, the app keeps a copy on the phone so it opens without downloading again (`services/TicketPhotoFiles.ts`, not on the web). Copies are removed on sign-out and when leaving a trip.
- PDF files and wallet passes aren't supported.

## First run

A four-step intro (`screens/WelcomeScreen.tsx`) opens the first time the app is launched on a phone, before signing in: plan the trip together, invite with a code, how friends join (typing the code or opening the link), and a last step that maps each part of the FBLA prompt to the tab that answers it. **Skip** or **Get Started** goes to sign-in, and it isn't shown again on that phone. **Settings → How TripPal Works** replays it.

## Organizer tools

**Trip Settings** (from the bottom of Home, or Settings → Current Trip) shows the trip's details and members.

- **Edit the trip** (organizers). Name, destination, dates and budget, with the same rules as creating a trip, plus two more: a trip that has already started keeps its start date (only a *new* start date can't be in the past), and the dates must still cover every planned activity. `TripService` checks the second rule too.
- **Manage members** (organizers). Tap someone to **Make Organizer** or **Remove from Trip**. Removing someone gives the trip a new invite code, so theirs stops working (`TripService`). Screen-reader users get both as actions on the row.
- **Leave the trip** (anyone). Every trip keeps at least one organizer, so the last organizer is told to make someone else organizer first, or delete the trip.
- **Delete the trip** (organizers). Removes it for everyone, along with its itinerary, expenses, checklist and messages.
- **Confirmation and safety.** Every one of these asks first and says what will happen. They need a connection. Leaving or deleting also clears that trip's saved data from the phone. Expenses involving someone who leaves stay in the budget under their name, marked "(left)", and can still be renamed or marked as paid (the trip keeps their id in `former_ids`). A deleted account shows as "Former member".

## Announcements and comments

Two lightweight ways for the group to talk, both stored per trip in Firestore.

- **Announcements.** Organizers post updates for everyone (meeting times, changes, reminders). Home shows the latest one; **Announcements** lists them all, newest first, with the composer at the bottom for organizers. Members read them.
- **Comments on activities.** Every itinerary activity has a comment thread. The bubble button on each activity on the Itinerary shows how many comments it has and opens the thread; any member can comment.
- **Who can delete.** An announcement: any organizer. A comment: whoever wrote it, or an organizer. Nothing is ever edited: post a correction instead. The app only shows Delete to people allowed to use it, and `firestore.rules` enforces the same rules on the server.
- **Validation.** Syntactic: some text, at most 500 characters (line endings tidied and runs of blank lines collapsed first). Semantic: only an organizer can post an announcement, and a comment's activity must still exist. `CommunicationService` checks the length again and takes a comment's trip from its activity, and the rules only accept a comment on a trip you are on.
- **Saved copy.** The latest messages are kept in the phone's saved copy, so they show at once on opening; posting needs a connection.

## Group chat

One conversation per trip, opened from the **Trip chat** tile on Home, which counts unread messages. Any member sends; a message can be tagged to an itinerary activity. Whoever wrote a message, or an organizer, can delete it; nothing is edited. New messages appear live on every phone (`services/ChatService.ts`, `context/ChatContext.tsx`).

## Sharing and invite links

- **Invite by link.** Every invite carries a link, `trippal://join/CODE`, along with the code itself. Opening the link opens TripPal's **Join Trip** sheet with the code filled in; the person still taps **Join Trip** to join. If nobody is signed in yet, the sign-in screen says there's an invite waiting and the Join sheet opens right after signing in or creating an account. A link for a trip you're already on offers **Open Trip** instead. Malformed links are ignored (`utils/inviteLink.ts`).
- **Straight to the app.** Home's Invite Friends card has **Share Invite Code** (the system share sheet) plus **WhatsApp** and **Text** buttons that open those apps with the invite ready to send.
- **When the app isn't there.** TripPal tries the app first and then a web link that opens the app or its website (`wa.me`), so a missing WhatsApp never dead-ends. A device that can't send texts (an iPad, a simulator) gets a message pointing to the share sheet instead. No URL schemes need declaring, because the app never asks `canOpenURL`.
- **Trying a link while developing.** `trippal://` links need a development or preview build (the scheme is set in `app.json`). In Expo Go, use the Expo form of the link instead, replacing the address with the one `npx expo start` prints:

  ```bash
  npx uri-scheme open "exp://192.168.1.5:8081/--/join/K7M9PQ" --android
  ```

  With a build installed, `npx uri-scheme open "trippal://join/K7M9PQ" --ios` (or `--android`) opens it directly.

## Design system & accessibility

The full design plan, UX audit, user journey, and rationale are in [docs/design-system.md](design-system.md). In short:

- **Look and feel.** Familiar iOS patterns that also work on Android: a bottom tab bar with icons, native large-title headers on iOS (a standard top bar on Android), grouped lists, native sheets for forms and the trip switcher, and system confirmations (action sheets on iOS, dialogs on Android) for destructive actions. Midnight & Sunset palette: navy carries the identity (icon, trip hero card) and sunset orange is used only for things you can tap, selection, and the Route.
- **Signature element: the Route.** A dotted sunset-orange line with round stops. It links each day's activities on the Itinerary, shows trip progress on Home, and appears as the trail of dots leading to the pin in the app icon, splash screen, and empty states.
- **Tokens.** Everything visual comes from `theme/theme.ts`. Colors follow the system light or dark setting by default; Settings → Appearance can pin the app to Light or Dark instead. When the system asks for more contrast (Increase Contrast on iOS, High contrast text on Android), secondary text and separators get stronger.
- **Icons.** Ionicons from `@expo/vector-icons`, through `components/Icon.tsx`. No Apple logos, trademarks, or SF Symbols artwork. The app icon is the team's own artwork (`assets/TripPalNewLogoLight.png` and `TripPalNewLogoDark.png`); rebuild every icon size from it with `python scripts/make-icons.py`.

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

What one person changes appears on everyone else's phone within a second or two, without refreshing. `services/RealtimeService.ts` opens a Firestore listener (`onSnapshot`) for each of the open trip's collections, and `hooks/useLiveSync.ts` passes each added, changed or removed document to the Trip, Itinerary, Expense, Checklist, Communication and Chat view models. Trip and member changes share one listener, because membership is stored on the trip document. Two details:

- A listener's first answer is the data already loaded, so it is skipped.
- A phone's own writes are skipped too (`metadata.hasPendingWrites` in `firestoreStore.ts`), because the screen has already added them; without this, new rows showed twice.

If you are removed from a trip, it disappears from your Home live.

## Reminders

Local notifications, scheduled by the phone itself (`services/NotificationService.ts`, rules in `models/ReminderModel.ts`):

- **Activity reminders.** 30 minutes before every activity on the open trip that has a start time. They're rescheduled automatically when an activity is added, retimed, renamed, moved or deleted, including by someone else (live updates), and cleared when you leave or delete the trip, sign out, or turn them off. At most 20 per trip are kept scheduled (iOS allows 64 pending notifications per app).
- **New-expense alerts.** When someone else on the trip logs an expense while TripPal is open or running: "Sam paid $42.50 for Dinner." Your own expenses never alert you.
- **Settings → Reminders** has a switch for each. Both start on, but nothing appears until the phone grants permission: TripPal asks the first time you save an activity with a start time (or turn a switch on, or tap **Allow Notifications**). If notifications are off for TripPal in the phone's settings, the screen says so and links there.
- **Where they work.** On phones: Expo Go, development, preview and store builds (they are local notifications; Expo Go only lost remote push on Android). The web doesn't support them, so there the switches are disabled with an explanation. Reminders for a trip are refreshed whenever that trip is open. Alerts while the app is fully closed would need server push notifications, which TripPal doesn't use.

## Offline behavior

TripPal needs a connection to load fresh data and to save changes. Each screen first shows its saved copy from the phone (`services/CacheService.ts`), then the live data from Firestore. Ticket photos already opened load from the phone's copy. `services/NetworkService.ts` watches the connection with `expo-network` (on the web, the browser's online and offline events). With no connection, screens show "You're offline. Showing what's saved on this phone." (`components/OfflineBanner.tsx`), and every save is refused at once with a plain message, keeping what was typed: the screens check first, and `firestoreStore.write` checks again so nothing waits on Firestore, which would otherwise hold a save until the connection returns. When the connection comes back, screens reload and the live listeners reconnect. Signing out clears that person's saved copies from the phone; their trips stay in Firestore for the next sign-in. Deleting an account removes that person, and the trips only they were on.

## Firestore collections

Flat collections, defined in `services/firebase/support.ts` (`C`). Every document except profiles, trips and invites carries a `trip_id`. Ids are random UUIDs. Field names are snake_case so the models didn't change in the move from SQLite. Dates are `YYYY-MM-DD` strings, times `HH:MM`, timestamps ISO strings, money integer cents. There are no composite indexes: services sort on the phone. Deleting a trip deletes everything on it, children first (`deleteTripCascade`).

| Collection | Holds | Notes |
| --- | --- | --- |
| `profiles` | display name (1 to 50 characters) | Document id is the Firebase Auth user id; what other members see. Demo crew ids start with `demo-`. |
| `trips` | name (3 to 50), destination, dates, budget, invite code, stage, `member_ids`, `organizer_ids`, `former_ids` | Membership lives on the trip, so one read answers "may this person do this". A trip always keeps one organizer. |
| `invites` | `trip_id` | Document id is the 6-character code (A to Z, 0 to 9). Looked up by exact code; can't be listed. |
| `itinerary_items` | day, title, time, location, notes, `sort_order`, `created_by` | Day within the trip. |
| `expenses` | payer, description, amount, category, `splits`, `shares` | Amount 1 cent to $1,000,000. |
| `settlements` | from, to, amount | The two people differ. |
| `checklist_items` | title, category, assignee, done, completed by and at | |
| `trip_announcements`, `activity_comments`, `trip_messages` | body (1 to 500), author, time | Comments belong to an activity; chat can mention one. |
| `tickets` | title, kind, day, time, location, confirmation code, seat, notes, holder, `photo_path` | |
| `ticket_photos` | the shrunk photo as base64 text, its type, `created_by` | A Firestore document holds at most 1 MiB, so photos stay under 700 KB. |
| `trip_ideas`, `idea_votes` | suggested destinations; one vote per person per trip (id `<trip>_<voter>`) | Destination voting while a trip is in its ideas or voting stage. |

### Security rules

`firestore.rules` is the real enforcement: Firebase checks it on its servers for every read and write, whatever the app sends. The services check the same rules first so people get a friendly message instead of a refusal. `firestoreServices.test.ts` covers the service checks.

- Signed-in people only. You only see trips whose `member_ids` include you, and only that trip's documents. Only an organizer can edit or delete a trip, post announcements, promote or remove members.
- Joining: anyone with the exact invite code may add themselves, and only themselves. Leaving: you may remove only yourself. A trip can never be left without an organizer.
- Any member can plan the itinerary, add checklist items, tickets, ideas, comments and chat messages, always as themselves. Whoever added something, or an organizer, can delete it (tickets: edit too).
- An expense can be added or changed by whoever paid, or an organizer. The services also check that the payer and everyone in the split are on the trip and that the split adds up. Editing only the wording of an old expense still works after someone in it has left.
- A payment can be recorded by the person paid or an organizer; either person or an organizer can undo it. People who left a trip can still be settled with while they appear in its money.
- Trip dates can't be changed to leave an activity outside them. A ticket may be up to 7 days outside the trip.
- Removing someone else from a trip changes the invite code, so a shared code can't bring them back. Leaving yourself doesn't.
- Deleting an account needs a sign-in within the last few minutes, and is refused while you are the only organizer of a trip that has other members.
- A photo must be an image, under 1,000,000 characters, added by the signed-in person.

Firebase also encrypts the data in transit and at rest. TripPal holds no payment details or other sensitive data.

## Credits and licenses

TripPal's own code and artwork are by the TripPal team. Everything else it uses is listed here.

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
| [Firebase JS SDK](https://firebase.google.com/docs/web/setup) (`firebase`: Auth, Firestore) | 13.4 | Apache-2.0 |
| [expo-image-manipulator](https://docs.expo.dev/versions/latest/sdk/imagemanipulator/) | 58.0 | MIT |
| [expo-network](https://docs.expo.dev/versions/latest/sdk/network/) | 58.0 | MIT |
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

- **App icon, splash and in-app mark.** The TripPal logo (`assets/TripPalNewLogoLight.png` and `TripPalNewLogoDark.png`); every icon size was generated from it.
- **Interface icons.** [Ionicons](https://ionic.io/ionicons) by Ionic, MIT license, through `@expo/vector-icons`.
- **WhatsApp logo.** The Ionicons `logo-whatsapp` glyph labels the share button only. WhatsApp is a trademark of WhatsApp LLC; TripPal isn't affiliated with or endorsed by it.
- **Fonts.** Bricolage Grotesque (SIL Open Font License 1.1) for titles and numerals, via `@expo-google-fonts/bricolage-grotesque`; body text uses the phone's system font.
- **Backend.** [Cloud Firestore](https://firebase.google.com/docs/firestore) and [Firebase Authentication](https://firebase.google.com/docs/auth) by Google, through the Firebase JS SDK (Apache-2.0); Firebase is a trademark of Google LLC.

### Sources

- FBLA, *Mobile Application Development* 2026–2027 guidelines and rating sheet ([event page](https://www.fbla.org/competitive-events/mobile-application-development/)). Referenced, not reproduced.
- Apple [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/) and Google [Material Design](https://m3.material.io) for platform conventions, and W3C [WCAG 2.2](https://www.w3.org/TR/WCAG22/) for contrast and accessibility (see [docs/design-system.md](design-system.md)).
- [Expo](https://docs.expo.dev) and [React Navigation](https://reactnavigation.org/docs/getting-started) documentation for the APIs used.

## Before submitting

- **Remove the vendored design-review skill.** `.claude/skills/apple-design/` (and `skills-lock.json`) is a third-party Claude Code skill containing summaries of Apple's Human Interface Guidelines. It was a development aid for the design review, isn't part of the app, and its content isn't ours to redistribute. Delete it from the copy of the repository you submit, or check its license first. It is flagged here and left in place for now.
- **LICENSE.** Make sure `LICENSE` names the team, not the Expo template.
- **Secrets.** None: the Firebase web config isn't secret (the rules decide access). `.env` is git-ignored; judges building the app need their own copy or the EAS env vars.
- **Test data.** Delete the test accounts and demo data in the Firebase console (see the notes in `docs/current-work.md`).
