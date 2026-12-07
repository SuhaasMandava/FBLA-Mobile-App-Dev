---
tags: [trippal, presentation]
created: 2026-10-25
---
# Known limits (say them before a judge finds them)

Taken from the weakness list in [[self-assessment]]. Answer plainly; each has a reason.

- **Nothing syncs between phones.** All data lives in a SQLite database on one phone (decided Dec 2, [[decisions]]). Accounts, invite codes and joining work between accounts on the same phone only. Uninstalling the app erases everything; there is no backup.
- **Reminders and alerts are local.** They fire while TripPal is installed/running on that phone.
- **Deleting an account removes the expenses it paid.** Any share that person owed on others' expenses stays in the balances and can't be marked paid, because the account is gone. (Leaving a trip is fine: that debt can still be paid off.)
- **Anyone who has the invite code can join.** Removing someone changes the code; someone who left on their own can still use it.
- **Invite links need an installed build.** In Expo Go, friends type the code.
- **Tickets hold one picture each (up to 5 MB).** No PDF files or Apple Wallet passes, and everyone on the trip can see every code and photo.
- **The database is not encrypted.** Anyone with the unlocked phone's files could read trips; passwords are stored as salted hashes. Fine for a trip planner with no payments.
- **Web is unsupported.** Photos can't be saved and SQLite on the web isn't set up; the app targets phones.
- **Settle-up payments are recorded, not processed.** TripPal tracks who paid whom; it never moves money.
- **`npm audit` advisories** come from upstream Expo/RN toolchain packages, not TripPal code; forcing fixes would break the SDK.
- **React Navigation, not Expo Router.** Not a rating-sheet item; switching late is risky.
- **Not yet device-tested on SQLite** until [[human-todo]] is done. Update this note when they are.
