import { ChecklistItem, ChecklistItemRow, ChecklistModel, NewChecklistItem } from '../models/ChecklistModel';
import { Db, getDatabase } from './db/Database';
import { isAuthorOrOrganizer, isMember, newId, nowIso, requireMember, Session } from './db/support';
import { TripServiceError } from './errors';

const GONE = 'That item was removed, so it can no longer be changed.';

type StoredItem = Omit<ChecklistItemRow, 'done'> & { done: number };
const toRow = (r: StoredItem): ChecklistItemRow => ({ ...r, done: r.done === 1 });

async function requireAssignee(db: Db, tripId: string, assignee: string | null): Promise<void> {
  if (assignee && !(await isMember(db, tripId, assignee))) {
    throw new TripServiceError('invalid_assignee', 'That person is no longer on the trip. Refresh and pick someone else.');
  }
}

async function find(db: Db, id: string): Promise<StoredItem> {
  const row = await db.first<StoredItem>('SELECT * FROM checklist_items WHERE id = ?', [id]);
  if (!row || !(await isMember(db, row.trip_id, Session.get()))) {
    throw new TripServiceError('checklist_item_not_found', GONE);
  }
  return row;
}

export const ChecklistService = {
  /** Every checklist item on a trip. Any member may read them. */
  async listByTrip(tripId: string): Promise<ChecklistItem[]> {
    const db = await getDatabase();
    if (!(await isMember(db, tripId, Session.get()))) return [];
    const rows = await db.all<StoredItem>('SELECT * FROM checklist_items WHERE trip_id = ?', [tripId]);
    return ChecklistModel.sort(rows.map((r) => ChecklistModel.fromRow(toRow(r))));
  },

  /** Add an item. Any member may. */
  async create(tripId: string, item: NewChecklistItem): Promise<ChecklistItem> {
    const db = await getDatabase();
    const uid = await requireMember(db, tripId);
    const id = newId();
    await db.transaction(async () => {
      await requireAssignee(db, tripId, item.assignedTo);
      await db.run(
        `INSERT INTO checklist_items (id, trip_id, title, category, assigned_to, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id, tripId, item.title, item.category, item.assignedTo, uid, nowIso()],
      );
    });
    return ChecklistModel.fromRow(toRow((await db.first<StoredItem>('SELECT * FROM checklist_items WHERE id = ?', [id]))!));
  },

  /** Change an item's name, category or assignee. Any member may. */
  async update(id: string, item: NewChecklistItem): Promise<ChecklistItem> {
    const db = await getDatabase();
    const existing = await find(db, id);
    await db.transaction(async () => {
      if (item.assignedTo !== existing.assigned_to) await requireAssignee(db, existing.trip_id, item.assignedTo);
      await db.run('UPDATE checklist_items SET title = ?, category = ?, assigned_to = ? WHERE id = ?', [
        item.title,
        item.category,
        item.assignedTo,
        id,
      ]);
    });
    return ChecklistModel.fromRow(toRow((await db.first<StoredItem>('SELECT * FROM checklist_items WHERE id = ?', [id]))!));
  },

  /** Tick an item off or reopen it. Records who did it and when. */
  async setDone(id: string, done: boolean): Promise<ChecklistItem> {
    const db = await getDatabase();
    const existing = await find(db, id);
    if ((existing.done === 1) !== done) {
      await db.transaction(() =>
        db.run('UPDATE checklist_items SET done = ?, completed_by = ?, completed_at = ? WHERE id = ?', [
          done ? 1 : 0,
          done ? Session.get() : null,
          done ? nowIso() : null,
          id,
        ]),
      );
    }
    return ChecklistModel.fromRow(toRow((await db.first<StoredItem>('SELECT * FROM checklist_items WHERE id = ?', [id]))!));
  },

  /** Delete an item. Only whoever added it, or a trip organizer, may. */
  async remove(id: string): Promise<void> {
    const db = await getDatabase();
    const row = await db.first<{ trip_id: string; created_by: string | null }>(
      'SELECT trip_id, created_by FROM checklist_items WHERE id = ?',
      [id],
    );
    const uid = Session.get();
    if (!row || !uid || !(await isAuthorOrOrganizer(db, row.trip_id, row.created_by, uid))) {
      throw new TripServiceError(
        'not_permitted',
        'That item is already gone, or only whoever added it or the trip organizer can delete it.',
      );
    }
    await db.transaction(() => db.run('DELETE FROM checklist_items WHERE id = ?', [id]));
  },
};
