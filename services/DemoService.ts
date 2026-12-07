import { getRandomBytes } from 'expo-crypto';
import { Trip } from '../models/TripModel';
import { generateInviteCode } from '../utils/inviteCode';
import { deleteTripCascade, addDaysIso, C, newId, Session, TripDoc } from './firebase/support';
import { getStore, Row, setDoc, Write } from './firebase/Store';
import { TripService } from './TripService';

export const DEMO_TRIP_NAME = 'Smoky Mountains Weekend';
export const DEMO_INVITE_CODE = 'DEMO26';
/** A second sample trip, still in its planning stage with voting open, to show ideas and votes. */
export const DEMO_VOTE_TRIP_NAME = 'Spring Break 2027';
export const DEMO_VOTE_INVITE_CODE = 'VOTE27';

/** The sample crew. They have no logins; the rules let anyone create a profile whose id starts with `demo-`. */
const CREW = [
  { id: 'demo-maya', name: 'Maya' },
  { id: 'demo-jordan', name: 'Jordan' },
  { id: 'demo-priya', name: 'Priya' },
  { id: 'demo-marcus', name: 'Marcus' },
  { id: 'demo-sofia', name: 'Sofia' },
  { id: 'demo-ethan', name: 'Ethan' },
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

export const DemoService = {
  /**
   * Fill the signed-in person's account with a sample trip (activities, money, checklist, an
   * announcement, comments, chat and tickets) built around today, so the trip is always under way
   * when presenting. Also adds a second trip still in its planning stage (Spring Break 2027, voting open).
   * Loading again replaces both demo trips. Returns the first trip.
   */
  async loadDemoTrip(): Promise<Trip> {
    const store = await getStore();
    const me = Session.require();
    const start = today();
    const day = (n: number) => addDaysIso(start, n);

    // Replace the demo trips this person organizes from an earlier load.
    const mine = await store.query<TripDoc>(C.trips, [{ field: 'member_ids', op: 'array-contains', value: me }]);
    for (const old of mine) {
      const isDemo = [DEMO_INVITE_CODE, DEMO_VOTE_INVITE_CODE].includes(old.invite_code ?? '') ||
        ([DEMO_TRIP_NAME, DEMO_VOTE_TRIP_NAME].includes(old.name) && old.organizer_ids.includes(me));
      if (isDemo) await deleteTripCascade(store, old);
    }
    // The friendly demo code, unless an invite code like it is already in use (another person's demo): then a fresh one.
    const freeCode = async (preferred: string): Promise<string> => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = attempt === 0 ? preferred : generateInviteCode(getRandomBytes);
        const taken = await store.get<{ trip_id: string }>(C.invites, code).catch(() => ({ trip_id: '?' }));
        if (!taken) return code;
        if (!(await store.get(C.trips, taken.trip_id).catch(() => ({ id: '?' })))) {
          await store.write([{ type: 'delete', col: C.invites, id: code }]); // left over from a deleted trip
          return code;
        }
      }
      throw new Error('No free invite code for the demo trip');
    };
    const demoCode = await freeCode(DEMO_INVITE_CODE);
    const voteCode = await freeCode(DEMO_VOTE_INVITE_CODE);

    const crew = CREW.map((p) => p.id);
    const [maya, jordan, priya, marcus, sofia, ethan] = crew;
    const people = [me, ...crew];
    const tripId = newId();
    const springId = newId();
    const [gatlinburg, chattanooga, savannah] = [newId(), newId(), newId()];

    // Batch 1: people, trips and invite codes. The rules look trips up when checking the rest, so they go first.
    const setup: Write[] = [];
    for (const person of CREW) {
      if (!(await store.get(C.profiles, person.id).catch(() => null))) {
        setup.push(setDoc(C.profiles, person.id, { display_name: person.name, created_at: new Date().toISOString() }));
      }
    }
    const trip = (id: string, fields: Row) =>
      setDoc(C.trips, id, {
        budget_cents: 0,
        stage: 'planned',
        chosen_idea_id: null,
        member_ids: [me, ...crew],
        organizer_ids: [me],
        former_ids: [],
        ...fields,
      });
    setup.push(
      trip(tripId, {
        name: DEMO_TRIP_NAME,
        destination: 'Gatlinburg, TN',
        start_date: start,
        end_date: day(3),
        budget_cents: 150000,
        invite_code: demoCode,
        chosen_idea_id: gatlinburg,
        created_at: hoursAgo(24 * 10),
      }),
      setDoc(C.invites, demoCode, { trip_id: tripId }),
      trip(springId, {
        name: DEMO_VOTE_TRIP_NAME,
        destination: '',
        start_date: day(100),
        end_date: day(105),
        budget_cents: 200000,
        invite_code: voteCode,
        stage: 'voting',
        created_at: hoursAgo(24 * 3),
      }),
      setDoc(C.invites, voteCode, { trip_id: springId }),
    );
    await store.write(setup);

    // Batch 2: everything that belongs to the trips.
    const w: Write[] = [];
    const add = (col: string, row: Row) => {
      const id = newId();
      w.push(setDoc(col, id, row));
      return id;
    };

    const activity = (d: number, title: string, time: string | null, location: string | null, notes: string | null, order: number) =>
      add(C.items, { trip_id: tripId, day: day(d), title, time, location, notes, sort_order: order, created_by: me, created_at: hoursAgo(24 * 9) });
    activity(0, 'Check in to the cabin', '16:00', 'Laurel Ridge Cabin', "Key code is in the host's message.", 1);
    activity(0, 'Dinner downtown', '19:00', 'Parkway, Gatlinburg', null, 2);
    activity(1, 'Pancake breakfast', '07:30', null, null, 1);
    const hike = activity(1, 'Alum Cave Trail hike', '08:30', 'Alum Cave trailhead', '5 miles round trip. Bring water and a snack.', 2);
    const rafting = activity(2, 'Whitewater rafting', '10:00', 'Hartford, TN', 'Wear clothes that can get wet.', 1);
    activity(2, 'Lunch by the river', '13:30', 'Pigeon River', null, 2);
    activity(3, 'Check out', '11:00', 'Laurel Ridge Cabin', 'Leave the keys on the counter.', 1);

    const expense = (paidBy: string, description: string, cents: number, category: string, ago: number) =>
      add(C.expenses, {
        trip_id: tripId,
        paid_by: paidBy,
        description,
        amount_cents: cents,
        category,
        splits: demoSplit(cents, people),
        shares: null,
        created_at: hoursAgo(ago),
      });
    expense(me, 'Cabin, 3 nights', 48000, 'lodging', 24 * 9);
    expense(jordan, 'Rafting tickets', 21000, 'activities', 24 * 5);
    expense(maya, 'Groceries', 8655, 'food', 20);
    expense(me, 'Gas for the drive', 6240, 'transport', 3);

    const check = (title: string, category: string, assignedTo: string | null, done: boolean, ago: number, by: string) =>
      add(C.checklist, {
        trip_id: tripId,
        title,
        category,
        assigned_to: assignedTo,
        done,
        completed_by: done ? by : null,
        completed_at: done ? hoursAgo(ago - 1) : null,
        created_by: me,
        created_at: hoursAgo(ago),
      });
    check('Hiking boots', 'packing', null, true, 24 * 7, me);
    check('Rain jackets', 'packing', null, false, 24 * 7 - 1, me);
    check('Headlamps', 'packing', maya, false, 24 * 7 - 2, me);
    check('Sunscreen', 'packing', null, true, 24 * 4, maya);
    check('Download offline maps', 'todo', me, true, 24 * 6, me);
    check('Pick up snacks for the hike', 'todo', jordan, false, 24 * 6 - 1, me);
    check('Rafting reservation', 'booking', me, true, 24 * 5, me);
    check('Dinner table for Saturday', 'booking', null, false, 24 * 5 - 1, me);

    add(C.announcements, {
      trip_id: tripId,
      body: 'Welcome to the trip! We meet at the cabin at 4 PM today. Check the checklist for what to bring.',
      created_by: me,
      created_at: hoursAgo(2),
    });

    const comment = (itemId: string, by: string, body: string, ago: number) =>
      add(C.comments, { item_id: itemId, trip_id: tripId, body, created_by: by, created_at: hoursAgo(ago) });
    comment(rafting, me, 'The outfitter says to bring a change of clothes and sandals with straps.', 24);
    comment(hike, maya, 'Should we pack lunch or eat after?', 3);
    comment(hike, me, "Pack lunch, there's a great spot at the bluff.", 2);

    const chat = (by: string, body: string, ago: number, itemId: string | null = null) =>
      add(C.messages, { trip_id: tripId, body, item_id: itemId, created_by: by, created_at: hoursAgo(ago) });
    chat(maya, 'So excited! Leaving at noon.', 5);
    chat(jordan, 'I can bring the speaker.', 4);
    chat(me, 'Perfect. Big hike tomorrow, so get some sleep.', 1, hike);

    // How the group picked this trip: three ideas, one vote each (nobody voted for their own), Gatlinburg won 4 to 3.
    const idea = (id: string, trip: string, by: string, destination: string, plan: string, cents: number, ago: number) =>
      w.push(setDoc(C.ideas, id, { trip_id: trip, destination, plan, est_cost_cents: cents, created_by: by, created_at: hoursAgo(ago) }));
    const vote = (trip: string, voter: string, ideaId: string, ago: number) =>
      w.push(setDoc(C.votes, `${trip}_${voter}`, { trip_id: trip, voter_id: voter, idea_id: ideaId, created_at: hoursAgo(ago) }));
    idea(gatlinburg, tripId, maya, 'Gatlinburg, TN', 'Cabin in the mountains, a big hike, whitewater rafting.', 25000, 24 * 30);
    idea(chattanooga, tripId, me, 'Chattanooga, TN', 'Aquarium, Lookout Mountain, Rock City.', 22000, 24 * 29);
    idea(savannah, tripId, jordan, 'Savannah, GA', 'Old town squares, a ghost tour, Tybee Island beach.', 30000, 24 * 29);
    vote(tripId, me, gatlinburg, 24 * 27);
    vote(tripId, jordan, gatlinburg, 24 * 27);
    vote(tripId, maya, chattanooga, 24 * 26);
    vote(tripId, priya, gatlinburg, 24 * 26);
    vote(tripId, marcus, savannah, 24 * 26);
    vote(tripId, sofia, gatlinburg, 24 * 25);
    vote(tripId, ethan, chattanooga, 24 * 25);

    // A trip still being decided: voting is open, six of seven have voted, the presenter hasn't yet.
    const [sanDiego, miami, denver, austin] = [newId(), newId(), newId(), newId()];
    idea(sanDiego, springId, maya, 'San Diego, CA', 'Beach days, Balboa Park, the zoo, tacos in Old Town.', 45000, 70);
    idea(miami, springId, jordan, 'Miami, FL', 'South Beach, Little Havana, an Everglades airboat ride.', 52000, 60);
    idea(denver, springId, me, 'Denver, CO', 'Red Rocks, a day in the mountains, a Rockies game.', 38000, 50);
    idea(austin, springId, priya, 'Austin, TX', 'Live music, Barton Springs, the best barbecue.', 35000, 40);
    // San Diego and Miami are tied 3 to 3; the presenter's vote (or the organizer's pick) decides.
    vote(springId, maya, miami, 30);
    vote(springId, jordan, sanDiego, 28);
    vote(springId, priya, sanDiego, 26);
    vote(springId, marcus, miami, 22);
    vote(springId, sofia, sanDiego, 18);
    vote(springId, ethan, miami, 12);

    add(C.tickets, {
      trip_id: tripId,
      title: 'Rafting, group of 3',
      kind: 'attraction',
      day: day(2),
      time: '10:00',
      location: 'Hartford, TN',
      confirmation_code: 'RAFT-4821',
      seat: null,
      notes: null,
      holder_id: null,
      photo_path: null,
      created_by: me,
      created_at: hoursAgo(24 * 5),
    });

    await store.write(w);
    return TripService.getTrip(tripId);
  },
};
