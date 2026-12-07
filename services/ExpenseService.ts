import { Expense, ExpenseModel, ExpenseRow, NewExpense } from '../models/ExpenseModel';
import { TripServiceError } from './errors';
import { deleteDoc, getStore, Row, setDoc, updateDoc } from './firebase/Store';
import {
  C,
  getTrip,
  isMemberOf,
  isOrganizerOf,
  newId,
  nowIso,
  requireMember,
  sameJson,
  Session,
  TripDoc,
} from './firebase/support';

const NOT_PAYER = 'Only whoever paid, or the trip organizer, can change this expense.';
const NOT_ALLOWED = 'You can only add or change expenses you paid for. The trip organizer can do it for anyone.';

const invalid = (message: string) => new TripServiceError('invalid_split', message);
const BAD_TOTAL = "The split doesn't add up to the amount. Check it and try again.";

const isWhole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);

/** Whoever paid and everyone in the split must be on the trip, and the amounts must add up. */
function validate(trip: TripDoc, expense: NewExpense): void {
  if (!trip.member_ids.includes(expense.paidBy)) throw invalid('Whoever paid has to be on the trip.');
  const splits = expense.splits as Record<string, unknown> | null;
  if (!splits || typeof splits !== 'object' || Array.isArray(splits)) throw invalid(BAD_TOTAL);
  let total = 0;
  let count = 0;
  for (const [person, value] of Object.entries(splits)) {
    if (!isWhole(value) || value < 0) throw invalid(BAD_TOTAL);
    if (!trip.member_ids.includes(person)) {
      throw invalid('Someone in the split has left the trip. Refresh and try again.');
    }
    total += value;
    count += 1;
  }
  if (count === 0 || total !== expense.amountCents) throw invalid(BAD_TOTAL);
  if (expense.shares) {
    for (const [person, value] of Object.entries(expense.shares)) {
      if (!(person in splits) || !isWhole(value) || value < 0 || value > 99) throw invalid(BAD_TOTAL);
    }
  }
}

const body = (expense: NewExpense) => ({
  paid_by: expense.paidBy,
  description: expense.description,
  amount_cents: expense.amountCents,
  category: expense.category,
  splits: expense.splits,
  shares: expense.shares ?? null,
});

export const ExpenseService = {
  /** Every expense on a trip, newest first. Any member may read them. */
  async listByTrip(tripId: string): Promise<Expense[]> {
    const store = await getStore();
    if (!isMemberOf(await getTrip(store, tripId), Session.get())) return [];
    const rows = await store.query<ExpenseRow>(C.expenses, [{ field: 'trip_id', op: '==', value: tripId }]);
    return ExpenseModel.sort(rows.map(ExpenseModel.fromRow));
  },

  /** Log an expense. You can log what you paid; an organizer can log it for anyone. */
  async create(tripId: string, expense: NewExpense): Promise<Expense> {
    const store = await getStore();
    const { uid, trip } = await requireMember(store, tripId);
    if (expense.paidBy !== uid && !isOrganizerOf(trip, uid)) throw new TripServiceError('not_permitted', NOT_ALLOWED);
    validate(trip, expense);
    const id = newId();
    const row = { id, trip_id: tripId, ...body(expense), created_at: nowIso() };
    await store.write([setDoc(C.expenses, id, row as Row)]);
    return ExpenseModel.fromRow(row as ExpenseRow);
  },

  /** Change an expense. Only the payer or an organizer may. */
  async update(id: string, expense: NewExpense): Promise<Expense> {
    const store = await getStore();
    const gone = new TripServiceError('expense_not_found', 'That expense was removed, so it can no longer be changed.');
    const existing = await store.get<ExpenseRow>(C.expenses, id).catch(() => null);
    if (!existing) throw gone;
    const trip = await getTrip(store, existing.trip_id).catch(() => null);
    const uid = Session.get();
    if (!trip || !isMemberOf(trip, uid)) throw gone;
    const organizer = isOrganizerOf(trip, uid);
    if ((existing.paid_by !== uid && !organizer) || (expense.paidBy !== uid && !organizer)) {
      throw new TripServiceError('not_permitted', NOT_ALLOWED);
    }
    const unchanged =
      existing.paid_by === expense.paidBy &&
      existing.amount_cents === expense.amountCents &&
      sameJson(existing.splits, expense.splits) &&
      sameJson(existing.shares ?? null, expense.shares ?? null);
    // Someone in an old split may have left since: editing only the wording must still work.
    if (!unchanged) validate(trip, expense);
    await store.write([updateDoc(C.expenses, id, body(expense))]);
    return ExpenseModel.fromRow((await store.get<ExpenseRow>(C.expenses, id))!);
  },

  /** Delete an expense. Only the payer or a trip organizer may. */
  async remove(id: string): Promise<void> {
    const store = await getStore();
    const existing = await store.get<ExpenseRow>(C.expenses, id).catch(() => null);
    const trip = existing ? await getTrip(store, existing.trip_id).catch(() => null) : null;
    const uid = Session.get();
    const allowed = existing && isMemberOf(trip, uid) && (existing.paid_by === uid || isOrganizerOf(trip, uid));
    if (!allowed) throw new TripServiceError('not_permitted', NOT_PAYER);
    await store.write([deleteDoc(C.expenses, id)]);
  },
};
