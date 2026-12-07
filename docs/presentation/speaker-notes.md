# Speaker notes (copy of the notes inside TripPal-FBLA-State.pptx)

### Slide 1. Mobile Application Development
Development
Advik, 0m00s to 0m14s
Good morning, judges. I'm Advik.
Suhaas
And I'm Suhaas. Today we're presenting TripPal, our Mobile Application Development entry. It's a group trip planner for iPhone and Android.
(Tip. Both of you stand, smile and look at the judges, not the screen.)
(Advik takes the next slide.)

### Slide 2. Together We Go
Advik, 0m15s to 0m38s
To begin, this year's topic is Together We Go. The prompt asks for a mobile app that helps a group organize and manage a shared trip, from planning all the way through completion. In other words, many people need to work on one trip.
(Suhaas takes the next slide.)

### Slide 3. The Problem
Suhaas, 0m39s to 1m01s
Now, think about the last group trip you planned. The plans were in a group chat, the bookings in email, and the money in a notes app. As a result, nobody knew who owed whom. TripPal solves this with one shared trip.
(Tip. Pause after "who owed whom.")
(Advik takes the next slide.)

### Slide 4. Meet TripPal
Advik, 1m02s to 1m21s
So, meet TripPal. One shared trip holds the plan, the money and the chat, and it covers all six parts of the prompt, from collaboration to trip management. In short, it works for the whole group.
(Suhaas takes the next slide.)

### Slide 5. Planning Process
Suhaas, 1m22s to 1m43s
To build it, we planned in agile steps. First, each feature began as a user story with acceptance criteria. Then, testing paid off, because our audits caught screens that said a list was empty when it had only failed to load.
(Tip. Point to the user story, then the wireframes.)
(Advik takes the next slide.)

### Slide 6. One Expense, Five Files
Advik, 1m45s to 2m10s
Next, here is MVVM traced through one expense. First, the screen shows the form, and a hook checks it. Then a context holds the state, and the service saves it. Finally, Firebase rules enforce it on the server. Because the layers are separate, our 330 tests run without Firebase.
(Tip. Trace the five files from top to bottom with your hand.)
(Suhaas takes the next slide.)

### Slide 7. One Component, Nine Screens
Suhaas, 2m12s to 2m30s
Meanwhile, reusable components cut duplication. This one text field handles the value, the error message and focus, so it serves nine screens. As a result, we fix it once and every form gets the fix.
(Tip. Point to the code, then the two phones.)
(Advik takes the next slide.)

### Slide 8. How It Works
Advik, 2m31s to 2m50s
Now, here's how the app works. First, the organizer creates a trip, and TripPal makes a six-character invite code. Then, friends join with that code and plan together. Finally, TripPal settles the money and builds a Trip Summary.
(Tip. Point to the invite code.)
(Suhaas takes the next slide.)

### Slide 9. Decide Together
Suhaas, 2m52s to 3m09s
Planning often starts before anyone knows where to go. First, everyone suggests places, and then the organizer opens voting. Nobody can vote for their own idea. Finally, the winner becomes the destination automatically.
(Tip. This is our most creative feature, so slow down here.)
(Advik takes the next slide.)

### Slide 10. Plan Together
Advik, 3m10s to 3m29s
Once the group decides, the itinerary becomes one shared plan, day by day, and anyone can comment on an activity. In addition, the checklist assigns to-dos to people. Finally, the Tickets tab keeps every confirmation code ready.
(Suhaas takes the next slide.)

### Slide 11. Money Made Fair
Suhaas, 3m31s to 3m54s
Money is where group trips get awkward. First, anyone can log what they paid and split it evenly or by shares. Then, this one function, used by two screens, finds the fewest payments to settle up. As a result, three people settle in just two payments, exact to the cent.
(Tip. Point to the code, then the two payments.)
(Advik takes the next slide.)

### Slide 12. Stay Connected
Advik, 3m55s to 4m13s
The conversation stays with the trip, too. For example, chat messages can tag an activity. Also, TripPal sends a reminder before each activity. Finally, invites open WhatsApp or Messages with the code ready to send.
(Suhaas takes the next slide.)

### Slide 13. Input Validation
Suhaas, 4m15s to 4m39s
Next, every input is checked in two ways. First, syntactic checks ask if it's well-formed. Second, semantic checks ask if it makes sense, like an activity inside the trip dates. In both cases, each error says how to fix it, and the service checks again before saving.
(Tip. Point to a red error under a field.)
(Advik takes the next slide.)

### Slide 14. Data Handling and Security
Advik, 4m41s to 5m05s
Now, here's how we protect data. Every record belongs to a trip that lists its members, so our server rules let only those members read it. For example, an account that isn't on the trip got permission denied. Also, Firebase handles sign-in. Finally, offline saves are refused.
(Tip. Stress the words "on the server.")
(Suhaas takes the next slide.)

### Slide 15. An Example Trip
Suhaas, 5m06s to 5m29s
To see it all together, here's an example trip. First, User 1, the organizer, opens voting and San Diego wins. Then, User 2 chats on the zoo plan. Finally, User 3 joins late and sees everything, and settle-up takes three people to two payments.
(Advik takes the next slide.)

### Slide 16. Designed for Everyone
Advik, 5m30s to 5m49s
We also made two design choices on purpose. First, Home shows the next stop first. Second, chat is attached to each activity. Beyond that, text grows with your phone's settings, and buttons are labeled for screen readers.
(Suhaas takes the next slide.)

### Slide 17. Sources and Credits
Suhaas, 5m51s to 6m03s
Finally, we built from the official Expo, React Native and Firebase docs. Our ideas follow FBLA, Apple, Google and WCAG guidance. The logo and screens are our own.
(Advik takes the next slide.)

### Slide 18. Together We Go
Advik, 6m05s to 6m21s
To sum up, TripPal takes a group from the first idea to the last stop, all in one place. Together, we go. Thank you, and we'd be happy to answer your questions.
(Tip. Both of you say thank you. Stop the timer here.)
(Both of you take questions.)
