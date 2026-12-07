---
tags: [trippal, presentation]
created: 2026-12-02
---
# 7-minute slide pitch

The slot is 7 minutes (user, Dec 5; the file keeps its old name so links work). Deck: `TripPal-FBLA-State.pptx` only (no PDF in the repo), 17 slides, **restructured twice Dec 7** after the audit in [[deck-audit]] (brief: [[redesign-prompt]]): every title is a point title of 12 words or fewer (read in order they tell the story), one exhibit per slide with an orange callout, body text 18 pt or larger, about 40 words or fewer per slide, no two layouts in a row, a small section label above each title (Why, How we built it, What it does, Why it's safe, Wrap-up), only a page number as footer, and a closing slide that stays up for Q&A. Same look as before (orange, navy, warm background, no blue, no top bar, no rating-sheet tags). Round 2 (friend's feedback): slide 2 is the prompt only, slide 3 has mock chat, email and notes panels, slide 4 is Meet TripPal, and the rubric asks are covered by a user story with acceptance criteria (5), a traced file path (6), a code excerpt of a shared component (7), an innovation scenario (12), two design choices (13), and a data-model, rule and denied-read slide (15). The persona slide ("An example trip") and the standalone accessibility and wireframe slides were cut for the 7-minute slot. The denied read on slide 15 is a real result from a test account that is not on the trip. No GIFs: static screenshots only (user, Dec 7). The word-for-word script is in each slide's speaker notes, in full sentences with no colons or semicolons. Each note starts with the speaker and time ("Advik, 1m33s to 1m54s"), then the spoken text, then an optional "(Tip. ...)" line that isn't spoken and "(Suhaas takes the next slide.)". 665 words, about 6:05 (6:28 if you speak slowly, at 110 words a minute) at 117 words a minute plus 1.5 s per slide change. Not yet timed out loud. Advik and Suhaas take turns, one slide each. Every slide uses a 1 s Morph transition (titles share the name `!!title`). The longer phone demo is in [[demo-script]]. Backup: `TripPal-FBLA-State-Walkthrough-Backup.pptx` (Morph click-through, 45 slides).

## Timing
| Time | Speaker | Slide (point title) | Rating-sheet item |
| --- | --- | --- | --- |
| 0:00 | Advik | 1 TripPal: one shared plan for every group trip | Intro |
| 0:15 | Advik | 2 This year's topic asks for a group trip planner | All parts of the prompt |
| 0:36 | Suhaas | 3 Group trips fall apart when plans are scattered | UX design (problem) |
| 0:57 | Advik | 4 TripPal puts the plan, money and chat in one trip | All parts of the prompt |
| 1:14 | Suhaas | 5 We planned with a user story, acceptance criteria and wireframes | Planning process |
| 1:39 | Advik | 6 One expense travels through five named files, each with one job | Architectural pattern (MVVM) |
| 2:04 | Suhaas | 7 One text field component serves nine screens | Classes, modules, components |
| 2:21 | Advik | 8 Four steps take a group from idea to settled | Clear instructions |
| 2:44 | Suhaas | 9 The group votes and the winner becomes the destination | Collaboration, innovation |
| 3:05 | Advik | 10 A shared itinerary, checklist and ticket list keep everyone on track | Scheduling, organization |
| 3:28 | Suhaas | 11 Three people settle their trip money in just two payments | Budgeting |
| 3:53 | Advik | 12 Vote, chat and settle-up together end the group-chat chaos | Innovation, communication |
| 4:16 | Suhaas | 13 Two design choices keep the trip easy to follow | User journey, accessibility |
| 4:42 | Advik | 14 Every form checks the format first, then whether it makes sense | Syntactic and semantic validation |
| 5:08 | Suhaas | 15 Server rules keep every trip private to its members | Data handling and storage |
| 5:35 | Advik | 16 Every library, font and icon is credited with its license | Documentation and copyright |
| 5:48 | Suhaas | 17 TripPal keeps the plan, the money and the chat in one place | Close, then Q&A |

If running long, shorten slide 13 (save it for Q&A).

## Tips (researched Dec 2, 2026)
Sources: klutchprep.com FBLA presentation guide, compprep.app FBLA presentation events guide (2026-27 rules), Georgia FBLA presentation tips. Confirm our state's exact time limit and equipment rules with the adviser; state rules can differ from nationals.
- **Rules:** nationals give 3 min setup (no talking to judges), then the presentation, then questions. Blocks don't borrow time. Bring a fully charged laptop; don't count on a projector, power or Wi-Fi. Judges won't scan QR codes or open links. Leave nothing with the judges.
- **Rubric first:** about 40 points of most rating sheets are shared rows: organization and flow, delivery (confidence, eye contact, voice), answering questions, and following protocols. Make each rubric row obvious and in order.
- **Slides:** one idea per slide, little text, strong visuals, consistent design, and a story arc of problem, solution, then impact. Slides support the speaker; don't read them.
- **Delivery:** business attire; smile and greet the judges; look at every judge, not the screen; speak slowly; pause instead of saying "um" or "like"; show enthusiasm. Every team member speaks.
- **Time:** stay under the limit, since going over costs points. Rehearse out loud, standing, with a timer, and practice the setup in the same order you'll do it.
- **Q&A:** prepare answers to the obvious questions ([[qa-cheatsheet]]). If you don't know, stay calm and give your best reasoning: "Great question, here's how we'd approach that." Never argue with a judge.
- **Practice:** record a run, then watch it for filler words, pace and eye contact. Log each timed run in [[rehearsal-log]].
