import { randomUUID } from 'node:crypto';
import { setAuthBackend } from '../firebase/authPort';
import { getStore, setStore } from '../firebase/Store';
import { createMemoryAuth } from '../firebase/testing/memoryAuth';
import { createMemoryStore } from '../firebase/testing/memoryStore';
import { AuthService } from '../AuthService';
import { ChatService } from '../ChatService';
import { ChecklistService } from '../ChecklistService';
import { CommunicationService } from '../CommunicationService';
import { DemoService, demoSplit } from '../DemoService';
import { ExpenseService } from '../ExpenseService';
import { IdeaService } from '../IdeaService';
import { SettlementService } from '../SettlementService';
import { TicketPhotoService } from '../TicketPhotoService';
import { TicketService } from '../TicketService';
import { TripService } from '../TripService';

jest.mock('expo-crypto', () => {
  const { randomBytes, randomUUID } = jest.requireActual('node:crypto');
  return {
    randomUUID: () => randomUUID(),
    getRandomBytes: (n: number) => new Uint8Array(randomBytes(n)),
  };
});
// No phone files in tests: photos always come from the database.
jest.mock('../TicketPhotoFiles', () => ({
  TicketPhotoFiles: { supported: false, find: () => null, write: () => {}, remove: () => {}, removeTrip: () => {} },
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const trip = { name: 'Lisbon', destination: 'Portugal', startDate: '2026-06-10', endDate: '2026-06-14', budgetCents: 0 };
const item = { day: '2026-06-11', title: 'Tram 28', time: '09:30', location: null, notes: null };

async function signUp(name: string) {
  await AuthService.signUp({ displayName: name, email: `${name.toLowerCase()}@example.test`, password: 'pw-12345' });
  return (await AuthService.getCurrentUser())!.id;
}
async function signInAs(name: string) {
  await AuthService.signIn({ email: `${name.toLowerCase()}@example.test`, password: 'pw-12345' });
}

beforeEach(() => {
  setStore(createMemoryStore());
  setAuthBackend(createMemoryAuth());
});

describe('accounts', () => {
  it('signs up, rejects a duplicate and a wrong password, and remembers the login', async () => {
    const id = await signUp('Sam');
    expect(await AuthService.getDisplayName(id)).toBe('Sam');
    await expect(
      AuthService.signUp({ displayName: 'Other', email: 'SAM@example.test', password: 'pw-12345' }),
    ).rejects.toThrow('already exists');
    await AuthService.signOut();
    expect(await AuthService.getCurrentUser()).toBeNull();
    await expect(AuthService.signIn({ email: 'sam@example.test', password: 'wrong' })).rejects.toThrow('Incorrect');
    await signInAs('Sam');
    expect((await AuthService.getCurrentUser())?.id).toBe(id);
  });

  it('changes the display name', async () => {
    const id = await signUp('Sam');
    await AuthService.updateDisplayName(id, 'Samantha');
    expect(await AuthService.getDisplayName(id)).toBe('Samantha');
  });
});

describe('trips', () => {
  it('creates a trip with an organizer and an invite code, and lets another account join', async () => {
    const sam = await signUp('Sam');
    const created = await TripService.createTrip(trip);
    expect(created.inviteCode).toMatch(/^[A-Z0-9]{6}$/);
    expect(created.members).toEqual([{ userId: sam, role: 'organizer', displayName: 'Sam' }]);

    await AuthService.signOut();
    const alex = await signUp('Alex');
    await expect(TripService.getTrip(created.id)).rejects.toMatchObject({ code: 'trip_not_found' });
    const joined = await TripService.joinTripByCode(created.inviteCode!);
    expect(joined.members.map((m) => m.userId).sort()).toEqual([sam, alex].sort());
    await expect(TripService.joinTripByCode(created.inviteCode!)).rejects.toMatchObject({ code: 'already_member' });
    await expect(TripService.joinTripByCode('ZZZZZZ')).rejects.toMatchObject({ code: 'invite_not_found' });
    await expect(TripService.update(created.id, { name: 'Nope' })).rejects.toMatchObject({ code: 'not_permitted' });
  });

  it('keeps an organizer, and changes the invite code when someone else is removed', async () => {
    const sam = await signUp('Sam');
    const created = await TripService.createTrip(trip);
    await AuthService.signOut();
    const alex = await signUp('Alex');
    await TripService.joinTripByCode(created.inviteCode!);
    await AuthService.signOut();
    await signInAs('Sam');

    await expect(TripService.removeMember(created.id, sam)).rejects.toMatchObject({ code: 'last_organizer' });
    await TripService.removeMember(created.id, alex);
    const after = await TripService.getTrip(created.id);
    expect(after.members).toHaveLength(1);
    expect(after.inviteCode).not.toBe(created.inviteCode);
  });

  it('refuses date changes that strand activities', async () => {
    await signUp('Sam');
    const created = await TripService.createTrip(trip);
    await TripService.addItineraryItem(created.id, item, 1);
    await expect(TripService.update(created.id, { startDate: '2026-06-12' })).rejects.toMatchObject({
      code: 'activities_outside_dates',
    });
    await expect(
      TripService.addItineraryItem(created.id, { ...item, day: '2026-07-01' }, 2),
    ).rejects.toMatchObject({ code: 'day_outside_trip' });
  });

  it('reorders activities and deletes a trip with everything in it', async () => {
    await signUp('Sam');
    const created = await TripService.createTrip(trip);
    const a = await TripService.addItineraryItem(created.id, item, 1);
    const b = await TripService.addItineraryItem(created.id, { ...item, title: 'Fado' }, 2);
    await TripService.reorderItems(created.id, item.day, [b.id, a.id]);
    expect((await TripService.getItineraryItems(created.id)).map((i) => i.title)).toEqual(['Fado', 'Tram 28']);
    await CommunicationService.addComment(a.id, 'Bring a hat');
    await TripService.remove(created.id);
    expect(await TripService.getMyTrips((await AuthService.getCurrentUser())!.id)).toEqual([]);
    const store = await getStore();
    expect(await store.query('activity_comments', [])).toEqual([]);
    expect(await store.get('invites', created.inviteCode!)).toBeNull();
  });
});

describe('money', () => {
  it('validates splits and who may edit', async () => {
    const sam = await signUp('Sam');
    const created = await TripService.createTrip(trip);
    await AuthService.signOut();
    const alex = await signUp('Alex');
    await TripService.joinTripByCode(created.inviteCode!);

    const expense = {
      paidBy: alex,
      description: 'Dinner',
      amountCents: 3000,
      category: 'food' as const,
      splits: { [alex]: 1500, [sam]: 1500 },
      shares: null,
    };
    const saved = await ExpenseService.create(created.id, expense);
    expect(saved.splits).toEqual(expense.splits);

    await expect(
      ExpenseService.create(created.id, { ...expense, splits: { [alex]: 1000, [sam]: 1500 } }),
    ).rejects.toMatchObject({ code: 'invalid_split' });
    await expect(ExpenseService.create(created.id, { ...expense, paidBy: sam })).rejects.toMatchObject({
      code: 'not_permitted',
    });
    await expect(
      ExpenseService.create(created.id, { ...expense, splits: { [alex]: 1500, [randomUUID()]: 1500 } }),
    ).rejects.toMatchObject({ code: 'invalid_split' });

    // Organizer Sam can change Alex's expense; reading back keeps the numbers.
    await AuthService.signOut();
    await signInAs('Sam');
    const edited = await ExpenseService.update(saved.id, { ...expense, description: 'Late dinner' });
    expect(edited.description).toBe('Late dinner');

    // Recording a payment, and the person who left still has a name.
    const payment = await SettlementService.create(created.id, { fromUser: alex, toUser: sam, amountCents: 1500 });
    expect((await SettlementService.listByTrip(created.id)).map((s) => s.id)).toEqual([payment.id]);
    await TripService.removeMember(created.id, alex);
    const [after] = await TripService.getMyTrips(sam);
    expect(after.formerMembers).toEqual([{ userId: alex, displayName: 'Alex' }]);
    await SettlementService.remove(payment.id);
  });
});

describe('checklist, messages, tickets', () => {
  it('ticks items with who and when, and enforces assignees', async () => {
    const sam = await signUp('Sam');
    const created = await TripService.createTrip(trip);
    const entry = await ChecklistService.create(created.id, { title: 'Passport', category: 'packing', assignedTo: sam });
    expect(entry.done).toBe(false);
    const done = await ChecklistService.setDone(entry.id, true);
    expect(done.done).toBe(true);
    expect(done.completedBy).toBe(sam);
    expect((await ChecklistService.setDone(entry.id, false)).completedAt).toBeNull();
    await expect(
      ChecklistService.create(created.id, { title: 'Hat', category: 'packing', assignedTo: randomUUID() }),
    ).rejects.toMatchObject({ code: 'invalid_assignee' });
    await ChecklistService.remove(entry.id);
  });

  it('posts announcements (organizers only) and chat', async () => {
    await signUp('Sam');
    const created = await TripService.createTrip(trip);
    await CommunicationService.postAnnouncement(created.id, 'Meet at 8');
    const message = await ChatService.send(created.id, 'On my way', null);
    expect((await ChatService.list(created.id)).map((m) => m.id)).toEqual([message.id]);
    await expect(ChatService.send(created.id, 'x', randomUUID())).rejects.toMatchObject({ code: 'item_not_found' });
    await AuthService.signOut();
    await signUp('Alex');
    await expect(CommunicationService.postAnnouncement(created.id, 'Hi')).rejects.toMatchObject({ code: 'not_permitted' });
  });

  it('keeps tickets within a week of the trip and points photos at their own folder', async () => {
    const sam = await signUp('Sam');
    const created = await TripService.createTrip(trip);
    const input = {
      title: 'TP1234',
      kind: 'flight' as const,
      day: '2026-06-05',
      time: null,
      location: null,
      code: 'ABC123',
      seat: null,
      notes: null,
      holderId: sam,
    };
    const ticket = await TicketService.create(created.id, input);
    await expect(TicketService.create(created.id, { ...input, day: '2026-05-01' })).rejects.toMatchObject({
      code: 'day_outside_trip',
    });
    const withPhoto = await TicketService.setPhotoPath(ticket.id, `${created.id}/${ticket.id}/a.jpg`);
    expect(withPhoto.photoPath).toBe(`${created.id}/${ticket.id}/a.jpg`);
    await expect(TicketService.setPhotoPath(ticket.id, 'other/folder/a.jpg')).rejects.toThrow();
  });

  it('saves a photo in the database so other members see it, and deletes it with the trip', async () => {
    await signUp('Sam');
    const created = await TripService.createTrip(trip);
    const ticket = await TicketService.create(created.id, {
      title: 'Train',
      kind: 'transit',
      day: '2026-06-11',
      time: null,
      location: null,
      code: null,
      seat: null,
      notes: null,
      holderId: null,
    });
    const photo = { uri: 'file:///x.jpg', base64: '/9j/AAAA', mimeType: 'image/jpeg', extension: 'jpg' };
    const path = await TicketPhotoService.upload(created.id, ticket.id, photo);
    await TicketService.setPhotoPath(ticket.id, path);

    await AuthService.signOut();
    await signUp('Alex');
    await TripService.joinTripByCode(created.inviteCode!);
    expect(await TicketPhotoService.link(path)).toBe('data:image/jpeg;base64,/9j/AAAA');

    await AuthService.signOut();
    await signInAs('Sam');
    await TripService.remove(created.id);
    expect(await (await getStore()).query('ticket_photos', [])).toEqual([]);
  });
});

describe('deleting an account', () => {
  it('is refused for the only organizer of a shared trip, then removes solo trips', async () => {
    const sam = await signUp('Sam');
    const shared = await TripService.createTrip(trip);
    await TripService.createTrip({ ...trip, name: 'Solo trip' });
    await AuthService.signOut();
    await signUp('Alex');
    await TripService.joinTripByCode(shared.inviteCode!);
    await AuthService.signOut();
    await signInAs('Sam');

    await expect(AuthService.deleteAccount()).rejects.toThrow('only organizer');
    const alex = (await (await getStore()).query<{ id: string; member_ids: string[] }>('trips', [])).find(
      (t) => t.id === shared.id,
    )!.member_ids[1];
    await TripService.makeOrganizer(shared.id, alex);
    await AuthService.deleteAccount();
    expect(await AuthService.getCurrentUser()).toBeNull();
    const store = await getStore();
    expect((await store.query<{ name: string }>('trips', [])).map((t) => t.name)).toEqual(['Lisbon']);
    expect(await store.get('profiles', sam)).toBeNull();
  });
});

describe('demo trip', () => {
  it('splits cents so they always add up', () => {
    expect(Object.values(demoSplit(8655, ['a', 'b', 'c'])).reduce((x, y) => x + y, 0)).toBe(8655);
  });

  it('loads a full trip, and loading again replaces it', async () => {
    const sam = await signUp('Sam');
    const first = await DemoService.loadDemoTrip();
    expect(first.inviteCode).toBe('DEMO26');
    expect(first.members.map((m) => m.displayName).sort()).toEqual(['Ethan', 'Jordan', 'Marcus', 'Maya', 'Priya', 'Sam', 'Sofia']);
    expect(await ExpenseService.listByTrip(first.id)).toHaveLength(4);
    expect((await TripService.getItineraryItems(first.id)).length).toBeGreaterThan(5);
    expect(await ChatService.list(first.id)).toHaveLength(3);

    const second = await DemoService.loadDemoTrip();
    expect(second.id).not.toBe(first.id);
    const mine = await TripService.getMyTrips(sam);
    expect(mine).toHaveLength(2);
    expect(mine.map((t) => t.id)).toContain(second.id);
    const spring = mine.find((t) => t.inviteCode === 'VOTE27')!;
    expect(spring.stage).toBe('voting');
    const board = await IdeaService.getBoard(spring.id);
    expect(board.ideas.map((i) => i.votes)).toEqual([3, 3, 0, 0]);
    expect(board.votedCount).toBe(6);
    expect(board.myVoteIdeaId).toBeNull();
    expect((await IdeaService.getBoard(second.id)).chosenIdeaId).not.toBeNull();
    const store = await getStore();
    expect((await store.query('profiles', [])).filter((p) => String((p as { id: string }).id).startsWith('demo-'))).toHaveLength(6);
  });
});

describe('planning stage', () => {
  const idea = (destination: string) => ({ destination, plan: 'Beach day', estCostCents: 40000 });

  it('collects ideas, votes without self-votes, and turns the winner into the destination', async () => {
    const sam = await signUp('Sam');
    const created = await TripService.createTrip({ ...trip, destination: '', stage: 'ideas' });
    expect(created.stage).toBe('ideas');
    expect(created.destination).toBe('');
    await IdeaService.addIdea(created.id, idea('San Diego'));
    await expect(IdeaService.startVoting(created.id)).rejects.toMatchObject({ code: 'not_enough_ideas' });

    await AuthService.signOut();
    const alex = await signUp('Alex');
    await TripService.joinTripByCode(created.inviteCode!);
    await IdeaService.addIdea(created.id, idea('Miami'));
    await expect(IdeaService.startVoting(created.id)).rejects.toMatchObject({ code: 'not_permitted' });
    await AuthService.signOut();
    await signInAs('Sam');
    expect((await IdeaService.startVoting(created.id)).stage).toBe('voting');
    await expect(IdeaService.addIdea(created.id, idea('Denver'))).rejects.toMatchObject({ code: 'ideas_closed' });

    const board = await IdeaService.getBoard(created.id);
    // Ideas added in the same millisecond have no set order, so find them by name.
    const [sd, miami] = ['San Diego', 'Miami'].map((name) => board.ideas.find((i) => i.destination === name)!);
    expect(sd.createdBy).toBe(sam);
    expect(miami.createdBy).toBe(alex);
    await expect(IdeaService.vote(created.id, sd.id)).rejects.toMatchObject({ code: 'own_idea' });
    await IdeaService.vote(created.id, miami.id);

    await AuthService.signOut();
    await signInAs('Alex');
    await IdeaService.vote(created.id, sd.id);
    expect((await IdeaService.getBoard(created.id)).votedCount).toBe(2);

    // One vote each: a tie the organizer must break.
    await AuthService.signOut();
    await signInAs('Sam');
    await expect(IdeaService.closeVoting(created.id)).rejects.toMatchObject({ code: 'vote_tie' });
    const done = await IdeaService.closeVoting(created.id, miami.id);
    expect(done.stage).toBe('planned');
    expect(done.destination).toBe('Miami');
    expect((await IdeaService.getBoard(created.id)).chosenIdeaId).toBe(miami.id);
  });

  it('lets a member move their vote, and only the author or organizer remove an idea', async () => {
    await signUp('Sam');
    const created = await TripService.createTrip({ ...trip, stage: 'ideas' });
    await IdeaService.addIdea(created.id, idea('A'));
    await IdeaService.addIdea(created.id, idea('B'));
    await IdeaService.addIdea(created.id, idea('C'));
    await AuthService.signOut();
    await signUp('Alex');
    await TripService.joinTripByCode(created.inviteCode!);
    // Ideas added in the same millisecond have no set order, so find them by name.
    const ideas = (await IdeaService.getBoard(created.id)).ideas;
    const [a, b, c] = ['A', 'B', 'C'].map((name) => ideas.find((i) => i.destination === name)!);
    await expect(IdeaService.deleteIdea(c.id)).rejects.toMatchObject({ code: 'not_permitted' });
    await AuthService.signOut();
    await signInAs('Sam');
    await IdeaService.deleteIdea(c.id);
    await IdeaService.startVoting(created.id);
    await AuthService.signOut();
    await signInAs('Alex');
    await IdeaService.vote(created.id, a.id);
    await IdeaService.vote(created.id, b.id);
    const board = await IdeaService.getBoard(created.id);
    expect(board.ideas.find((i) => i.id === a.id)!.votes).toBe(0);
    expect(board.ideas.find((i) => i.id === b.id)!.votes).toBe(1);
    expect(board.myVoteIdeaId).toBe(b.id);
    await AuthService.signOut();
    await signInAs('Sam');
    expect((await IdeaService.closeVoting(created.id)).destination).toBe('B');
  });
});