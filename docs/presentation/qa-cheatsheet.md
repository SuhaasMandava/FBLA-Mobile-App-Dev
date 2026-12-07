---
tags: [trippal, presentation, qa]
created: 2026-10-25
---
# Q&A cheat sheet (3 minutes)

Short, honest answers. Details live in the linked notes. Related: [[demo-script]], [[decisions]], [[architecture]], [[known-limits]].

- **Why Expo / React Native / SQLite?** One TypeScript codebase for iOS and Android; SQLite (`expo-sqlite`) keeps all data on the phone, so the app starts fast, needs no server or internet, and has nothing to host or pay for ([[decisions]]). We moved off Supabase for that reason.
- **Why this architecture?** MVVM: rules (splits, validation, settle-up) are pure models testable without React or a network; providers are the view models; services are the only code touching the database or the device ([[architecture]]).
- **How is data secured?** Data never leaves the phone. Each service checks who may do what (members only, organizer-only actions, payer-only edits) before writing, and tests run those rules as several accounts. Passwords are salted hashes. The database file isn't encrypted ([[known-limits]]).
- **How does settle-up work?** Balance = paid minus owed, in integer cents. Finds the fewest payments by searching for zero-sum groups; each group of k people needs k-1 payments. "Mark as paid" records a payment that is added to the balances.
- **Why integer cents?** No floating-point drift; every split sums exactly to the total.
- **What happens offline?** Nothing changes: there is no server, so every read and write works with no signal.
- **Can friends on their own phones join?** Not now: nothing syncs between phones. Accounts and invite codes work between accounts on one phone. A server (the old Supabase version is in `supabase/`) would bring that back ([[known-limits]]).
- **Validation?** Twice: zod in the forms (syntax and meaning), and in the services plus SQLite constraints (name lengths, amount ranges, valid dates), so rules hold if a screen is bypassed.
- **Accessibility?** Screen-reader labels, 44 pt targets, large-text layouts, contrast checked in light and dark, color never the only signal.
- **What's innovative?** Fewest-payments settle-up, paste-a-list quick add, group chat tagged to activities, join links that survive sign-up (installed build).
- **Can I delete my account?** Yes, in Settings. The only organizer of a shared trip hands it over first.
- **What if someone leaves owing money?** Their share stays under their name and can be marked paid.
- **Push notifications?** Alerts and reminders are local today; real push needs a server ([[known-limits]]).
- **What did you use your sources for?** Rules and standards, not content: all code, screens and the logo are ours. FBLA guidelines and rating sheet: our requirements (each prompt part mapped to a feature, [[requirements-map]]). Apple HIG and Material Design 3: platform patterns (tab bar, sheets, delete confirmations, 44 pt targets). WCAG 2.2: contrast 4.5:1 for text and 3:1 for controls, checked by `npm run check:contrast`, and never color alone. Expo, React Navigation and Firebase docs: using each API correctly for our versions (photo shrinking, reminders, live sync, security rules). Open-source libraries are building blocks, each license checked and credited (README, technical reference).
- **Social media?** WhatsApp and Messages open directly with the invite filled in, and the share sheet covers any other app. We dropped X: a public post doesn't help a private group trip.
- **What would you do next?** Sync between phones through a server, push notifications, an encrypted database.
