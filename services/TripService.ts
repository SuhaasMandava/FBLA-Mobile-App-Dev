import { getRandomBytes } from 'expo-crypto';
import { ItineraryItem, ItineraryItemRow, ItineraryModel, NewItineraryItem } from '../models/ItineraryModel';
import { FormerMemberRow, NewTrip, Trip, TripModel, TripRow } from '../models/TripModel';
import { generateInviteCode } from '../utils/inviteCode';
import { Db, getDatabase, SqlValue } from './db/Database';
import { isAuthorOrOrganizer, isMember, isOrganizer, newId, nowIso, requireMember, Session } from './db/support';
import { TripServiceError } from './errors';

const MAX_INVITE_ATTEMPTS = 5;
const NOT_ORGANIZER = 'Only the trip organizer can do that.';

interface TripBase {
  id: string;
  name: string;
  destination: string;
  start_date: string;
  end_date: string;
  budget_cents: number;
  invite_code: string | null;
  stage: 'ideas' | 'voting' | 'planned';
}

interface MemberJoin {
  trip_id: string;
  user_id: string;
  role: 'organizer' | 'member';
  display_name: string | null;
}

/** Trips with their member lists, shaped like the rows the app has always read. */
async function loadTripRows(db: Db, tripIds: string[]): Promise<TripRow[]> {
  if (tripIds.length === 0) return [];
  const marks = tripIds.map(() => '?').join(',');
  const trips = await db.all<TripBase>(
    `SELECT id, name, destination, start_date, end_date, budget_cents, invite_code, stage
       FROM trips WHERE id IN (${marks}) ORDER BY start_date, id`,
    tripIds,
  );
  const members = await db.all<MemberJoin>(
    `SELECT tm.trip_id, tm.user_id, tm.role, p.display_name
       FROM trip_members tm LEFT JOIN profiles p ON p.id = tm.user_id
      WHERE tm.trip_id IN (${marks}) ORDER BY tm.rowid`,
    tripIds,
  );
  return trips.map((t) => ({
    ...t,
    trip_members: members
      .filter((m) => m.trip_id === t.id)
      .map((m) => ({ user_id: m.user_id, role: m.role, profiles: { display_name: m.display_name } })),
  }));
}

/** People who left a trip but still appear in its expenses or payments (only their names are needed). */
async function getFormerMembers(db: Db, userId: string): Promise<FormerMemberRow[]> {
  return db.all<FormerMemberRow>(
    `WITH mine AS (SELECT trip_id FROM trip_members WHERE user_id = ?),
     ledger AS (
       SELECT e.trip_id, e.paid_by AS person FROM expenses e JOIN mine ON mine.trip_id = e.trip_id
       UNION
       SELECT e.trip_id, j.key FROM expenses e JOIN mine ON mine.trip_id = e.trip_id, json_each(e.splits) j
       UNION
       SELECT s.trip_id, s.from_user FROM settlements s JOIN mine ON mine.trip_id = s.trip_id
       UNION
       SELECT s.trip_id, s.to_user FROM settlements s JOIN mine ON mine.trip_id = s.trip_id
     )
     SELECT l.trip_id AS trip_id, p.id AS user_id, p.display_name AS display_name
       FROM ledger l JOIN profiles p ON p.id = l.person
      WHERE NOT EXISTS (SELECT 1 FROM trip_members m WHERE m.trip_id = l.trip_id AND m.user_id = l.person)`,
    [userId],
  );
}

/** A fresh invite code nobody else has. */
async function freshInviteCode(db: Db): Promise<string> {
  for (let attempt = 0; attempt < MAX_INVITE_ATTEMPTS; attempt++) {
    const code = generateInviteCode(getRandomBytes);
    if (!(await db.first('SELECT 1 AS ok FROM trips WHERE invite_code = ?', [code]))) return code;
  }
  throw new TripServiceError('invite_generation_failed', "Couldn't create an invite code. Please try again.");
}

function assertDayInTrip(day: string, trip: { start_date: string; end_date: string } | null): void {
  if (trip && (day < trip.start_date || day > trip.end_date)) {
    throw new TripServiceError('day_outside_trip', "That day is outside the trip's dates.");
  }
}

async function tripDates(db: Db, tripId: string) {
  return db.first<{ start_date: string; end_date: string }>('SELECT start_date, end_date FROM trips WHERE id = ?', [
    tripId,
  ]);
}

export const TripService = {
  /** Trips the user belongs to, soonest first, each with its full member list. */
  async getMyTrips(userId: string): Promise<Trip[]> {
    const db = await getDatabase();
    const ids = (await db.all<{ trip_id: string }>('SELECT trip_id FROM trip_members WHERE user_id = ?', [userId])).map(
      (m) => m.trip_id,
    );
    const rows = await loadTripRows(db, ids);
    const former = await getFormerMembers(db, userId);
    return TripModel.withFormerMembers(rows.map(TripModel.fromRow), former);
  },

  async getTrip(id: string): Promise<Trip> {
    const db = await getDatabase();
    if (await isMember(db, id, Session.get())) {
      const [row] = await loadTripRows(db, [id]);
      if (row) return TripModel.fromRow(row);
    }
    throw new TripServiceError('trip_not_found', "That trip doesn't exist or you're not part of it.");
  },

  /** Create a trip with a fresh invite code; the signed-in user becomes its organizer. */
  async createTrip(input: NewTrip): Promise<Trip> {
    const db = await getDatabase();
    const uid = Session.require();
    const id = newId();
    await db.transaction(async () => {
      const code = await freshInviteCode(db);
      const stage = input.stage === 'ideas' ? 'ideas' : 'planned';
      await db.run(
        `INSERT INTO trips (id, name, destination, start_date, end_date, budget_cents, invite_code, created_at, stage)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          input.name.trim(),
          stage === 'ideas' ? '' : input.destination.trim(),
          input.startDate,
          input.endDate,
          input.budgetCents,
          code,
          nowIso(),
          stage,
        ],
      );
      await db.run("INSERT INTO trip_members (trip_id, user_id, role) VALUES (?, ?, 'organizer')", [id, uid]);
    });
    return TripService.getTrip(id);
  },

  /** Join the trip with this (already normalized) invite code as a regular member. */
  async joinTripByCode(code: string): Promise<Trip> {
    const db = await getDatabase();
    const uid = Session.require();
    const trip = await db.first<{ id: string }>('SELECT id FROM trips WHERE invite_code = ?', [code.trim().toUpperCase()]);
    if (!trip) throw new TripServiceError('invite_not_found', 'No trip matches that invite code. Check it and try again.');
    if (await isMember(db, trip.id, uid)) throw new TripServiceError('already_member', "You're already part of this trip.");
    await db.transaction(() =>
      db.run("INSERT INTO trip_members (trip_id, user_id, role) VALUES (?, ?, 'member')", [trip.id, uid]),
    );
    return TripService.getTrip(trip.id);
  },

  /** Organizers only. */
  async update(id: string, patch: Partial<NewTrip>): Promise<Trip> {
    const db = await getDatabase();
    if (!(await isOrganizer(db, id, Session.get()))) throw new TripServiceError('not_permitted', NOT_ORGANIZER);

    const sets: string[] = [];
    const params: SqlValue[] = [];
    const add = (column: string, value: SqlValue | undefined) => {
      if (value !== undefined) {
        sets.push(`${column} = ?`);
        params.push(value);
      }
    };
    add('name', patch.name?.trim());
    add('destination', patch.destination?.trim());
    add('start_date', patch.startDate);
    add('end_date', patch.endDate);
    add('budget_cents', patch.budgetCents);

    if (sets.length > 0) {
      await db.transaction(async () => {
        if (patch.startDate !== undefined || patch.endDate !== undefined) {
          const current = (await tripDates(db, id))!;
          const start = patch.startDate ?? current.start_date;
          const end = patch.endDate ?? current.end_date;
          const outside = await db.first(
            'SELECT 1 AS ok FROM itinerary_items WHERE trip_id = ? AND (day < ? OR day > ?)',
            [id, start, end],
          );
          if (outside) {
            throw new TripServiceError(
              'activities_outside_dates',
              'Some activities are planned outside those dates. Move or delete them first, then change the dates.',
            );
          }
        }
        await db.run(`UPDATE trips SET ${sets.join(', ')} WHERE id = ?`, [...params, id]);
      });
    }
    return TripService.getTrip(id);
  },

  /** Organizers only; removes the trip with its members, itinerary, expenses, checklist and messages. */
  async remove(id: string): Promise<void> {
    const db = await getDatabase();
    if (!(await isOrganizer(db, id, Session.get()))) throw new TripServiceError('not_permitted', NOT_ORGANIZER);
    await db.transaction(() => db.run('DELETE FROM trips WHERE id = ?', [id]));
  },

  /** Every activity on a trip, in day-then-position order. */
  async getItineraryItems(tripId: string): Promise<ItineraryItem[]> {
    const db = await getDatabase();
    if (!(await isMember(db, tripId, Session.get()))) return [];
    const rows = await db.all<ItineraryItemRow>(
      'SELECT * FROM itinerary_items WHERE trip_id = ? ORDER BY day, sort_order, created_at',
      [tripId],
    );
    return ItineraryModel.sort(rows.map(ItineraryModel.fromRow));
  },

  /** Add an activity at `sortOrder` (its position in the day). Any member of the trip may. */
  async addItineraryItem(tripId: string, item: NewItineraryItem, sortOrder: number): Promise<ItineraryItem> {
    const db = await getDatabase();
    const uid = await requireMember(db, tripId);
    const id = newId();
    await db.transaction(async () => {
      assertDayInTrip(item.day, await tripDates(db, tripId));
      await db.run(
        `INSERT INTO itinerary_items (id, trip_id, day, title, time, location, notes, sort_order, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, tripId, item.day, item.title, item.time, item.location, item.notes, sortOrder, uid, nowIso()],
      );
    });
    return ItineraryModel.fromRow((await db.first<ItineraryItemRow>('SELECT * FROM itinerary_items WHERE id = ?', [id]))!);
  },

  /** Change an activity. Pass `sortOrder` when it moves to a different day so it lands at the end of that day. */
  async updateItineraryItem(id: string, patch: Partial<NewItineraryItem>, sortOrder?: number): Promise<ItineraryItem> {
    const db = await getDatabase();
    const gone = new TripServiceError('item_not_found', 'That activity was removed, so it can no longer be changed.');
    const existing = await db.first<ItineraryItemRow>('SELECT * FROM itinerary_items WHERE id = ?', [id]);
    if (!existing || !(await isMember(db, existing.trip_id, Session.get()))) throw gone;

    const row = ItineraryModel.toUpdateRow(patch);
    if (sortOrder !== undefined) row.sort_order = sortOrder;
    const columns = Object.keys(row);
    if (columns.length > 0) {
      await db.transaction(async () => {
        if (typeof row.day === 'string' && row.day !== existing.day) {
          assertDayInTrip(row.day, await tripDates(db, existing.trip_id));
        }
        await db.run(`UPDATE itinerary_items SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [
          ...columns.map((c) => row[c] as SqlValue),
          id,
        ]);
      });
    }
    return ItineraryModel.fromRow((await db.first<ItineraryItemRow>('SELECT * FROM itinerary_items WHERE id = ?', [id]))!);
  },

  /** Delete an activity. Only whoever added it, or a trip organizer, may. */
  async deleteItineraryItem(id: string): Promise<void> {
    const db = await getDatabase();
    const existing = await db.first<{ trip_id: string; created_by: string | null }>(
      'SELECT trip_id, created_by FROM itinerary_items WHERE id = ?',
      [id],
    );
    const uid = Session.get();
    if (!existing || !uid || !(await isAuthorOrOrganizer(db, existing.trip_id, existing.created_by, uid))) {
      throw new TripServiceError('not_permitted', 'Only whoever added this activity, or the trip organizer, can delete it.');
    }
    await db.transaction(() => db.run('DELETE FROM itinerary_items WHERE id = ?', [id]));
  },

  /** Save one day's order: `orderedIds` is every activity of that day in the wanted order. Atomic. */
  async reorderItems(tripId: string, day: string, orderedIds: string[]): Promise<void> {
    const db = await getDatabase();
    await requireMember(db, tripId);
    await db.transaction(async () => {
      for (let i = 0; i < orderedIds.length; i++) {
        await db.run('UPDATE itinerary_items SET sort_order = ? WHERE id = ? AND trip_id = ? AND day = ?', [
          i + 1,
          orderedIds[i],
          tripId,
          day,
        ]);
      }
    });
  },

  /** Leave a trip (yourself) or, as organizer, remove someone else. A trip's last organizer can't go. */
  async removeMember(tripId: string, userId: string): Promise<void> {
    const db = await getDatabase();
    const uid = Session.require();
    const notAllowed = new TripServiceError(
      'not_permitted',
      "That person isn't on the trip anymore, or only the trip organizer can remove them.",
    );
    const member = await db.first<{ role: string }>('SELECT role FROM trip_members WHERE trip_id = ? AND user_id = ?', [
      tripId,
      userId,
    ]);
    if (!member || (userId !== uid && !(await isOrganizer(db, tripId, uid)))) throw notAllowed;

    await db.transaction(async () => {
      if (member.role === 'organizer') {
        const other = await db.first(
          "SELECT 1 AS ok FROM trip_members WHERE trip_id = ? AND role = 'organizer' AND user_id <> ?",
          [tripId, userId],
        );
        if (!other) {
          throw new TripServiceError(
            'last_organizer',
            'Every trip needs an organizer. Make someone else an organizer first, or delete the trip.',
          );
        }
      }
      await db.run('DELETE FROM trip_members WHERE trip_id = ? AND user_id = ?', [tripId, userId]);
      // Someone was removed by another person: change the invite code so a shared code can't bring them back.
      if (userId !== uid) {
        await db.run('UPDATE trips SET invite_code = ? WHERE id = ?', [await freshInviteCode(db), tripId]);
      }
    });
  },

  /** Organizers only: give another member the organizer role. */
  async makeOrganizer(tripId: string, userId: string): Promise<void> {
    const db = await getDatabase();
    if (!(await isOrganizer(db, tripId, Session.get()))) throw new TripServiceError('not_permitted', NOT_ORGANIZER);
    const { changes } = await db.transaction(() =>
      db.run("UPDATE trip_members SET role = 'organizer' WHERE trip_id = ? AND user_id = ?", [tripId, userId]),
    );
    if (changes === 0) throw new TripServiceError('member_not_found', "That person isn't on the trip anymore.");
  },
};
