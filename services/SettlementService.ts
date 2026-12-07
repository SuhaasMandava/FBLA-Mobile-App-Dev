import { ExpenseRow } from '../models/ExpenseModel';
import { NewSettlement, Settlement, SettlementModel, SettlementRow } from '../models/SettlementModel';
import { TripServiceError } from './errors';
import { deleteDoc, getStore, Row, setDoc, Store } from './firebase/Store';
import { C, getTrip, isMemberOf, isOrganizerOf, newId, nowIso, requireMember, Session, TripDoc } from './firebase/support';

const NOT_INVOLVED = 'Only the person who was paid, or the trip organizer, can record a payment. Either person can undo one.';

/** Someone who left a trip can still be paid back while they appear in its expenses or payments. */
async function onTripOrLedger(store: Store, trip: TripDoc, person: string): Promise<boolean> {
  if (trip.member_ids.includes(person)) return true;
  const filter = [{ field: 'trip_id', op: '==' as const, value: trip.id }];
  const expenses = await store.query<ExpenseRow>(C.expenses, filter);
  if (expenses.some((e) => e.paid_by === person || person in (e.splits ?? {}))) return true;
  const settlements = await store.query<SettlementRow>(C.settlements, filter);
  return settlements.some((s) => s.from_user === person || s.to_user === person);
}

export const SettlementService = {
  /** Every recorded payment on a trip, newest first. Any member may read them. */
  async listByTrip(tripId: string): Promise<Settlement[]> {
    const store = await getStore();
    if (!isMemberOf(await getTrip(store, tripId), Session.get())) return [];
    const rows = await store.query<SettlementRow>(C.settlements, [{ field: 'trip_id', op: '==', value: tripId }]);
    return SettlementModel.sort(rows.map(SettlementModel.fromRow));
  },

  /** Record that `fromUser` paid `toUser`. */
  async create(tripId: string, payment: NewSettlement): Promise<Settlement> {
    const store = await getStore();
    const { uid, trip } = await requireMember(store, tripId, NOT_INVOLVED);
    if (payment.toUser !== uid && !isOrganizerOf(trip, uid)) throw new TripServiceError('not_permitted', NOT_INVOLVED);
    for (const person of [payment.fromUser, payment.toUser]) {
      if (!(await onTripOrLedger(store, trip, person))) {
        throw new TripServiceError(
          'invalid_split',
          'Both people have to be part of this trip or its expenses. Refresh and try again.',
        );
      }
    }
    const id = newId();
    const row: SettlementRow = {
      id,
      trip_id: tripId,
      from_user: payment.fromUser,
      to_user: payment.toUser,
      amount_cents: payment.amountCents,
      created_at: nowIso(),
    };
    await store.write([setDoc(C.settlements, id, row as unknown as Row)]);
    return SettlementModel.fromRow(row);
  },

  /** Undo a recorded payment. */
  async remove(id: string): Promise<void> {
    const store = await getStore();
    const row = await store.get<SettlementRow>(C.settlements, id).catch(() => null);
    const trip = row ? await getTrip(store, row.trip_id).catch(() => null) : null;
    const uid = Session.get();
    const allowed =
      row && isMemberOf(trip, uid) && (row.from_user === uid || row.to_user === uid || isOrganizerOf(trip, uid));
    if (!allowed) throw new TripServiceError('not_permitted', NOT_INVOLVED);
    await store.write([deleteDoc(C.settlements, id)]);
  },
};
