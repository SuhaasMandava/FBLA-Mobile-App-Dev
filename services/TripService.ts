import { getRandomBytes } from 'expo-crypto';
import { ItineraryItem, ItineraryItemRow, ItineraryModel, NewItineraryItem } from '../models/ItineraryModel';
import { FormerMemberRow, NewTrip, Trip, TripModel, TripRow } from '../models/TripModel';
import { generateInviteCode } from '../utils/inviteCode';
import { TripServiceError } from './errors';
import {
  arrayRemove,
  arrayUnion,
  deleteDoc,
  getStore,
  Row,
  setDoc,
  Store,
  updateDoc,
  Write,
} from './firebase/Store';
import {
  C,
  deleteTripCascade,
  getTrip,
  isAuthorOrOrganizer,
  isMemberOf,
  isOrganizerOf,
  newId,
  nowIso,
  requireMember,
  Session,
  TripDoc,
} from './firebase/support';

const MAX_INVITE_ATTEMPTS = 5;
const NOT_ORGANIZER = 'Only the trip organizer can do that.';

/** Display names for these people, looked up once each. A missing profile just means no name. */
async function loadNames(store: Store, ids: string[]): Promise<Map<string, string | null>> {
  const unique = [...new Set(ids)];
  const profiles = await Promise.all(
    unique.map((id) => store.get<{ display_name: string | null }>(C.profiles, id).catch(() => null)),
  );
  return new Map(unique.map((id, i) => [id, profiles[i]?.display_name ?? null]));
}

/** Trips with their member lists, shaped like the rows the app has always read. */
async function loadTripRows(store: Store, trips: TripDoc[]): Promise<TripRow[]> {
  const names = await loadNames(store, trips.flatMap((t) => t.member_ids));
  return [...trips]
    .sort((a, b) => a.start_date.localeCompare(b.start_date) || a.id.localeCompare(b.id))
    .map((t) => ({
      id: t.id,
      name: t.name,
      destination: t.destination,
      start_date: t.start_date,
      end_date: t.end_date,
      budget_cents: t.budget_cents,
      invite_code: t.invite_code,
      stage: t.stage,
      trip_members: t.member_ids.map((userId) => ({
        user_id: userId,
        role: t.organizer_ids.includes(userId) ? ('organizer' as const) : ('member' as const),
        profiles: { display_name: names.get(userId) ?? null },
      })),
    }));
}

/** People who left a trip but still appear in its expenses or payments (only their names are needed). */
async function getFormerMembers(store: Store, trips: TripDoc[]): Promise<FormerMemberRow[]> {
  const rows: FormerMemberRow[] = [];
  const withLeavers = trips.filter((t) => t.former_ids?.length);
  const names = await loadNames(store, withLeavers.flatMap((t) => t.former_ids));
  for (const trip of withLeavers) {
    const filter = [{ field: 'trip_id', op: '==' as const, value: trip.id }];
    const [expenses, settlements] = await Promise.all([
      store.query<{ paid_by: string; splits: Record<string, number> }>(C.expenses, filter),
      store.query<{ from_user: string; to_user: string }>(C.settlements, filter),
    ]);
    const inLedger = new Set<string>();
    for (const e of expenses) {
      inLedger.add(e.paid_by);
      Object.keys(e.splits ?? {}).forEach((p) => inLedger.add(p));
    }
    for (const s of settlements) {
      inLedger.add(s.from_user);
      inLedger.add(s.to_user);
    }
    for (const id of trip.former_ids) {
      if (inLedger.has(id) && !trip.member_ids.includes(id)) {
        rows.push({ trip_id: trip.id, user_id: id, display_name: names.get(id) ?? null });
      }
    }
  }
  return rows;
}

/** A fresh invite code nobody else has. */
async function freshInviteCode(store: Store): Promise<string> {
  for (let attempt = 0; attempt < MAX_INVITE_ATTEMPTS; attempt++) {
    const code = generateInviteCode(getRandomBytes);
    if (!(await store.get(C.invites, code))) return code;
  }
  throw new TripServiceError('invite_generation_failed', "Couldn't create an invite code. Please try again.");
}

function assertDayInTrip(day: string, trip: { start_date: string; end_date: string } | null): void {
  if (trip && (day < trip.start_date || day > trip.end_date)) {
    throw new TripServiceError('day_outside_trip', "That day is outside the trip's dates.");
  }
}

const byTrip = (tripId: string) => [{ field: 'trip_id', op: '==' as const, value: tripId }];

export const TripService = {
  /** Trips the user belongs to, soonest first, each with its full member list. */
  async getMyTrips(userId: string): Promise<Trip[]> {
    const store = await getStore();
    const trips = await store.query<TripDoc>(C.trips, [{ field: 'member_ids', op: 'array-contains', value: userId }]);
    const rows = await loadTripRows(store, trips);
    const former = await getFormerMembers(store, trips);
    return TripModel.withFormerMembers(rows.map(TripModel.fromRow), former);
  },

  async getTrip(id: string): Promise<Trip> {
    const store = await getStore();
    const trip = await getTrip(store, id).catch(() => null); // not a member: Firestore refuses the read
    if (trip && isMemberOf(trip, Session.get())) {
      const [row] = await loadTripRows(store, [trip]);
      return TripModel.fromRow(row);
    }
    throw new TripServiceError('trip_not_found', "That trip doesn't exist or you're not part of it.");
  },

  /** Create a trip with a fresh invite code; the signed-in user becomes its organizer. */
  async createTrip(input: NewTrip): Promise<Trip> {
    const store = await getStore();
    const uid = Session.require();
    const id = newId();
    const code = await freshInviteCode(store);
    const stage = input.stage === 'ideas' ? 'ideas' : 'planned';
    const trip: Omit<TripDoc, 'id'> = {
      name: input.name.trim(),
      destination: stage === 'ideas' ? '' : input.destination.trim(),
      start_date: input.startDate,
      end_date: input.endDate,
      budget_cents: input.budgetCents,
      invite_code: code,
      stage,
      chosen_idea_id: null,
      created_at: nowIso(),
      member_ids: [uid],
      organizer_ids: [uid],
      former_ids: [],
    };
    await store.write([setDoc(C.trips, id, trip), setDoc(C.invites, code, { trip_id: id })]);
    return TripService.getTrip(id);
  },

  /** Join the trip with this (already normalized) invite code as a regular member. */
  async joinTripByCode(code: string): Promise<Trip> {
    const store = await getStore();
    const uid = Session.require();
    const normalized = code.trim().toUpperCase();
    const invite = normalized ? await store.get<{ trip_id: string }>(C.invites, normalized).catch(() => null) : null;
    if (!invite) throw new TripServiceError('invite_not_found', 'No trip matches that invite code. Check it and try again.');
    // A person who isn't on the trip can't read it, so ask which trips are theirs instead.
    const mine = await store.query<TripDoc>(C.trips, [{ field: 'member_ids', op: 'array-contains', value: uid }]);
    if (mine.some((t) => t.id === invite.trip_id)) {
      throw new TripServiceError('already_member', "You're already part of this trip.");
    }
    // `join_code` is the proof the rules check: only someone holding the code can add themselves.
    await store.write([updateDoc(C.trips, invite.trip_id, { member_ids: arrayUnion(uid), join_code: normalized })]);
    return TripService.getTrip(invite.trip_id);
  },

  /** Organizers only. */
  async update(id: string, patch: Partial<NewTrip>): Promise<Trip> {
    const store = await getStore();
    const trip = await getTrip(store, id);
    if (!isOrganizerOf(trip, Session.get())) throw new TripServiceError('not_permitted', NOT_ORGANIZER);

    const changes: Row = {};
    const add = (field: string, value: unknown) => {
      if (value !== undefined) changes[field] = value;
    };
    add('name', patch.name?.trim());
    add('destination', patch.destination?.trim());
    add('start_date', patch.startDate);
    add('end_date', patch.endDate);
    add('budget_cents', patch.budgetCents);

    if (Object.keys(changes).length > 0) {
      if (patch.startDate !== undefined || patch.endDate !== undefined) {
        const start = patch.startDate ?? trip!.start_date;
        const end = patch.endDate ?? trip!.end_date;
        const items = await store.query<{ day: string }>(C.items, byTrip(id));
        if (items.some((i) => i.day < start || i.day > end)) {
          throw new TripServiceError(
            'activities_outside_dates',
            'Some activities are planned outside those dates. Move or delete them first, then change the dates.',
          );
        }
      }
      await store.write([updateDoc(C.trips, id, changes)]);
    }
    return TripService.getTrip(id);
  },

  /** Organizers only; removes the trip with its members, itinerary, expenses, checklist and messages. */
  async remove(id: string): Promise<void> {
    const store = await getStore();
    const trip = await getTrip(store, id);
    if (!trip || !isOrganizerOf(trip, Session.get())) throw new TripServiceError('not_permitted', NOT_ORGANIZER);
    await deleteTripCascade(store, trip);
  },

  /** Every activity on a trip, in day-then-position order. */
  async getItineraryItems(tripId: string): Promise<ItineraryItem[]> {
    const store = await getStore();
    if (!isMemberOf(await getTrip(store, tripId), Session.get())) return [];
    const rows = await store.query<ItineraryItemRow>(C.items, byTrip(tripId));
    return ItineraryModel.sort(rows.map(ItineraryModel.fromRow));
  },

  /** Add an activity at `sortOrder` (its position in the day). Any member of the trip may. */
  async addItineraryItem(tripId: string, item: NewItineraryItem, sortOrder: number): Promise<ItineraryItem> {
    const store = await getStore();
    const { uid, trip } = await requireMember(store, tripId);
    assertDayInTrip(item.day, trip);
    const id = newId();
    const row: ItineraryItemRow = {
      id,
      trip_id: tripId,
      day: item.day,
      title: item.title,
      time: item.time,
      location: item.location,
      notes: item.notes,
      sort_order: sortOrder,
      created_by: uid,
      created_at: nowIso(),
    };
    await store.write([setDoc(C.items, id, row as unknown as Row)]);
    return ItineraryModel.fromRow(row);
  },

  /** Change an activity. Pass `sortOrder` when it moves to a different day so it lands at the end of that day. */
  async updateItineraryItem(id: string, patch: Partial<NewItineraryItem>, sortOrder?: number): Promise<ItineraryItem> {
    const store = await getStore();
    const gone = new TripServiceError('item_not_found', 'That activity was removed, so it can no longer be changed.');
    const existing = await store.get<ItineraryItemRow>(C.items, id).catch(() => null);
    if (!existing) throw gone;
    const trip = await getTrip(store, existing.trip_id).catch(() => null);
    if (!isMemberOf(trip, Session.get())) throw gone;

    const row = ItineraryModel.toUpdateRow(patch);
    if (sortOrder !== undefined) row.sort_order = sortOrder;
    if (Object.keys(row).length > 0) {
      if (typeof row.day === 'string' && row.day !== existing.day) assertDayInTrip(row.day, trip);
      await store.write([updateDoc(C.items, id, row)]);
    }
    return ItineraryModel.fromRow((await store.get<ItineraryItemRow>(C.items, id))!);
  },

  /** Delete an activity. Only whoever added it, or a trip organizer, may. */
  async deleteItineraryItem(id: string): Promise<void> {
    const store = await getStore();
    const existing = await store.get<ItineraryItemRow>(C.items, id).catch(() => null);
    const uid = Session.get();
    if (!existing || !uid || !(await isAuthorOrOrganizer(store, existing.trip_id, existing.created_by, uid))) {
      throw new TripServiceError('not_permitted', 'Only whoever added this activity, or the trip organizer, can delete it.');
    }
    await store.write([deleteDoc(C.items, id)]);
  },

  /** Save one day's order: `orderedIds` is every activity of that day in the wanted order. Atomic. */
  async reorderItems(tripId: string, day: string, orderedIds: string[]): Promise<void> {
    const store = await getStore();
    await requireMember(store, tripId);
    const onDay = new Set((await store.query<ItineraryItemRow>(C.items, byTrip(tripId))).filter((i) => i.day === day).map((i) => i.id));
    const writes: Write[] = [];
    orderedIds.forEach((itemId, i) => {
      if (onDay.has(itemId)) writes.push(updateDoc(C.items, itemId, { sort_order: i + 1 }));
    });
    if (writes.length > 0) await store.write(writes);
  },

  /** Leave a trip (yourself) or, as organizer, remove someone else. A trip's last organizer can't go. */
  async removeMember(tripId: string, userId: string): Promise<void> {
    const store = await getStore();
    const uid = Session.require();
    const trip = await getTrip(store, tripId).catch(() => null);
    if (!trip || !trip.member_ids.includes(userId) || (userId !== uid && !isOrganizerOf(trip, uid))) {
      throw new TripServiceError(
        'not_permitted',
        "That person isn't on the trip anymore, or only the trip organizer can remove them.",
      );
    }
    if (trip.organizer_ids.includes(userId) && trip.organizer_ids.every((o) => o === userId)) {
      throw new TripServiceError(
        'last_organizer',
        'Every trip needs an organizer. Make someone else an organizer first, or delete the trip.',
      );
    }
    const change: Row = {
      member_ids: arrayRemove(userId),
      organizer_ids: arrayRemove(userId),
      former_ids: arrayUnion(userId),
    };
    const writes: Write[] = [];
    // Someone was removed by another person: change the invite code so a shared code can't bring them back.
    if (userId !== uid) {
      const code = await freshInviteCode(store);
      change.invite_code = code;
      writes.push(setDoc(C.invites, code, { trip_id: tripId }));
      if (trip.invite_code) writes.push(deleteDoc(C.invites, trip.invite_code));
    }
    writes.push(updateDoc(C.trips, tripId, change));
    await store.write(writes);
  },

  /** Organizers only: give another member the organizer role. */
  async makeOrganizer(tripId: string, userId: string): Promise<void> {
    const store = await getStore();
    const trip = await getTrip(store, tripId).catch(() => null);
    if (!isOrganizerOf(trip, Session.get())) throw new TripServiceError('not_permitted', NOT_ORGANIZER);
    if (!trip!.member_ids.includes(userId)) {
      throw new TripServiceError('member_not_found', "That person isn't on the trip anymore.");
    }
    await store.write([updateDoc(C.trips, tripId, { organizer_ids: arrayUnion(userId) })]);
  },
};
