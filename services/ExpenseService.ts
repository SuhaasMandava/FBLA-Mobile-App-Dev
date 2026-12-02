import { Expense, ExpenseModel, ExpenseRow, NewExpense } from '../models/ExpenseModel';
import { Db, getDatabase } from './db/Database';
import { isMember, isOrganizer, newId, nowIso, parseJson, requireMember, sameJson, Session } from './db/support';
import { TripServiceError } from './errors';

const NOT_PAYER = 'Only whoever paid, or the trip organizer, can change this expense.';
const NOT_ALLOWED = 'You can only add or change expenses you paid for. The trip organizer can do it for anyone.';

const invalid = (message: string) => new TripServiceError('invalid_split', message);
const BAD_TOTAL = "The split doesn't add up to the amount. Check it and try again.";

interface StoredExpense extends Omit<ExpenseRow, 'splits' | 'shares'> {
  splits: string;
  shares: string | null;
}

const toRow = (stored: StoredExpense): ExpenseRow => ({
  ...stored,
  splits: parseJson<Record<string, number>>(stored.splits) ?? {},
  shares: parseJson<Record<string, number>>(stored.shares),
});

const isWhole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);

/** Whoever paid and everyone in the split must be on the trip, and the amounts must add up. */
async function validate(db: Db, tripId: string, expense: NewExpense): Promise<void> {
  if (!(await isMember(db, tripId, expense.paidBy))) throw invalid('Whoever paid has to be on the trip.');
  const splits = expense.splits as Record<string, unknown> | null;
  if (!splits || typeof splits !== 'object' || Array.isArray(splits)) throw invalid(BAD_TOTAL);
  let total = 0;
  let count = 0;
  for (const [person, value] of Object.entries(splits)) {
    if (!isWhole(value) || value < 0) throw invalid(BAD_TOTAL);
    if (!(await isMember(db, tripId, person))) {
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

export const ExpenseService = {
  /** Every expense on a trip, newest first. Any member may read them. */
  async listByTrip(tripId: string): Promise<Expense[]> {
    const db = await getDatabase();
    if (!(await isMember(db, tripId, Session.get()))) return [];
    const rows = await db.all<StoredExpense>('SELECT * FROM expenses WHERE trip_id = ? ORDER BY created_at DESC', [tripId]);
    return ExpenseModel.sort(rows.map((r) => ExpenseModel.fromRow(toRow(r))));
  },

  /** Log an expense. You can log what you paid; an organizer can log it for anyone. */
  async create(tripId: string, expense: NewExpense): Promise<Expense> {
    const db = await getDatabase();
    const uid = await requireMember(db, tripId);
    if (expense.paidBy !== uid && !(await isOrganizer(db, tripId, uid))) {
      throw new TripServiceError('not_permitted', NOT_ALLOWED);
    }
    const id = newId();
    await db.transaction(async () => {
      await validate(db, tripId, expense);
      await db.run(
        `INSERT INTO expenses (id, trip_id, paid_by, description, amount_cents, category, splits, shares, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          tripId,
          expense.paidBy,
          expense.description,
          expense.amountCents,
          expense.category,
          JSON.stringify(expense.splits),
          expense.shares ? JSON.stringify(expense.shares) : null,
          nowIso(),
        ],
      );
    });
    return ExpenseModel.fromRow(toRow((await db.first<StoredExpense>('SELECT * FROM expenses WHERE id = ?', [id]))!));
  },

  /** Change an expense. Only the payer or an organizer may. */
  async update(id: string, expense: NewExpense): Promise<Expense> {
    const db = await getDatabase();
    const gone = new TripServiceError('expense_not_found', 'That expense was removed, so it can no longer be changed.');
    const existing = await db.first<StoredExpense>('SELECT * FROM expenses WHERE id = ?', [id]);
    const uid = Session.get();
    if (!existing || !(await isMember(db, existing.trip_id, uid))) throw gone;
    const organizer = await isOrganizer(db, existing.trip_id, uid);
    if ((existing.paid_by !== uid && !organizer) || (expense.paidBy !== uid && !organizer)) {
      throw new TripServiceError('not_permitted', NOT_ALLOWED);
    }

    await db.transaction(async () => {
      const before = toRow(existing);
      const unchanged =
        before.paid_by === expense.paidBy &&
        before.amount_cents === expense.amountCents &&
        sameJson(before.splits, expense.splits) &&
        sameJson(before.shares, expense.shares);
      // Someone in an old split may have left since: editing only the wording must still work.
      if (!unchanged) await validate(db, existing.trip_id, expense);
      await db.run(
        `UPDATE expenses SET paid_by = ?, description = ?, amount_cents = ?, category = ?, splits = ?, shares = ?
          WHERE id = ?`,
        [
          expense.paidBy,
          expense.description,
          expense.amountCents,
          expense.category,
          JSON.stringify(expense.splits),
          expense.shares ? JSON.stringify(expense.shares) : null,
          id,
        ],
      );
    });
    return ExpenseModel.fromRow(toRow((await db.first<StoredExpense>('SELECT * FROM expenses WHERE id = ?', [id]))!));
  },

  /** Delete an expense. Only the payer or a trip organizer may. */
  async remove(id: string): Promise<void> {
    const db = await getDatabase();
    const existing = await db.first<{ trip_id: string; paid_by: string }>(
      'SELECT trip_id, paid_by FROM expenses WHERE id = ?',
      [id],
    );
    const uid = Session.get();
    const allowed =
      existing &&
      (await isMember(db, existing.trip_id, uid)) &&
      (existing.paid_by === uid || (await isOrganizer(db, existing.trip_id, uid)));
    if (!allowed) throw new TripServiceError('not_permitted', NOT_PAYER);
    await db.transaction(() => db.run('DELETE FROM expenses WHERE id = ?', [id]));
  },
};
