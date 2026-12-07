# Deck audit (Dec 7, 2026)

`TripPal-FBLA-State.pptx` (18 slides) checked against two MIT-licensed slide skills: **academic-pptx** (github.com/gabberflast/academic-pptx-skill: `content_guidelines.md` and its QA checklist) and **high-quality-slides** (github.com/andyqiu847-ai/high-quality-slides: self-check and anti-patterns). Only their content and layout rules apply. Their look rules (white background, no icons, HTML output) don't fit this deck.

## Passes
- Every number traces to the repo: 130 commits (slide says 110+), 209 TypeScript files (about 200), folder counts on slide 7, 25 test files, 330 tests passing.
- Sources slide with licenses; the prompt quote is credited to FBLA.
- One accent (orange `#C2410C`) plus navy, one font (Segoe UI).
- Speaker notes are full sentences, about 6:34.

## Fails
1. **Topic titles, not point titles.** All 16 content slides. Read in order ("The Problem, Development Process, Planning and Wireframes...") the titles don't tell the story (ghost deck test).
2. **Text too small.** Body text is 9 to 11.5 pt on every slide; both skills put the floor near 18 to 20 pt. Worst: slides 4, 5, 7, 13 (9 pt).
3. **Too many words** (over about 40 body words): 2 (87), 4 (105), 6 (92), 7 (86), 13 (53), 14 (64), 15 (82), 17 (137). Borderline: 8, 9, 10, 12.
4. **More than one exhibit per slide**: 4 (timeline, definition of done and stats), 6 (layer diagram and 6-step flow), 9, 10, 12 (four phones each), 13 (two lists and three phones).
5. **Nothing points at the key detail** in the phone screenshots (9 to 13, 16). Add a callout.
6. **Same layout twice in a row**: 9 then 10 (cards on the left, four phones); 12 repeats it.
7. **Closing slide is "Questions? / Thank you".** Both skills say end on a conclusion that stays up during Q&A.
8. **No section markers** in an 18-slide deck.
9. **Footer carries four things** (product, event, level, page number). Pick one.
10. **Slide 3's "5+ apps"** has no source. Rephrase or drop the number.

## Status
Done Dec 7: all 10 fails fixed in the rebuilt deck (see five-minute-pitch).

## Next
Redesign brief for a new session: `docs/presentation/redesign-prompt.md`.
