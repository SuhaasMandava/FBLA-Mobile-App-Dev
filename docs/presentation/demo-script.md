---
tags: [trippal, presentation]
created: 2026-10-25
updated: 2026-12-02
---
# Demo script (7 minutes)

Timed run for the live demo, on **one phone** (the app stores everything on the device; there is no sync between phones). Related: [[qa-cheatsheet]], [[backup-plan]], [[human-todo]] (section E), [[current-work]].

Setup (3 min allowed before): signed in as the organizer account, Settings → Load Demo Trip pressed (rebuilds "Smoky Mountains Weekend" around today), one ticket with a photo added, a second account already created (name "Sam") for the Join beat, notifications on, phone charged. No QR codes or links for judges to open.

| Time | Beat | Show | Say |
| --- | --- | --- | --- |
| 0:00 | Why | Home | Group trips live across chats, spreadsheets and payment apps. TripPal is one place, and it all lives on the phone. |
| 0:30 | Join | Sign out, sign in as Sam, Join with Code `DEMO26`; Sam appears in the crew | Public posts never carry the code. Everyone planning around one phone shares one trip. (Links don't open Expo Go.) |
| 1:30 | Plan | Add an activity; comment on it; post in Trip Chat tagged to it | Reminder 30 min before. |
| 3:00 | Money | Log a split-by-shares expense | Integer cents, validation ($0 / blank name refused). |
| 4:00 | Settle up | Budget → tap a payment → Mark as paid; balances shrink; open Trip Summary | Balances reach zero; recap of spend, who paid what. |
| 5:00 | Organize | Paste a packing list; tick an item | "Done by <name>". |
| 5:30 | Tickets | Tickets tab → open a flight, show the code and its photo full screen | Needs no signal. |
| 5:45 | Manage | Trip Settings: Make Organizer, last organizer can't leave | Rules enforced in the app's services and tested. |
| 6:15 | Reliability | Airplane mode on; dark mode; large text | Nothing changes: no server to lose. |
| 6:45 | Under the hood | MVVM diagram slide | Local SQLite, access rules in services, unit and database tests, `npm test`. |

## If running long (cut in this order)
1. Manage (0:30). 2. Reliability dark mode / large text. 3. Trim Join to one sentence.

## Rehearsal log
Record each timed run in [[rehearsal-log]] (create it when the first run happens).
