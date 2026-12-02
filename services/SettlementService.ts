import { NewSettlement, Settlement, SettlementModel, SettlementRow } from '../models/SettlementModel';
import { Db, getDatabase } from './db/Database';
import { isMember, isOrganizer, newId, nowIso, requireMember, Session } from './db/support';
import { TripServiceError } from './errors';

const NOT_INVOLVED = 'Only the person who was paid, or the trip organizer, can record a payment. Either person can undo one.';

/** Someone who left a trip can still be paid back while they appear in its expenses or payments. */
async function onTripOrLedger(db: Db, tripId: string, person: string): Promise<boolean> {
  if (await isMember(db, tripId, person)) return true;
  const inLedger = await db.first(
    `SELECT 1 AS ok FROM expenses e WHERE e.trip_id = ? AND (e.paid_by = ? OR EXISTS (SELECT 1 FROM json_each(e.splits) j WHERE j.key = ?))
     UNION ALL
     SELECT 1 FROM settlements s WHERE s.trip_id = ? AND (s.from_user = ? OR s.to_user = ?)`,
    [tripId, person, person, tripId, person, person],
  );
  return inLedger !== null;
}

export const SettlementService = {
  /** Every recorded payment on a trip, newest first. Any member may read them. */
  async listByTrip(tripId: string): Promise<Settlement[]> {
    const db = await getDatabase();
    if (!(await isMember(db, tripId, Session.get()))) return [];
    const rows = await db.all<SettlementRow>('SELECT * FROM settlements WHERE trip_id = ? ORDER BY created_at DESC', [
      tripId,
    ]);
    return SettlementModel.sort(rows.map(SettlementModel.fromRow));
  },

  /** Record that `fromUser` paid `toUser`. */
  async create(tripId: string, payment: NewSettlement): Promise<Settlement> {
    const db = await getDatabase();
    const uid = await requireMember(db, tripId, NOT_INVOLVED);
    if (payment.toUser !== uid && !(await isOrganizer(db, tripId, uid))) {
      throw new TripServiceError('not_permitted', NOT_INVOLVED);
    }
    const id = newId();
    await db.transaction(async () => {
      for (const person of [payment.fromUser, payment.toUser]) {
        if (!(await onTripOrLedger(db, tripId, person))) {
          throw new TripServiceError(
            'invalid_split',
            'Both people have to be part of this trip or its expenses. Refresh and try again.',
          );
        }
      }
      await db.run(
        'INSERT INTO settlements (id, trip_id, from_user, to_user, amount_cents, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [id, tripId, payment.fromUser, payment.toUser, payment.amountCents, nowIso()],
      );
    });
    return SettlementModel.fromRow((await db.first<SettlementRow>('SELECT * FROM settlements WHERE id = ?', [id]))!);
  },

  /** Undo a recorded payment. */
  async remove(id: string): Promise<void> {
    const db = await getDatabase();
    const row = await db.first<{ trip_id: string; from_user: string; to_user: string }>(
      'SELECT trip_id, from_user, to_user FROM settlements WHERE id = ?',
      [id],
    );
    const uid = Session.get();
    const allowed =
      row &&
      (await isMember(db, row.trip_id, uid)) &&
      (row.from_user === uid || row.to_user === uid || (await isOrganizer(db, row.trip_id, uid)));
    if (!allowed) throw new TripServiceError('not_permitted', NOT_INVOLVED);
    await db.transaction(() => db.run('DELETE FROM settlements WHERE id = ?', [id]));
  },
};
