# Rating sheet self-assessment

Our own scoring of TripPal against the 2026–2027 Mobile Application Development rating sheet (official guidelines summarized in `docs/references/fbla-mad-2026-27.md`). Re-scored **Dec 6, 2026**. Delivery (organization, confidence, Q&A) and protocols are left out until we rehearse, so this covers the 70 app-and-documentation points only. Honest rather than hopeful: a score that depends on something not yet tried on a real phone says so.

## Scores (70 points)

| Rating sheet item | Max | Score | Why, and what would raise it |
| --- | --- | --- | --- |
| Planning process | 10 | 10 | Agile iterations, user stories, MVP first, acceptance criteria, Gantt timeline, lo-fi wireframes, personas and journey, traceability matrix ([[requirements-map]]); deck slides 4–5 show them with industry terms. |
| Classes, modules, components | 5 | 5 | Eight folders, one job each; typed models, one service per area, shared components on tokens (slide 7). |
| Mobile architectural pattern | 5 | 5 | MVVM with a diagram and a step-by-step data flow (slide 6). |
| Innovation and creativity | 5 | 5 | Group voting on the destination, fewest-payments settle-up, paste-a-list quick add. Show voting live. |
| UX: journey, rationale, accessibility | 5 | 4 | Personas, journey, rationale, accessibility built in (slides 15–16). Missing: results from real usability sessions ([[usability-test-plan]]) and a screen-reader pass on a phone. |
| Intuitive, clear instructions | 5 | 5 | Four-step intro whose last step maps every prompt part to its tab, replayable from Settings; empty states and field hints. |
| Icons and graphics | 5 | 5 | Team logo, Ionicons, one orange-and-navy palette in the app and the deck. |
| Input validation (syntactic and semantic) | 5 | 5 | Both kinds in tested zod models, checked again in services (slide 13). Retake the two mockup screens from the live app. |
| Addresses all parts of the prompt | 10 | 10 | Every prompt part has a feature, explained in the intro, README and slides 2, 8–12. Two accounts now share one trip live on Firebase (web test, Dec 6). |
| Social media | 5 | 4 | WhatsApp and Messages open directly with the invite filled in (X sharing removed Dec 6). Not yet tried on a real phone. |
| Data handling and storage | 5 | 5 | Members-only trips, role checks, integer cents, double validation, cache cleared on sign-out (slide 14). Now on Firebase: Auth for sign-in, `firestore.rules` deployed and enforce membership on the server, live sync (slides 6, 14). Still to try on two real phones. |
| Documentation and copyright | 5 | 5 | README, credits and licenses, trademark note, sources (slide 17). Firebase SDK and docs credited (README, technical reference, slide 18). |
| **Total** | **70** | **68** | |

## Still open (only people can do these)

1. **Firebase:** rules deployed and two-account web test passed; still try two real phones in Expo Go and set EAS env vars.
2. **Usability sessions:** three people, five tasks each ([[usability-test-plan]]); write the results and one change made.
3. **Real-phone checks:** WhatsApp and Messages sharing, reminders, VoiceOver or TalkBack.
4. **Validation shots:** retake the expense and activity error screens from the live app.
5. **Delivery (40 points, not scored yet):** timed rehearsals out loud; log each in [[rehearsal-log]]. Script runs about 6:34.
