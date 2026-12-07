---
tags: [trippal, presentation]
created: 2026-10-25
updated: 2026-12-02
---
# Backup plan if the venue fails

Related: [[demo-script]], [[human-todo]] (section E), [[current-work]].

The app needs no internet (all data is in SQLite on the phone), so a dead venue network cannot stop the demo. Expo Go only needs the laptop's dev server on the same network: use `npx expo start --offline` and a phone hotspot, or an installed preview build, which needs no laptop at all (practice once).

1. **Laptop or dev server won't connect:** open the installed preview build instead (EAS profile `preview`).
2. **App crash or sign-in trouble:** play the screen recording of the full 7-minute run (laptop and a phone).
3. **Phone dies:** no power at preliminaries, so charge to 100% and bring a second device with the app and the demo trip loaded.
4. **Demo trip data wrong or messy:** Settings → Load Demo Trip rebuilds it around today's date in two seconds.
5. **Signed in as the wrong account:** sign out (data stays), sign in as the organizer.

Device limit: three at most (one phone and a laptop is enough). No QR codes or links for judges.
