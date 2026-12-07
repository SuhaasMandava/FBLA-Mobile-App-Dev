# Conventions

## Commands
```bash
npm start               # dev server, runs `expo start --offline` (skips Expo network checks; fast on school wifi). Use `npx expo start` only when you need EAS login or online checks
npx expo lint .         # lint. Bare `npx expo lint` only checks components/ (technical-reference)
npx tsc --noEmit        # typecheck
npm test                # unit tests (jest-expo): models/ and utils/
npm run check:contrast  # WCAG contrast of color tokens, light and dark
npx expo install <pkg>  # always use this to add packages
```
Run lint, typecheck and tests before calling a task done.

## Rules
- Expo SDK 58 (React Native 0.88, React 19.3). Expo APIs change every SDK: check `https://docs.expo.dev/versions/v58.0.0/` before touching Expo, EAS or RN APIs.
- Money is integer cents, never floats (`utils/money.ts` parses dollar strings by digits).
- Validate twice: zod in `models/*Form.ts` (syntax + semantics) and again in Postgres (constraints/triggers in a migration).
- Every database change is a new step appended to `MIGRATIONS` in `services/db/schema.ts` (never edit an old step), with its rule checked in `services/__tests__/localDatabase.test.ts`.
- Only the Supabase anon key is in the app (public by design; RLS protects data). `.env` is git-ignored. Read env vars as static `process.env.EXPO_PUBLIC_*` (`services/supabase.ts`).
- Reads work offline; offline writes are refused with a clear message, not queued.
- Accessibility: screen-reader labels, 44 pt touch targets, large-text layouts (`hooks/useLargeText.ts`), color is never the only signal.
- Use tokens from `theme/theme.ts` and shared components in `components/`. No ad-hoc colors or spacing.
- `ios/` and `android/` don't exist (generated). Configure in `app.json`.
- No Claude/Co-Authored-By attribution in commits or PRs (`CLAUDE.md`).

## Definition of done (per feature)
Firestore fields + `firestore.rules` (redeploy) + service test on the memory store → zod model + unit tests → service → hook/context → screens → README (if user-visible) and technical-reference updated. Typecheck, lint and tests pass. Source: `docs/planning/timeline.md`.

- Product context lives in root `PRODUCT.md` (Impeccable); the design detector hook is enabled in `.impeccable/config.json`; `config.local.json` is git-ignored. Decisions: [[decisions]].
- Impeccable (design plugin) runs inside the same Claude session, so it already has the Obsidian MCP. `PRODUCT.md` → Operating Context tells it which notes to read and where to record changes. Deny list stays: no `vault_delete`, no `command_execute` (`.claude/settings.json`).

- Titles and numerals use the display font through type roles (`AppText variant`), never a raw `fontFamily`. New animated entrances go through `Reveal` so Reduce Motion is honored. Any new third-party asset gets a row in `docs/references/index.md` (name, URL, license) in the same change.

- Lint the app folders, not the repo root: `npx eslint screens services models hooks context components scripts` (root lint also scans `docs/.obsidian`).
- After adding a migration: add a test, run `npx jest services`, and log it in [[current-work]].
- Glass is for navigation and pinned actions only, always through `components/Glass.tsx`; never import `GlassView` or `BlurView` in a screen. Shadows come from `shadowStyle(colors, scheme, level)`, never hand-written. Haptics go through `utils/haptics.ts`.
- New color tokens used under text get a row in `scripts/check-contrast.js` in the same change.
- **Slide deck: keep only the `.pptx`** in `docs/presentation/` (user, Dec 5). Never add or regenerate a PDF there; export one only on request.
