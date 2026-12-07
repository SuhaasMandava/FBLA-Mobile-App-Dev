<p align="center">
  <img src="assets/icon.png" alt="TripPal app icon: a map pin with a dotted route" width="120">
</p>

<h1 align="center">TripPal</h1>

<p align="center"><strong>Plan the trip together. Split the cost fairly. Keep everyone on the same page.</strong></p>

<p align="center">
  A group trip planner for iPhone and Android<br>
  FBLA Mobile Application Development 2026–2027 · Topic: <em>"Together We Go: Group Trip Planner"</em>
</p>

---

## The problem

Planning a trip with friends usually means a group chat nobody can scroll back through, a spreadsheet one person maintains, and a payment app for settling up afterwards. Plans get lost, money gets awkward, and someone always asks "wait, what time are we leaving?"

## Our solution

**TripPal puts the whole trip in one app.** One person creates the trip and shares a 6-character invite code. Everyone who joins is on the same trip, with the same itinerary, budget, checklist, tickets, announcements and group chat. Everything is saved on the phone itself, so the app opens instantly with no sign-up wait and no connection. Several people can have accounts on one shared phone, for example a group planning together around one device.

### The Trip Hub (home screen)

Everything about the trip at a glance: a boarding-pass style card with the countdown, the next stop, budget and checklist progress, the latest announcement, and what is coming up. Scrolling down shows the invite code, sharing and the crew.

<p align="center">
  <img src="docs/screenshots/home.png" alt="Trip ticket for Gatlinburg showing Day 1 of 4, next stop, budget and checklist tiles" width="230">
  <img src="docs/screenshots/home-details.png" alt="Announcement from the organizer and the Coming Up list" width="230">
  <img src="docs/screenshots/home-invite.png" alt="Invite code DEMO26 with Share, WhatsApp and Text buttons, and the crew list" width="230">
</p>

### The Itinerary

The trip day by day. Today is marked, the dotted Route line connects each day's stops, and the speech bubble on each activity shows how many comments the group has left on it. Anyone on the trip can add or edit activities.

<p align="center">
  <img src="docs/screenshots/itinerary.png" alt="Itinerary showing Day 1 (today) with check-in and dinner, then Day 2 and Day 3" width="230">
  <img src="docs/screenshots/itinerary-later.png" alt="Itinerary showing Days 2 to 4 with comment counts on activities" width="230">
</p>

### Budget and settle-up

How much the group has spent against its budget, who owes whom (in the fewest payments possible), and every expense with who paid and how it was split. The Trip Summary at the end wraps up the money and the trip.

<p align="center">
  <img src="docs/screenshots/budget.png" alt="Budget: $838.95 spent of $1,500, $661.05 left, and a single settle-up payment" width="230">
  <img src="docs/screenshots/budget-expenses.png" alt="Trip Summary link and the list of four expenses with who paid" width="230">
</p>

### The shared checklist

One list for the whole group, split into Packing, To-Do and Bookings. Items can be assigned to someone, and finished items show who did them. The quick-add box adds items fast, and pasting a list adds one item per line.

<p align="center">
  <img src="docs/screenshots/checklist.png" alt="Trip checklist at 4 of 8 done with the quick-add box" width="230">
  <img src="docs/screenshots/checklist-items.png" alt="Packing, To-Do and Bookings groups with assignees and who completed each item" width="230">
</p>

### Settings, light mode and dark mode

Settings holds your profile and name, the current trip, reminder switches, and appearance. TripPal follows the phone's light or dark setting by default, and you can pin it to Light or Dark. The same screen is shown below in both. Account controls (sign out and permanently delete your account) are at the bottom.

<p align="center">
  <img src="docs/screenshots/settings.png" alt="Settings top: profile, your name, current trip, reminders" width="230">
  <img src="docs/screenshots/settings-dark.png" alt="Settings in dark mode: appearance options, about, sign out, delete account" width="230">
  <img src="docs/screenshots/settings-light.png" alt="The same Settings screen in light mode" width="230">
</p>

## What you can do with it

| Need | How TripPal helps |
| --- | --- |
| **Get everyone on the trip** | Create a trip and share the invite code (or a link) straight to WhatsApp or Messages. Anyone with the code joins with one tap. |
| **Plan the days** | A shared day-by-day itinerary. Anyone can add, edit or reorder activities. Each activity has its own comment thread. |
| **Never miss a plan** | Reminders arrive 30 minutes before every activity that has a start time. |
| **Stay in touch** | A group chat for each trip, where a message can be tagged to an activity. Every activity has comments, and organizers post announcements shown on the home screen. |
| **Keep tickets handy** | Flights, park passes and shows in one Tickets tab, soonest first, with the confirmation code large enough to show at the gate. Add a photo of a boarding pass or QR code and show it full screen. Everyone on the trip sees the tickets and photos, and a ticket already opened shows at once from the phone's saved copy. |
| **Handle the money** | Log expenses and split them evenly or by shares. See what is left of the budget and who owes whom, in the fewest possible payments. Mark payments as paid until everyone is square, even with someone who has since left the trip. |
| **Stay organized** | One shared checklist for packing, to-dos and bookings, with assignees and progress. Paste a whole list to add it in one go. |
| **Manage the group** | Organizers can edit the trip, promote members, remove members, or delete the trip. Anyone can leave. |
| **Look back** | A Trip Summary shows spending versus budget, who paid what, and what got done. |

Everything works in light and dark mode and needs no internet connection at all.

## How it answers the FBLA topic

The 2026–2027 topic asks for an app that helps a group organize and manage a shared trip from planning through completion.

| The topic asks for | TripPal |
| --- | --- |
| Multiple users | Accounts, invite codes (and links in an installed build), organizer and member roles |
| Collaboration | Shared itinerary and checklist for everyone on the trip |
| Communication | Group chat, announcements and comment threads on every activity |
| Scheduling | Day-by-day itinerary, "Coming Up", activity reminders |
| Budgeting | Budget, split expenses in exact cents, minimal settle-up |
| Organization | Shared checklist with assignees and progress; tickets and confirmation codes in one place |
| Trip management | Trip Settings for organizers; switch between trips |
| Planning through completion | Trip progress ("Day 2 of 4"), settle-up, then the Trip Summary |
| Social media | Share invites straight to WhatsApp and Messages, or any app through the share sheet |

The detailed map from the rating sheet to screens and code is in [docs/planning/requirements-map.md](docs/planning/requirements-map.md).

## Designed for everyone

- **Familiar and clear.** Bottom tabs, large titles and native sheets that feel at home on both iPhone and Android. A navy and sunset-orange look, with a dotted "Route" line as the signature element.
- **Accessible.** Text scales with the phone's size setting, colors meet WCAG AA contrast in light and dark, every control is at least 44 × 44 points and labeled for screen readers, and nothing relies on color alone. Animations stop when Reduce Motion is on.
- **Forgiving.** Every form explains its mistakes in plain words, destructive actions ask first, and the app never needs a connection, so there is no blank or red error screen from a dropped signal.
- **Private by design.** Your data never leaves your phone. Inside the app, you can only see trips you belong to, and only an organizer can change trip details.

Details: [design system and UX audit](docs/design-system.md) · [user journey and accessibility](docs/user-journey-and-accessibility.md).

## Built and tested with care

| | |
| --- | --- |
| **Technology** | React Native with Expo (one TypeScript codebase for iOS and Android), Firebase (Cloud Firestore for shared trip data with live sync, Firebase Authentication for email sign-in, security rules in `firestore.rules`), plus a per-user offline copy on the phone |
| **Structure** | MVVM: screens only draw, view models hold state, models hold the rules, services talk to the on-phone database |
| **Money** | Stored as whole cents, so splits always add up exactly |
| **Automated checks** | unit tests (money, validation, dates, links) and database tests that run the real schema and check the access rules as several different accounts, plus a color-contrast check |
| **Planning evidence** | [Timeline](docs/planning/timeline.md) · [wireframes](docs/planning/wireframes.md) · [rating-sheet self-assessment](docs/planning/self-assessment.md) · [usability test plan](docs/planning/usability-test-plan.md) |

## Try it

1. Install the dependencies, then copy `.env.example` to `.env` and fill in the Firebase project's web settings ([Getting started](docs/technical-reference.md#getting-started) says where to find them):

   ```bash
   npm install
   ```

2. Start the app and scan the QR code with Expo Go (iPhone or Android). Add `--offline` to start faster on a slow connection:

   ```bash
   npx expo start --offline
   ```

3. Create an account on the phone, then open **Settings → Load Demo Trip** to see a fully loaded trip (**Smoky Mountains Weekend**, invite code `DEMO26`). Details are in the [technical reference](docs/technical-reference.md#demo-mode).

Reminders work in Expo Go. `trippal://` invite links need an installed build instead of Expo Go; see [Building a preview](docs/technical-reference.md#building-a-preview-eas).

## Where to read more

| Document | What it covers |
| --- | --- |
| [Technical reference](docs/technical-reference.md) | Setup, builds, architecture, every database table and access rule, credits and licenses |
| [Requirements map](docs/planning/requirements-map.md) | The FBLA prompt and rating sheet, item by item, mapped to the app |
| [Design system](docs/design-system.md) | Colors, type, components and the UX audit |
| [Demo script](docs/presentation/demo-script.md) | The timed presentation run |
| [Known limits](docs/presentation/known-limits.md) | What TripPal deliberately does not do |

## Credits

TripPal's code and artwork (including the app icon) are by the TripPal team. It builds on open-source software: Expo, React Native, React Navigation, react-hook-form, Zod and Ionicons (all MIT), the Firebase JS SDK (Apache-2.0), and the Bricolage Grotesque typeface (SIL Open Font License). The WhatsApp name and logo are trademarks of WhatsApp LLC; TripPal is not affiliated with it. No stock photos are used. The full list with versions and licenses is in the [technical reference](docs/technical-reference.md#credits-and-licenses).

Event guidelines: [FBLA Mobile Application Development](https://www.fbla.org/competitive-events/mobile-application-development/). See [LICENSE](LICENSE) for the project license.
