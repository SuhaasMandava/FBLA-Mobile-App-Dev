---
tags: [triphub, presentation]
created: 2026-10-25
---
# Known limits (say them before a judge finds them)

Taken from the weakness list in [[self-assessment]]. Answer plainly; each has a reason.

- **Reminders and alerts are local.** They fire while TripHub is installed/running on that phone; real push needs a server function.
- **Deleting an account removes the expenses it paid.** Any share that person owed on others' expenses stays in the balances and can't be marked paid, because the account is gone. (Leaving a trip is fine: that debt can still be paid off.)
- **A removed member can rejoin with the same invite code.** Rotating codes is the next fix.
- **Invite links need an installed build.** In Expo Go, friends type the code.
- **Tickets hold one picture each (up to 5 MB).** No PDF files or Apple Wallet passes, and everyone on the trip can see every code and photo.
- **Offline cache is not encrypted.** It holds trip data, never passwords; cleared on sign-out.
- **Offline writes are refused**, by design ([[decisions]]).
- **Settle-up payments are recorded, not processed.** TripHub tracks who paid whom; it never moves money.
- **`npm audit` advisories** come from upstream Expo/RN toolchain packages, not TripHub code; forcing fixes would break the SDK.
- **React Navigation, not Expo Router.** Not a rating-sheet item; switching late is risky.
- **Not yet device-tested** until [[human-todo]] sections B to D are done. Update this note when they are.
