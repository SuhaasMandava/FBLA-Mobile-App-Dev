# Speaker notes (copy of the notes inside TripPal-FBLA-State.pptx)

### Slide 1. Mobile Application Development
Advik, 0m00s to 0m14s
Good morning, judges. I'm Advik.
Suhaas
And I'm Suhaas. Today we're presenting TripPal, our Mobile Application Development entry. It's a group trip planner for iPhone and Android.
(Tip. Both of you stand, smile and look at the judges, not the screen.)
(Advik takes the next slide.)

### Slide 2. Together We Go
Advik, 0m15s to 0m31s
This year's topic is Together We Go. The prompt asks for a mobile app that helps a group organize and manage a shared trip, from planning all the way through completion.
(Suhaas takes the next slide.)

### Slide 3. The Problem
Suhaas, 0m33s to 0m57s
Think about the last group trip you planned. The plans were in a group chat, the bookings were in someone's email, and the money was in a notes app. Nobody knew what was next or who owed whom. TripPal puts all of it in one shared trip.
(Tip. Pause after "who owed whom.")
(Advik takes the next slide.)

### Slide 4. Meet TripPal
Advik, 0m58s to 1m16s
TripPal is a group trip planner for iPhone and Android. One shared trip holds the plan, the money and the chat, and it covers all six parts of the prompt, from collaboration to trip management.
(Suhaas takes the next slide.)

### Slide 5. Planning Process
Suhaas, 1m18s to 1m42s
We planned in agile steps. Each feature began as a user story with acceptance criteria, like an organizer creating a trip and sharing one code. Testing paid off too, because our audits caught screens that said a list was empty when it had only failed to load.
(Tip. Point to the user story, then the wireframes.)
(Advik takes the next slide.)

### Slide 6. One Expense, Five Files
Advik, 1m43s to 2m10s
TripPal uses the MVVM pattern, and here is one expense traced through real files. The screen shows the form, a hook checks it, a context holds the state, and the service saves it. Firebase rules enforce it on the server. Because the layers are separate, our 330 tests run without Firebase.
(Tip. Trace the five files from top to bottom with your hand.)
(Suhaas takes the next slide.)

### Slide 7. One Component, Nine Screens
Suhaas, 2m11s to 2m26s
Reusable components cut duplication. This one text field handles the value, the error message and focus, and it serves nine screens. Fix it once and every form gets the fix.
(Tip. Point to the code, then the two phones.)
(Advik takes the next slide.)

### Slide 8. How It Works
Advik, 2m28s to 2m54s
Now, here's how the app works in four steps. First, the organizer creates a trip with dates and a budget, and TripPal makes a six-character invite code. Then friends join with that code, and the group plans together. At the end, TripPal settles the money and builds a Trip Summary.
(Tip. Point to the invite code.)
(Suhaas takes the next slide.)

### Slide 9. Decide Together
Suhaas, 2m55s to 3m16s
Planning often starts before anyone knows where to go, so a trip can begin without a destination. Everyone suggests places, the organizer opens voting, and nobody can vote for their own idea. When voting closes, the winner becomes the destination automatically.
(Tip. This is our most creative feature, so slow down here.)
(Advik takes the next slide.)

### Slide 10. Plan Together
Advik, 3m18s to 3m41s
Once the group decides, the itinerary becomes one shared plan, day by day. Today is highlighted, and anyone can comment on an activity. The checklist assigns to-dos to people, and you can paste a whole list at once. The Tickets tab keeps every confirmation code ready.
(Suhaas takes the next slide.)

### Slide 11. Money Made Fair
Suhaas, 3m43s to 4m04s
Money is where group trips get awkward. Anyone can log what they paid and split it evenly or by shares. This function finds the fewest payments to settle up, so three people settle in just two payments, exact to the cent.
(Tip. Point to the code, then the two payments.)
(Advik takes the next slide.)

### Slide 12. Stay Connected
Advik, 4m05s to 4m25s
The conversation stays with the trip, too. Chat messages can tag an activity, and organizers post announcements for everyone. TripPal also sends a reminder before each activity. Invites open WhatsApp or Messages with the code ready to send.
(Suhaas takes the next slide.)

### Slide 13. Input Validation
Suhaas, 4m26s to 4m50s
Every input is checked in two ways. Syntactic checks ask if it's well-formed, like an amount with two decimals. Semantic checks ask if it makes sense, like an activity inside the trip dates. Each error says how to fix it, and the service checks again before saving.
(Tip. Point to a red error under a field.)
(Advik takes the next slide.)

### Slide 14. Data Handling and Security
Advik, 4m52s to 5m17s
Every record belongs to a trip that lists its members. Our server rules let only those members read it, and an account that isn't on the trip got permission denied. Firebase handles sign-in, so we never see a password. Offline saves are refused, and live data reloads on reconnect.
(Tip. Stress the words "on the server.")
(Suhaas takes the next slide.)

### Slide 15. An Example Trip
Suhaas, 5m18s to 5m40s
Here's an example trip. User 1, the organizer, opens voting and San Diego wins. User 2 chats on the zoo plan, so the question stays with the activity. User 3 joins late and sees everything, and settle-up takes three people to two payments.
(Advik takes the next slide.)

### Slide 16. Designed for Everyone
Advik, 5m42s to 6m02s
We made two design choices on purpose. Home shows the next stop first, so nobody asks what is next, and chat is attached to each activity. Text grows with your phone's settings, and buttons are labeled for screen readers.
(Suhaas takes the next slide.)

### Slide 17. Sources and Credits
Suhaas, 6m03s to 6m15s
Finally, we credited every library, font and icon set with its license. Our logo and every screen you've seen are our own work.
(Advik takes the next slide.)

### Slide 18. Together We Go.
Advik, 6m17s to 6m32s
TripPal takes a group from the first idea to the last stop, all in one place. Together, we go. Thank you, and we'd be happy to answer your questions.
(Tip. Both of you say thank you. Stop the timer here.)
(Both of you take questions.)
