---
tags: [trippal, todo, manual]
created: 2026-10-25
updated: 2026-12-02
---
# Human to-do (build stage)

Only what is needed to finish building and testing the app. Presentation, demo and submission tasks are parked in [[human-todo-later]]. Context: [[current-work]], [[index]].

Since Dec 2 the app is **single-phone**: all data is SQLite on the device and nothing syncs, so every old "two-phone" test is now "two accounts on one phone". In Expo Go reminders work but `trippal://join/` links don't. Nothing below has been tried on a phone yet.

## 1. Get it running on the phone (first)
- [ ] Stop any running dev server, then `npx expo start --offline` (faster on slow wifi); scan the QR code with Expo Go (SDK 58). Report any red error text, especially from `expo-sqlite`
- [ ] Create an account; Settings → Load Demo Trip loads "Smoky Mountains Weekend" with crew Maya and Jordan
- [ ] Sign out (trips stay), sign in again: the trip is still there. Force-close and reopen: still there

## 2. Accounts, joining and roles (two accounts on one phone)
- [ ] Create trip as A; sign out; create B; Join with Code; B shows in the crew on A's next sign-in; the same code is refused the second time ("already part of this trip")
- [ ] Only the organizer can edit or delete the trip, post announcements, remove members, make organizers; B sees no such buttons
- [ ] Remove B as organizer: the invite code changes. B leaving by themselves keeps the code
- [ ] Last organizer cannot leave; Delete Account is refused for a sole organizer of a shared trip, then works after handing over
- [ ] Your Name change shows on the crew list

## 3. Features
- [ ] Itinerary: add, edit, reorder, delete, activity outside the trip dates refused; changing trip dates past an activity refused
- [ ] Budget: uneven splits ($10.01 among 3) add up; only payer or organizer edits; Mark as paid and undo; a member who left still shows by name; Trip Summary "Everyone's settled up"
- [ ] Checklist: tick shows "Done by <name>"; assign; delete rules (adder or organizer)
- [ ] Announcements (organizer only), activity comments, Trip Chat (tag an activity, long-press to delete)
- [ ] Tickets: add with a chosen photo and with the camera; open full screen; ticket 8+ days outside the trip refused; delete removes the photo; airplane mode changes nothing
- [ ] Reminders: Settings, turn on Activity reminders, allow notifications, add an activity 31 to 35 minutes ahead, lock the phone and wait
- [ ] Share to WhatsApp and Text; "app not installed" fails gracefully
- [ ] Not in Expo Go (needs an installed build): `trippal://join/CODE` links

## 4. Look on a real phone (see [[trip-hub]], [[screen-changelog]])
- [ ] Liquid Glass, transparent headers and the six-tab bar on every tab; largest text size; Reduce Motion; VoiceOver sentences ([[user-journey-and-accessibility]])
- [ ] Decide whether to keep the Bricolage Grotesque title font (`fonts` in `theme/theme.ts`) and whether to restyle the forms to match the Trip Hub

## 5. Clean-up
- [ ] Delete the Supabase project after section 1 to 3 pass (steps in [[human-todo-later]]); delete the unused `.env`
- [ ] Decide: delete the legacy `supabase/` folder, or keep it as the "what a server version looked like" for Q&A
