---
tags: [trippal, presentation]
created: 2026-12-02
---
# 7-minute slide pitch

The slot is 7 minutes (user, Dec 5; the file keeps its old name so links work). Deck: `TripPal-FBLA-State.pptx` only (no PDF in the repo), 18 slides, **restructured Dec 7** after the audit in [[deck-audit]] (brief: [[redesign-prompt]]): every title is a point title of 12 words or fewer (read in order they tell the story), one exhibit per slide with an orange callout, body text 18 pt or larger, about 40 words or fewer per slide, no two layouts in a row, a small section label above each title (Why, How we built it, What it does, Why it's safe, Built for everyone, Wrap-up), only a page number as footer, and a closing slide that stays up for Q&A. Same look as before (orange, navy, warm background, no blue, no top bar, no rating-sheet tags). Slide 15 is "An example trip" (User 1, 2, 3). The word-for-word script is in each slide's speaker notes, in full sentences with no colons or semicolons. Each note starts with the speaker and time ("Advik, 1m33s to 1m54s"), then the spoken text, then an optional "(Tip. ...)" line that isn't spoken and "(Suhaas takes the next slide.)". 661 words, about 6:04 (6:26 if you speak slowly, at 110 words a minute) at 117 words a minute plus 1.5 s per slide change. Not yet timed out loud. Advik and Suhaas take turns, one slide each. Every slide uses a 1 s Morph transition (titles share the name `!!title`). The longer phone demo is in [[demo-script]]. Backup: `TripPal-FBLA-State-Walkthrough-Backup.pptx` (Morph click-through, 45 slides).

## Timing
| Time | Speaker | Slide (point title) | Rating-sheet item |
| --- | --- | --- | --- |
| 0:00 | Advik | 1 TripPal: one shared plan for every group trip | Intro |
| 0:15 | Advik | 2 Group trips fall apart when plans live in different places | UX design (problem) |
| 0:36 | Suhaas | 3 TripPal answers every part of the Together We Go prompt | All parts of the prompt |
| 0:54 | Advik | 4 We worked in five steps and tested every one | Planning process |
| 1:14 | Suhaas | 5 We sketched every screen before writing any code | Planning process |
| 1:33 | Advik | 6 Each layer talks only to the layer next to it | Architectural pattern (MVVM) |
| 1:55 | Suhaas | 7 Eight folders with one job each let us swap in Firebase | Classes, modules, components |
| 2:17 | Advik | 8 Four steps take a group from idea to settled | Clear instructions |
| 2:40 | Suhaas | 9 The group votes and the winner becomes the destination | Innovation |
| 3:01 | Advik | 10 One shared itinerary keeps everyone on the same day | Scheduling, organization |
| 3:24 | Suhaas | 11 Three people settle their trip money in just two payments | Budgeting |
| 3:49 | Advik | 12 Chat, announcements and reminders keep plans from getting lost | Communication |
| 4:08 | Suhaas | 13 Every form checks the format first, then whether it makes sense | Syntactic and semantic validation |
| 4:33 | Advik | 14 Server rules keep every trip private to its members | Data handling and storage |
| 4:53 | Suhaas | 15 An example trip | User journey |
| 5:14 | Advik | 16 Everyone can use TripPal, from large text to screen readers | Accessibility |
| 5:34 | Suhaas | 17 Every library, font and icon is credited with its license | Documentation and copyright |
| 5:48 | Advik | 18 TripPal keeps the plan, the money and the chat in one place | Close, then Q&A |

If running long, shorten slide 16 (save it for Q&A).

## Tips (researched Dec 2, 2026)
Sources: klutchprep.com FBLA presentation guide, compprep.app FBLA presentation events guide (2026-27 rules), Georgia FBLA presentation tips. Confirm our state's exact time limit and equipment rules with the adviser; state rules can differ from nationals.
- **Rules:** nationals give 3 min setup (no talking to judges), then the presentation, then questions. Blocks don't borrow time. Bring a fully charged laptop; don't count on a projector, power or Wi-Fi. Judges won't scan QR codes or open links. Leave nothing with the judges.
- **Rubric first:** about 40 points of most rating sheets are shared rows: organization and flow, delivery (confidence, eye contact, voice), answering questions, and following protocols. Make each rubric row obvious and in order.
- **Slides:** one idea per slide, little text, strong visuals, consistent design, and a story arc of problem, solution, then impact. Slides support the speaker; don't read them.
- **Delivery:** business attire; smile and greet the judges; look at every judge, not the screen; speak slowly; pause instead of saying "um" or "like"; show enthusiasm. Every team member speaks.
- **Time:** stay under the limit, since going over costs points. Rehearse out loud, standing, with a timer, and practice the setup in the same order you'll do it.
- **Q&A:** prepare answers to the obvious questions ([[qa-cheatsheet]]). If you don't know, stay calm and give your best reasoning: "Great question, here's how we'd approach that." Never argue with a judge.
- **Practice:** record a run, then watch it for filler words, pace and eye contact. Log each timed run in [[rehearsal-log]].
