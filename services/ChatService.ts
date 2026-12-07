import { CHAT_PAGE_SIZE, ChatMessage, ChatMessageRow, ChatModel } from '../models/ChatModel';
import { ItineraryItemRow } from '../models/ItineraryModel';
import { TripServiceError } from './errors';
import { deleteDoc, getStore, Row, setDoc } from './firebase/Store';
import { C, getTrip, isAuthorOrOrganizer, isMemberOf, newId, nowIso, requireMember, Session } from './firebase/support';

export const ChatService = {
  /** The trip's most recent messages, oldest first. Any member may read them. */
  async list(tripId: string): Promise<ChatMessage[]> {
    const store = await getStore();
    if (!isMemberOf(await getTrip(store, tripId), Session.get())) return [];
    const rows = await store.query<ChatMessageRow>(C.messages, [{ field: 'trip_id', op: '==', value: tripId }]);
    // Newest page only. Sorted here so Firestore needs no index.
    rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
    return ChatModel.sort(rows.slice(0, CHAT_PAGE_SIZE).map(ChatModel.fromRow));
  },

  /** Send to the group, optionally about one activity. */
  async send(tripId: string, body: string, itemId: string | null): Promise<ChatMessage> {
    const store = await getStore();
    const { uid } = await requireMember(store, tripId, "You're not part of this trip, so you can't send messages to it.");
    if (itemId) {
      const item = await store.get<ItineraryItemRow>(C.items, itemId).catch(() => null);
      if (!item || item.trip_id !== tripId) {
        throw new TripServiceError('item_not_found', 'That activity was removed. Send the message without it.');
      }
    }
    const id = newId();
    const row: ChatMessageRow = { id, trip_id: tripId, body, item_id: itemId, created_by: uid, created_at: nowIso() };
    await store.write([setDoc(C.messages, id, row as unknown as Row)]);
    return ChatModel.fromRow(row);
  },

  /** Whoever wrote it, or an organizer. */
  async remove(id: string): Promise<void> {
    const store = await getStore();
    const row = await store.get<{ trip_id: string; created_by: string | null }>(C.messages, id).catch(() => null);
    const uid = Session.get();
    if (!row || !uid || !(await isAuthorOrOrganizer(store, row.trip_id, row.created_by, uid))) {
      throw new TripServiceError(
        'not_permitted',
        'That message is already gone, or only whoever wrote it or the trip organizer can delete it.',
      );
    }
    await store.write([deleteDoc(C.messages, id)]);
  },
};
