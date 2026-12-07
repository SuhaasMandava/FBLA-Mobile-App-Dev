Redesign the content and slide layouts of our FBLA presentation, `docs/presentation/TripPal-FBLA-State.pptx`, in `C:\Workspace\FBLA-Mobile-App-Dev`. Fix the problems listed in `docs/presentation/deck-audit.md`.

## Context
- TripPal is our Expo / React Native group trip planner, with Firebase (Firestore and Auth, security rules enforced on the server). This deck is for FBLA Mobile Application Development at State.
- We have a 7-minute slot. Advik and Suhaas take turns, one slide each.
- Judges score with the official rating sheet: `docs/references/fbla-mad-2026-27.md` and `docs/planning/requirements-map.md`.
- Read `docs/index.md` first, then `docs/presentation/five-minute-pitch.md` and `docs/presentation/deck-audit.md`.

## Use these two skills for content and structure only
- **academic-pptx:** read `SKILL.md`, `content_guidelines.md` and `slide_patterns.md` in `C:\Users\suhaa\AppData\Local\Temp\claude\s\699327171781\scratchpad\repos\gabberflast_academic-pptx-skill\`.
- **high-quality-slides:** read `SKILL.md` and `layouts.md` in `...\repos\andyqiu847-ai_high-quality-slides\plugin\skills\high-quality-slides\`.
- If that folder is gone, clone these again into the scratchpad. Read them; don't run their scripts.
  - https://github.com/gabberflast/academic-pptx-skill
  - https://github.com/andyqiu847-ai/high-quality-slides
- Take from them:
  - **Point titles.** Each title is a full sentence of at most 12 words that states the slide's point. The titles read in order must tell the whole story.
  - **One exhibit per slide**, with a callout on the key detail.
  - **Few words, large text.**
  - **No two identical layouts in a row.**
  - **Light section markers.**
  - **A closing conclusion slide that stays up during Q&A.**
- Ignore their look rules (white background, no icons, HTML decks).
- Build and edit the file with the built-in pptx skill.

## Hard rules from the user
- **PowerPoint only.** Never save, commit or send a PDF of the slides.
- **Keep the current look.**
  - Keep: the warm off-white background, the orange accent `#C2410C`, navy `#152B5C` cards, white rounded cards, Segoe UI, and the phone mockups.
  - The user rejected a "corporate" restyle. Never add: blue, a top bar, rating-sheet tag pills, a Rating Sheet Coverage slide, or a "Meet TripPal" opener.
- **Plain, short slide text.** Use no real people's names: say User 1, User 2, User 3 or "the organizer". Present slide 15 as "An example trip", never as a claim about how many people the app is for. No X/Twitter.
- **Keep the demo data consistent.**
  - Trip: Winter Break in San Diego.
  - Money: $1,418.15 spent of $2,000 ($581.85 left), 4 expenses, and 2 settle-up payments for 3 people.
  - Invite code: DA8CZM.
  - Spring Break vote: San Diego won 4 to 3.
  - Plan: 7 activities, 8 checklist items and 3 tickets.
  - Screenshots are in the deck and in `docs/presentation/deck-screenshots/`. The Home phone on slide 8 is a composite (see `docs/gotchas.md`).
- **Facts must match the repo:** 330 tests, 130 commits, about 200 TypeScript files.
- **At most 18 slides.** Keep the 1 s Morph transitions, with titles named `!!title`.
- **Speaker notes are full sentences with no colons or semicolons.** Each note has this format:
  - a first line like `Advik, 1m52s to 2m19s`
  - the spoken text
  - optionally, `(Tip. ...)`
  - `(Suhaas takes the next slide.)`
- **Timing.** At 117 words a minute plus 1.5 s per slide, the total must be about 6:40 or less. At 110 words a minute it must stay under 7:00.

## Steps
1. **Outline first.**
   - For each slide, write the point title, the one supporting fact and the one exhibit.
   - Read the titles alone in order (the ghost deck test) and fix them until they tell the story.
   - Group the slides under a few section markers, for example Why, How we built it, What it does, Why it's safe.
   - Replace the "Questions? / Thank you" slide with a conclusion slide.
   - Show the outline to the user and wait for approval before building.
2. **Rebuild the slides.**
   - Body text at least 18 to 20 pt, and at most about 40 words per slide.
   - One exhibit per slide, each screenshot with a callout on what matters.
   - Cut the footer to one element.
3. **Check every slide.** Render every slide to PNG and look at each one. Fix any overflow or overlap and render again.
4. **Update the notes and docs.**
   - Rewrite the speaker notes and retime them.
   - Update the timing table in `docs/presentation/five-minute-pitch.md`.
   - If any facts change, update `docs/presentation/judge-qa.html` and rebuild `TripPal-Judge-QA.pdf` with Edge headless `--print-to-pdf`.
   - Update `docs/current-work.md` and `docs/decisions.md`.
5. **Commit and send.**
   - Commit only the named files with `git commit -- <paths>`, with no Co-Authored-By or Claude attribution.
   - Push to main and send the PPTX.

## Don't
- Don't use `git add -A`.
- Don't change app code.
- Don't repeat the test-account credentials from `docs/current-work.md`.
