import { ChecklistItem, ChecklistItemRow, ChecklistModel, NewChecklistItem } from '../models/ChecklistModel';
import { TripServiceError } from './errors';
import { deleteDoc, getStore, Row, setDoc, Store, updateDoc } from './firebase/Store';
import { C, getTrip, isAuthorOrOrganizer, isMemberOf, newId, nowIso, requireMember, Session, TripDoc } from './firebase/support';

const GONE = 'That item was removed, so it can no longer be changed.';

function requireAssignee(trip: TripDoc, assignee: string | null): void {
  if (assignee && !trip.member_ids.includes(assignee)) {
    throw new TripServiceError('invalid_assignee', 'That person is no longer on the trip. Refresh and pick someone else.');
  }
}

async function find(store: Store, id: string): Promise<{ row: ChecklistItemRow; trip: TripDoc }> {
  const row = await store.get<ChecklistItemRow>(C.checklist, id).catch(() => null);
  const trip = row ? await getTrip(store, row.trip_id).catch(() => null) : null;
  if (!row || !trip || !isMemberOf(trip, Session.get())) throw new TripServiceError('checklist_item_not_found', GONE);
  return { row, trip };
}

export const ChecklistService = {
  /** Every checklist item on a trip. Any member may read them. */
  async listByTrip(tripId: string): Promise<ChecklistItem[]> {
    const store = await getStore();
    if (!isMemberOf(await getTrip(store, tripId), Session.get())) return [];
    const rows = await store.query<ChecklistItemRow>(C.checklist, [{ field: 'trip_id', op: '==', value: tripId }]);
    return ChecklistModel.sort(rows.map(ChecklistModel.fromRow));
  },

  /** Add an item. Any member may. */
  async create(tripId: string, item: NewChecklistItem): Promise<ChecklistItem> {
    const store = await getStore();
    const { uid, trip } = await requireMember(store, tripId);
    requireAssignee(trip, item.assignedTo);
    const id = newId();
    const row: ChecklistItemRow = {
      id,
      trip_id: tripId,
      title: item.title,
      category: item.category,
      assigned_to: item.assignedTo,
      done: false,
      completed_by: null,
      completed_at: null,
      created_by: uid,
      created_at: nowIso(),
    };
    await store.write([setDoc(C.checklist, id, row as unknown as Row)]);
    return ChecklistModel.fromRow(row);
  },

  /** Change an item's name, category or assignee. Any member may. */
  async update(id: string, item: NewChecklistItem): Promise<ChecklistItem> {
    const store = await getStore();
    const { row, trip } = await find(store, id);
    if (item.assignedTo !== row.assigned_to) requireAssignee(trip, item.assignedTo);
    await store.write([updateDoc(C.checklist, id, { title: item.title, category: item.category, assigned_to: item.assignedTo })]);
    return ChecklistModel.fromRow((await store.get<ChecklistItemRow>(C.checklist, id))!);
  },

  /** Tick an item off or reopen it. Records who did it and when. */
  async setDone(id: string, done: boolean): Promise<ChecklistItem> {
    const store = await getStore();
    const { row } = await find(store, id);
    if (row.done !== done) {
      await store.write([
        updateDoc(C.checklist, id, {
          done,
          completed_by: done ? Session.get() : null,
          completed_at: done ? nowIso() : null,
        }),
      ]);
    }
    return ChecklistModel.fromRow((await store.get<ChecklistItemRow>(C.checklist, id))!);
  },

  /** Delete an item. Only whoever added it, or a trip organizer, may. */
  async remove(id: string): Promise<void> {
    const store = await getStore();
    const row = await store.get<ChecklistItemRow>(C.checklist, id).catch(() => null);
    const uid = Session.get();
    if (!row || !uid || !(await isAuthorOrOrganizer(store, row.trip_id, row.created_by, uid))) {
      throw new TripServiceError(
        'not_permitted',
        'That item is already gone, or only whoever added it or the trip organizer can delete it.',
      );
    }
    await store.write([deleteDoc(C.checklist, id)]);
  },
};
