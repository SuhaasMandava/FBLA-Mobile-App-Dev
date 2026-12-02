import { randomUUID } from 'expo-crypto';
import { Trip } from '../models/TripModel';
import { getDatabase } from './db/Database';
import { addDaysIso, hashPassword, newId, Session } from './db/support';
import { TripService } from './TripService';

export const DEMO_TRIP_NAME = 'Smoky Mountains Weekend';
export const DEMO_INVITE_CODE = 'DEMO26';

const CREW = [
  { email: 'demo.member@example.com', name: 'Maya' },
  { email: 'demo.friend@example.com', name: 'Jordan' },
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
   * when presenting. Loading it again replaces the previous demo trip. Returns the trip.
   */
  async loadDemoTrip(): Promise<Trip> {
    const db = await getDatabase();
    const me = Session.require();
    const start = today();
    const day = (n: number) => addDaysIso(start, n);
    const tripId = newId();

    await db.transaction(async () => {
      const [maya, jordan] = [
        await ensureCrew(db, CREW[0].email, CREW[0].name),
        await ensureCrew(db, CREW[1].email, CREW[1].name),
      ];
      const people = [me, maya, jordan];

      await db.run(
        `DELETE FROM trips WHERE invite_code = ? OR (name = ? AND id IN
           (SELECT trip_id FROM trip_members WHERE user_id = ? AND role = 'organizer'))`,
        [DEMO_INVITE_CODE, DEMO_TRIP_NAME, me],
      );
      await db.run(
        `INSERT INTO trips (id, name, destination, start_date, end_date, budget_cents, invite_code, created_at)
         VALUES (?, ?, 'Gatlinburg, TN', ?, ?, 150000, ?, ?)`,
        [tripId, DEMO_TRIP_NAME, start, day(3), DEMO_INVITE_CODE, hoursAgo(24 * 10)],
      );
      await db.run("INSERT INTO trip_members (trip_id, user_id, role) VALUES (?, ?, 'organizer')", [tripId, me]);
      for (const person of [maya, jordan]) {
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

      await db.run(
        `INSERT INTO tickets (id, trip_id, title, kind, day, time, location, confirmation_code, seat, holder_id, created_by, created_at)
         VALUES (?, ?, 'Rafting, group of 3', 'attraction', ?, '10:00', 'Hartford, TN', 'RAFT-4821', NULL, ?, ?, ?)`,
        [newId(), tripId, day(2), me, me, hoursAgo(24 * 5)],
      );
    });

    return TripService.getTrip(tripId);
  },
};
