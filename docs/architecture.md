# Architecture

MVVM. Full diagram: `docs/technical-reference.md` → Architecture (MVVM). React Navigation (stack + bottom tabs), not Expo Router: routes in `screens/RootNavigator.tsx`, param types in `screens/types.ts`.

| Layer | Folder | Rule |
| --- | --- | --- |
| View | `screens/`, `components/`, `theme/theme.ts` | Draw and forward taps only. Use design tokens and shared components. |
| ViewModel | `context/`, `hooks/` | Providers hold state per feature (Trip, Itinerary, Expense, Checklist, Communication). Form hooks (`useExpenseForm`, `useCreateTripForm`...) wrap react-hook-form plus a zod model. |
| Model | `models/` | Plain TypeScript: zod forms (`*Form.ts`, `validation.ts`), calculators (`BudgetCalculator.ts`). No React, no network. Tests in `models/__tests__/`. |
| Services | `services/` | The only code that talks to Firebase (`services/firebase/`) or the device (`TripService`, `ExpenseService`, `SettlementService`, `NotificationService`, `RealtimeService`, `ShareService`, `CacheService`...). |
| Utils | `utils/` | Pure helpers: `money.ts`, `dates.ts`, `inviteCode.ts`, `inviteLink.ts`, `shareTargets.ts`, `tripProgress.ts`. Tests in `utils/__tests__/`. |
| Backend | `services/firebase/` | `firebase.ts` (config from `.env`, `firebaseConfigError`), `Store.ts` (Store interface, `getStore`/`setStore`), `firestoreStore.ts`, `authPort.ts` + `authBackend.ts` (Firebase Auth), `support.ts` (Session, `TripDoc`, collection names `C`, membership checks, `deleteTripCascade`), `testing/` (memory store and auth for jest). Rules: `firestore.rules`. `supabase/` is legacy and unused. |

## Entry and provider order
`index.ts` → `App.tsx` → `screens/RootNavigator.tsx`. In `App.tsx`, outer to inner: Theme, ErrorBoundary, Network, InviteLink, NotificationSettings, Intro, Auth, then `components/SessionProviders.tsx` (the per-trip providers). If the Firebase env vars are missing, `FirebaseGate` in `App.tsx` shows "TripPal isn't set up yet" (`firebaseConfigError`).

## Data flow
Screen → hook or context → model (validate/calculate) → service → Firestore. Live updates come back through `services/RealtimeService.ts` (Firestore `onSnapshot`; first snapshot skipped), wired by `hooks/useLiveSync.ts` in the Trip, Itinerary, Expense, Checklist, Communication and Chat contexts. Reads are cached per user in AsyncStorage by `services/CacheService.ts` (key prefix `cache:v1`).

## Errors
Messages safe to show users use `UserFacingError` / `TripServiceError` (`services/errors.ts`, codes such as `not_permitted`, `last_organizer`).

## Tickets (Nov 28)
`screens/TicketsScreen.tsx` (tab), `TicketScreen.tsx`, `TicketFormScreen.tsx`; `context/TicketContext.tsx`, `services/TicketService.ts`, `models/TicketModel.ts`, `TicketForm.ts`, `SampleTickets.ts` (made-up tickets shown while a trip has none). Photos: `models/TicketPhoto.ts`, `services/PhotoPickerService.ts`, `TicketPhotoService.ts` (Firestore `ticket_photos`), `TicketPhotoFiles.ts` (phone copies); `PhotoPickerService.ts` shrinks with `expo-image-manipulator`, `components/TicketPhotoField.tsx`, `TicketPhotoCard.tsx`.

## Where features live
Feature → file table: `docs/planning/requirements-map.md`.

## Trip Hub components (Oct 25)
`components/TripTicket.tsx` (hero), `GlanceTile.tsx`, `InviteCode.tsx`, `Reveal.tsx` (entrance animation), used by `screens/HomeScreen.tsx`. `FontGate` in `App.tsx` loads Bricolage Grotesque (`@expo-google-fonts/bricolage-grotesque`). `utils/tripProgress.ts` gains `tripCountdown`. See [[trip-hub]].
`components/HeroStat.tsx` (navy headline card with stub) is used by Budget and Checklist.
Stack as of Oct 26: Expo SDK 58, React Native 0.88, React 19.3 (upgraded from 57 so iOS Expo Go can open the app). EAS project linked in `app.json` (`extra.eas.projectId`), env vars set for the `preview` environment.

## Glass layer (Nov 10)
`components/Glass.tsx` (the one glass surface; picks Liquid Glass, blur or solid), `GlassTabBar.tsx` (floating tab bar, `TabBarSpace`, `useTabBarInset`), `Backdrop.tsx` (brand wash on Welcome and sign-in). `hooks/useReducedTransparency.ts`, `utils/haptics.ts`. Tokens: `glassFill`, `glassSolid`, `glassBorder`, `shadow`, `heroDeep` and `shadowStyle()` in `theme/theme.ts`. New modules: `expo-glass-effect`, `expo-blur`, `expo-linear-gradient`, `expo-haptics` (all in Expo Go).

## Planning stage (Dec 5)
Trips have `stage` (`ideas` → `voting` → `planned`) and `chosen_idea_id`; tables `trip_ideas` and `idea_votes` (migration 2 in `services/db/schema.ts`). `services/IdeaService.ts`, `models/IdeaModel.ts`, `hooks/useIdeas.ts`, `screens/IdeaBoardScreen.tsx` (route `IdeaBoard`, opened from the Home planning card). Create Trip's `voteOnDestination` switch starts a trip with `destination = ''`; show it with `TripModel.destinationLabel`.
