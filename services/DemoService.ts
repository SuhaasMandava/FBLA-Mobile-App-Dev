import { randomUUID } from 'expo-crypto';
import { Trip } from '../models/TripModel';
import { getDatabase } from './db/Database';
import { addDaysIso, hashPassword, newId, Session } from './db/support';
import { TripService } from './TripService';

export const DEMO_TRIP_NAME = 'Smoky Mountains Weekend';
export const DEMO_INVITE_CODE = 'DEMO26';
/** A second sample trip, still in its planning stage with voting open, to show ideas and votes. */
export const DEMO_VOTE_TRIP_NAME = 'Spring Break 2027';
export const DEMO_VOTE_INVITE_CODE = 'VOTE27';

const CREW = [
  { email: 'demo.member@example.com', name: 'Maya' },
  { email: 'demo.friend@example.com', name: 'Jordan' },
  { email: 'demo.priya@example.com', name: 'Priya' },
  { email: 'demo.marcus@example.com', name: 'Marcus' },
  { email: 'demo.sofia@example.com', name: 'Sofia' },
  { email: 'demo.ethan@example.com', name: 'Ethan' },
];

/** Split cents evenly; leftover cents go to the first people so the parts add up exactly. */
export function demoSplit(amountCents: number, people: string[]): Record<string, number> {
  const base = Math.floor(amountCents / people.length);
  const extra = amountCents % people.length;
  return Object.fromEntries(people.map((person, i) => [person, base + (i < extra ? 1 : 0)]));
}

const hoursAgo = (hours: number): string => new Date(Date.now() - hours * 3_600_000).toISOString();

function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Make sure a crew account exists. Nobody signs in as them, so their password is random. */
async function ensureCrew(db: Awaited<ReturnType<typeof getDatabase>>, email: string, name: string): Promise<string> {
  const found = await db.first<{ id: string }>('SELECT id FROM accounts WHERE email = ?', [email]);
  if (found) return found.id;
  const id = newId();
  const salt = randomUUID();
  const now = new Date().toISOString();
  await db.run('INSERT INTO accounts (id, email, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)', [
    id,
    email,
    await hashPassword(salt, randomUUID()),
    salt,
    now,
  ]);
  await db.run('INSERT INTO profiles (id, display_name, created_at) VALUES (?, ?, ?)', [id, name, now]);
  return id;
}

export const DemoService = {
  /**
   * Fill the signed-in person's phone with a sample trip (activities, money, checklist, an
   * announcement, comments, chat and tickets) built around today, so the trip is always under way
   * when presenting. Also adds a second trip still in its planning stage (Spring Break 2027, voting open).
   * Loading again replaces both demo trips. Returns the first trip.
   */
  async loadDemoTrip(): Promise<Trip> {
    const db = await getDatabase();
    const me = Session.require();
    const start = today();
    const day = (n: number) => addDaysIso(start, n);
    const tripId = newId();

    await db.transaction(async () => {
      const crew: string[] = [];
      for (const person of CREW) crew.push(await ensureCrew(db, person.email, person.name));
      const [maya, jordan, priya, marcus, sofia, ethan] = crew;
      const people = [me, ...crew];

      await db.run(
        `DELETE FROM trips WHERE invite_code = ? OR (name = ? AND id IN
           (SELECT trip_id FROM trip_members WHERE user_id = ? AND role = 'organizer'))`,
        [DEMO_INVITE_CODE, DEMO_TRIP_NAME, me],
      );
      await db.run(
        `DELETE FROM trips WHERE invite_code = ? OR (name = ? AND id IN
           (SELECT trip_id FROM trip_members WHERE user_id = ? AND role = 'organizer'))`,
        [DEMO_VOTE_INVITE_CODE, DEMO_VOTE_TRIP_NAME, me],
      );
      await db.run(
        `INSERT INTO trips (id, name, destination, start_date, end_date, budget_cents, invite_code, created_at)
         VALUES (?, ?, 'Gatlinburg, TN', ?, ?, 150000, ?, ?)`,
        [tripId, DEMO_TRIP_NAME, start, day(3), DEMO_INVITE_CODE, hoursAgo(24 * 10)],
      );
      await db.run("INSERT INTO trip_members (trip_id, user_id, role) VALUES (?, ?, 'organizer')", [tripId, me]);
      for (const person of crew) {
        await db.run("INSERT INTO trip_members (trip_id, user_id, role) VALUES (?, ?, 'member')", [tripId, person]);
      }

      const activity = async (d: number, title: string, time: string | null, location: string | null, notes: string | null, order: number) => {
        const id = newId();
        await db.run(
          `INSERT INTO itinerary_items (id, trip_id, day, title, time, location, notes, sort_order, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, tripId, day(d), title, time, location, notes, order, me, hoursAgo(24 * 9)],
        );
        return id;
      };
      await activity(0, 'Check in to the cabin', '16:00', 'Laurel Ridge Cabin', "Key code is in the host's message.", 1);
      await activity(0, 'Dinner downtown', '19:00', 'Parkway, Gatlinburg', null, 2);
      await activity(1, 'Pancake breakfast', '07:30', null, null, 1);
      const hike = await activity(1, 'Alum Cave Trail hike', '08:30', 'Alum Cave trailhead', '5 miles round trip. Bring water and a snack.', 2);
      const rafting = await activity(2, 'Whitewater rafting', '10:00', 'Hartford, TN', 'Wear clothes that can get wet.', 1);
      await activity(2, 'Lunch by the river', '13:30', 'Pigeon River', null, 2);
      await activity(3, 'Check out', '11:00', 'Laurel Ridge Cabin', 'Leave the keys on the counter.', 1);

      const expense = (paidBy: string, description: string, cents: number, category: string, ago: number) =>
        db.run(
          `INSERT INTO expenses (id, trip_id, paid_by, description, amount_cents, category, splits, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [newId(), tripId, paidBy, description, cents, category, JSON.stringify(demoSplit(cents, people)), hoursAgo(ago)],
        );
      await expense(me, 'Cabin, 3 nights', 48000, 'lodging', 24 * 9);
      await expense(jordan, 'Rafting tickets', 21000, 'activities', 24 * 5);
      await expense(maya, 'Groceries', 8655, 'food', 20);
      await expense(me, 'Gas for the drive', 6240, 'transport', 3);

      const check = (title: string, category: string, assignedTo: string | null, done: boolean, ago: number, by: string) =>
        db.run(
          `INSERT INTO checklist_items (id, trip_id, title, category, assigned_to, done, completed_by, completed_at, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [newId(), tripId, title, category, assignedTo, done ? 1 : 0, done ? by : null, done ? hoursAgo(ago - 1) : null, me, hoursAgo(ago)],
        );
      await check('Hiking boots', 'packing', null, true, 24 * 7, me);
      await check('Rain jackets', 'packing', null, false, 24 * 7 - 1, me);
      await check('Headlamps', 'packing', maya, false, 24 * 7 - 2, me);
      await check('Sunscreen', 'packing', null, true, 24 * 4, maya);
      await check('Download offline maps', 'todo', me, true, 24 * 6, me);
      await check('Pick up snacks for the hike', 'todo', jordan, false, 24 * 6 - 1, me);
      await check('Rafting reservation', 'booking', me, true, 24 * 5, me);
      await check('Dinner table for Saturday', 'booking', null, false, 24 * 5 - 1, me);

      await db.run('INSERT INTO trip_announcements (id, trip_id, body, created_by, created_at) VALUES (?, ?, ?, ?, ?)', [
        newId(),
        tripId,
        'Welcome to the trip! We meet at the cabin at 4 PM today. Check the checklist for what to bring.',
        me,
        hoursAgo(2),
      ]);

      const comment = (itemId: string, by: string, body: string, ago: number) =>
        db.run('INSERT INTO activity_comments (id, item_id, trip_id, body, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
          newId(),
          itemId,
          tripId,
          body,
          by,
          hoursAgo(ago),
        ]);
      await comment(rafting, me, 'The outfitter says to bring a change of clothes and sandals with straps.', 24);
      await comment(hike, maya, 'Should we pack lunch or eat after?', 3);
      await comment(hike, me, "Pack lunch, there's a great spot at the bluff.", 2);

      const chat = (by: string, body: string, ago: number, itemId: string | null = null) =>
        db.run('INSERT INTO trip_messages (id, trip_id, body, item_id, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
          newId(),
          tripId,
          body,
          itemId,
          by,
          hoursAgo(ago),
        ]);
      await chat(maya, 'So excited! Leaving at noon.', 5);
      await chat(jordan, 'I can bring the speaker.', 4);
      await chat(me, 'Perfect. Big hike tomorrow, so get some sleep.', 1, hike);

      // How the group picked this trip: three ideas, one vote each (nobody voted for their own), Gatlinburg won 4 to 3.
      const idea = async (id: string, trip: string, by: string, destination: string, plan: string, cents: number, ago: number) =>
        db.run(
          `INSERT INTO trip_ideas (id, trip_id, destination, plan, est_cost_cents, created_by, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [id, trip, destination, plan, cents, by, hoursAgo(ago)],
        );
      const vote = (trip: string, voter: string, ideaId: string, ago: number) =>
        db.run('INSERT INTO idea_votes (trip_id, voter_id, idea_id, created_at) VALUES (?, ?, ?, ?)', [trip, voter, ideaId, hoursAgo(ago)]);
      const [gatlinburg, chattanooga, savannah] = [newId(), newId(), newId()];
      await idea(gatlinburg, tripId, maya, 'Gatlinburg, TN', 'Cabin in the mountains, a big hike, whitewater rafting.', 25000, 24 * 30);
      await idea(chattanooga, tripId, me, 'Chattanooga, TN', 'Aquarium, Lookout Mountain, Rock City.', 22000, 24 * 29);
      await idea(savannah, tripId, jordan, 'Savannah, GA', 'Old town squares, a ghost tour, Tybee Island beach.', 30000, 24 * 29);
      await vote(tripId, me, gatlinburg, 24 * 27);
      await vote(tripId, jordan, gatlinburg, 24 * 27);
      await vote(tripId, maya, chattanooga, 24 * 26);
      await vote(tripId, priya, gatlinburg, 24 * 26);
      await vote(tripId, marcus, savannah, 24 * 26);
      await vote(tripId, sofia, gatlinburg, 24 * 25);
      await vote(tripId, ethan, chattanooga, 24 * 25);
      await db.run('UPDATE trips SET chosen_idea_id = ? WHERE id = ?', [gatlinburg, tripId]);

      // A trip still being decided: voting is open, six of seven have voted, the presenter hasn't yet.
      const springId = newId();
      await db.run(
        `INSERT INTO trips (id, name, destination, start_date, end_date, budget_cents, invite_code, created_at, stage)
         VALUES (?, ?, '', ?, ?, 200000, ?, ?, 'voting')`,
        [springId, DEMO_VOTE_TRIP_NAME, day(100), day(105), DEMO_VOTE_INVITE_CODE, hoursAgo(24 * 3)],
      );
      await db.run("INSERT INTO trip_members (trip_id, user_id, role) VALUES (?, ?, 'organizer')", [springId, me]);
      for (const person of crew) {
        await db.run("INSERT INTO trip_members (trip_id, user_id, role) VALUES (?, ?, 'member')", [springId, person]);
      }
      const [sanDiego, miami, denver] = [newId(), newId(), newId()];
      await idea(sanDiego, springId, maya, 'San Diego, CA', 'Beach days, Balboa Park, the zoo, tacos in Old Town.', 45000, 70);
      await idea(miami, springId, jordan, 'Miami, FL', 'South Beach, Little Havana, an Everglades airboat ride.', 52000, 60);
      await idea(denver, springId, me, 'Denver, CO', 'Red Rocks, a day in the mountains, a Rockies game.', 38000, 50);
      const austin = newId();
      await idea(austin, springId, priya, 'Austin, TX', 'Live music, Barton Springs, the best barbecue.', 35000, 40);
      // San Diego and Miami are tied 3 to 3; the presenter's vote (or the organizer's pick) decides.
      await vote(springId, maya, miami, 30);
      await vote(springId, jordan, sanDiego, 28);
      await vote(springId, priya, sanDiego, 26);
      await vote(springId, marcus, miami, 22);
      await vote(springId, sofia, sanDiego, 18);
      await vote(springId, ethan, miami, 12);
      await db.run(
        `INSERT INTO tickets (id, trip_id, title, kind, day, time, location, confirmation_code, seat, holder_id, created_by, created_at)
         VALUES (?, ?, 'Rafting, group of 3', 'attraction', ?, '10:00', 'Hartford, TN', 'RAFT-4821', NULL, ?, ?, ?)`,
        [newId(), tripId, day(2), me, me, hoursAgo(24 * 5)],
      );
    });

    return TripService.getTrip(tripId);
  },
};
