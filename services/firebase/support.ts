import { randomUUID } from 'expo-crypto';
import { photoIdFromPath } from '../../models/TicketPhoto';
import { TripServiceError, UserFacingError } from '../errors';
import { deleteDoc, Store, Write } from './Store';

export const newId = (): string => randomUUID();
export const nowIso = (): string => new Date().toISOString();

/** Collections (flat, one per old table). Child documents carry `trip_id`. */
export const C = {
  profiles: 'profiles',
  trips: 'trips',
  invites: 'invites',
  items: 'itinerary_items',
  expenses: 'expenses',
  settlements: 'settlements',
  checklist: 'checklist_items',
  announcements: 'trip_announcements',
  comments: 'activity_comments',
  messages: 'trip_messages',
  tickets: 'tickets',
  /** One shrunk photo per document (base64 in `data`); the ticket points at it by path. */
  photos: 'ticket_photos',
  ideas: 'trip_ideas',
  votes: 'idea_votes',
} as const;

/** Every collection that holds a trip's data, deleted along with the trip. */
export const TRIP_CHILD_COLLECTIONS = [
  C.items,
  C.expenses,
  C.settlements,
  C.checklist,
  C.announcements,
  C.comments,
  C.messages,
  C.tickets,
  C.ideas,
  C.votes,
];

/** A trip document. Membership lives in two arrays on it, so one read answers "may this person do that?". */
export interface TripDoc {
  id: string;
  name: string;
  destination: string;
  start_date: string;
  end_date: string;
  budget_cents: number;
  invite_code: string | null;
  stage: 'ideas' | 'voting' | 'planned';
  chosen_idea_id: string | null;
  created_at: string;
  /** Everyone on the trip, in the order they joined. */
  member_ids: string[];
  organizer_ids: string[];
  /** People who left. Kept so old expenses can still show their names. */
  former_ids: string[];
  /** The invite code the last joiner presented. The rules check it; nothing in the app reads it. */
  join_code?: string;
}

/** Who is signed in. Set by AuthService; every service reads it instead of asking Firebase. */
let signedInUserId: string | null = null;
export const Session = {
  set(userId: string | null): void {
    signedInUserId = userId;
  },
  get(): string | null {
    return signedInUserId;
  },
  /** The signed-in person, or a plain-language error if nobody is. */
  require(): string {
    if (!signedInUserId) throw new UserFacingError('Please sign in again.');
    return signedInUserId;
  },
};

export const getTrip = (store: Store, tripId: string) => store.get<TripDoc>(C.trips, tripId);

export const isMemberOf = (trip: TripDoc | null, userId: string | null): boolean =>
  !!trip && !!userId && trip.member_ids.includes(userId);

export const isOrganizerOf = (trip: TripDoc | null, userId: string | null): boolean =>
  !!trip && !!userId && trip.organizer_ids.includes(userId);

export async function isMember(store: Store, tripId: string, userId: string | null): Promise<boolean> {
  return isMemberOf(await getTrip(store, tripId), userId);
}

export async function isOrganizer(store: Store, tripId: string, userId: string | null): Promise<boolean> {
  return isOrganizerOf(await getTrip(store, tripId), userId);
}

/** Throw `not_permitted` unless the signed-in person is on the trip. Returns their id and the trip. */
export async function requireMember(
  store: Store,
  tripId: string,
  message = "You're not part of this trip.",
): Promise<{ uid: string; trip: TripDoc }> {
  const uid = Session.require();
  const trip = await getTrip(store, tripId);
  if (!trip || !isMemberOf(trip, uid)) throw new TripServiceError('not_permitted', message);
  return { uid, trip };
}

/** The signed-in person may change a row they wrote; organizers may change anyone's. */
export async function isAuthorOrOrganizer(
  store: Store,
  tripId: string,
  createdBy: string | null,
  uid: string,
): Promise<boolean> {
  const trip = await getTrip(store, tripId);
  if (!isMemberOf(trip, uid)) return false;
  return createdBy === uid || isOrganizerOf(trip, uid);
}

/** Add days to an ISO date (`YYYY-MM-DD`). */
export function addDaysIso(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Order-independent comparison of two JSON values (an object's keys have no order). */
export function sameJson(a: unknown, b: unknown): boolean {
  const norm = (v: unknown): unknown =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([x], [y]) => x.localeCompare(y)))
      : v;
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
}

/** Remove a trip with everything in it (its invite code, activities, money, checklist, chat, tickets, ideas). */
export async function deleteTripCascade(store: Store, trip: Pick<TripDoc, 'id' | 'invite_code'>): Promise<void> {
  // Children first: once the trip is gone, the rules can no longer tell who may delete them.
  const writes: Write[] = [];
  for (const col of TRIP_CHILD_COLLECTIONS) {
    for (const row of await store.query<{ id: string; photo_path?: string | null }>(col, [
      { field: 'trip_id', op: '==', value: trip.id },
    ])) {
      writes.push(deleteDoc(col, row.id));
      // Photos are found through their tickets, so their (large) data is never downloaded just to delete it.
      if (col === C.tickets && row.photo_path) writes.push(deleteDoc(C.photos, photoIdFromPath(row.photo_path)));
    }
  }
  if (writes.length > 0) await store.write(writes);
  const last: Write[] = [deleteDoc(C.trips, trip.id)];
  if (trip.invite_code) last.push(deleteDoc(C.invites, trip.invite_code));
  await store.write(last);
}
