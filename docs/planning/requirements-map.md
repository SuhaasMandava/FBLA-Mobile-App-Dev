# Requirements map

How each part of the 2026–2027 FBLA Mobile Application Development topic, **"Together We Go: Group Trip Planner"**, and each item on the event's rating sheet is met, and where to see it. This is our requirements traceability matrix: prompt part → user story → feature → code → test → slide. The topic and rating sheet are FBLA's ([event page](https://www.fbla.org/competitive-events/mobile-application-development/)); they're summarized here, not reproduced. Updated Dec 6, 2026 (storage is moving to Firebase; the storage rows name the service layer, which is where that change lives).

## User stories (the backlog we built from)

| As a… | I want to… | So that… | Feature |
| --- | --- | --- | --- |
| Organizer | create a trip and share one code | friends can join in seconds | Create Trip, invite code, join links |
| Group member | suggest places and vote | we pick a destination fairly | Idea Board and voting |
| Planner | see one day-by-day plan with reminders | nobody asks "what's next?" | Itinerary, reminders |
| Anyone who paid | log an expense and split it | everyone pays back the right amount | Budget, settle-up |
| Group member | assign packing and to-dos | nothing is forgotten or done twice | Checklist |
| Traveler | keep tickets and confirmation codes | they're ready at the gate | Tickets |
| Group member | chat and comment on plans | questions stay with the trip | Chat, comments, announcements |
| Organizer | manage members and wrap up the trip | the trip ends cleanly | Trip Settings, Trip Summary |

## The prompt

| Prompt area | Feature | Where in the app | Where in the code | Proof | Deck slide |
| --- | --- | --- | --- | --- | --- |
| Multiple users | Accounts; organizer and member roles; invite codes; join links | Sign in, Join Trip, Trip Settings | `AuthService`, `TripService`, `utils/inviteLink.ts` | `AuthForm.test.ts`, `TripForm.test.ts`, `inviteLink.test.ts` | 8 |
| Collaboration | Ideas and voting; shared itinerary and checklist | Home, Idea Board, Itinerary, Checklist | `IdeaService`, `ItineraryContext`, `ChecklistContext` | `ChecklistModel.test.ts`, service tests | 9, 10 |
| Communication | Group chat that can tag an activity; announcements; comments | Home, Trip Chat, Announcements, Comments | `ChatService`, `CommunicationService` | `ChatModel.test.ts`, `CommunicationModel.test.ts`, `MessageForm.test.ts` | 12 |
| Scheduling | Day-by-day itinerary within the trip dates, reminders | Itinerary, Home | `ItineraryModel`, `ItineraryForm`, `NotificationService` | `dates.test.ts`, `ReminderModel.test.ts` | 10 |
| Budgeting | Budget, even or by-shares splits in integer cents, fewest-payments settle-up | Budget | `BudgetCalculator`, `ExpenseForm`, `ExpenseService` | `BudgetCalculator.test.ts`, `ExpenseForm.test.ts` | 11 |
| Organization | Checklist with assignees; tickets with codes and photos | Checklist, Tickets | `ChecklistModel`, `TicketModel`, `TicketForm` | `ChecklistForm.test.ts`, `TicketForm.test.ts` | 10 |
| Trip management | Edit or delete a trip, organizers, remove members, leave, trip switcher | Trip Settings, Trip switcher | `useTripManagement`, `TripForm` | `TripModel.test.ts`, `TripForm.test.ts` | 8 |
| Planning through completion | Ideas → vote → plan → settle up → Trip Summary | Home, Budget, Trip Summary | `utils/tripProgress.ts`, `BudgetCalculator.settleUp` | `BudgetCalculator.test.ts` | 8, 9, 11 |
| Explained in the app | First-run intro, step 4 maps each prompt part to its tab; Settings → How TripPal Works replays it | Intro | `screens/WelcomeScreen.tsx` | Manual check | 8 |

## The rating sheet

| Rating sheet item | How TripPal meets it | Evidence | Deck slide |
| --- | --- | --- | --- |
| Planning process | Agile iterations, user stories, MVP first, acceptance criteria (definition of done), Gantt timeline, lo-fi wireframes, personas and journey, this matrix | [timeline.md](timeline.md), [wireframes.md](wireframes.md), this file | 4, 5 |
| Classes, modules, components | Typed models, one service per area, shared component library on design tokens | `models/`, `services/`, `components/` | 7 |
| Mobile architectural pattern | MVVM: screens (View), contexts and hooks (ViewModel), models, services | README → Architecture | 6 |
| Innovation and creativity | Group voting on the destination, fewest-payments settle-up, paste-a-list quick add, code-free share posts | Demo | 9, 11 |
| UX: journey, rationale, accessibility | Personas, journey, design rationale; screen-reader labels, 44 pt targets, text scaling, contrast checked | [user-journey-and-accessibility.md](../user-journey-and-accessibility.md), `npm run check:contrast` | 5, 15, 16 |
| Intuitive, clear instructions | Four-step intro, empty states that say what to do next, hints under fields | Intro, empty Checklist | 8, 13 |
| Icons and graphics | Team's TripPal logo, Ionicons throughout, one palette | `assets/`, `components/Icon.tsx` | 1, 8–12 |
| Input validation | Syntactic and semantic rules in zod models, checked again in services | `models/*Form.ts` and tests | 13 |
| All parts of the prompt | Table above, the intro, and the README | README → How it answers the FBLA topic | 2, 8–12 |
| Social media | WhatsApp and X open directly with the post filled in; posts never include the invite code | `ShareService`, `shareTargets.test.ts` | 8, 12 |
| Data handling and storage | Members-only trips, role checks, integer cents, double validation, per-user cache cleared on sign-out | `services/`, `firestore.rules` (in progress) | 6, 14 |
| Documentation and copyright | README, credits and licenses, trademark note, sources | README → Credits | 18 |
