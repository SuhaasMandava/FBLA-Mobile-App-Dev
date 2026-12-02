import { CHAT_PAGE_SIZE, ChatMessage, ChatMessageRow, ChatModel } from '../models/ChatModel';
import { getDatabase } from './db/Database';
import { isAuthorOrOrganizer, isMember, newId, nowIso, requireMember, Session } from './db/support';
import { TripServiceError } from './errors';

export const ChatService = {
  /** The trip's most recent messages, oldest first. Any member may read them. */
  async list(tripId: string): Promise<ChatMessage[]> {
    const db = await getDatabase();
    if (!(await isMember(db, tripId, Session.get()))) return [];
    const rows = await db.all<ChatMessageRow>(
      'SELECT * FROM trip_messages WHERE trip_id = ? ORDER BY created_at DESC LIMIT ?',
      [tripId, CHAT_PAGE_SIZE],
    );
    return ChatModel.sort(rows.map(ChatModel.fromRow));
  },

  /** Send to the group, optionally about one activity. */
  async send(tripId: string, body: string, itemId: string | null): Promise<ChatMessage> {
    const db = await getDatabase();
    const uid = await requireMember(db, tripId, "You're not part of this trip, so you can't send messages to it.");
    if (itemId && !(await db.first('SELECT 1 AS ok FROM itinerary_items WHERE id = ? AND trip_id = ?', [itemId, tripId]))) {
      throw new TripServiceError('item_not_found', 'That activity was removed. Send the message without it.');
    }
    const id = newId();
    await db.transaction(() =>
      db.run('INSERT INTO trip_messages (id, trip_id, body, item_id, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
        id,
        tripId,
        body,
        itemId,
        uid,
        nowIso(),
      ]),
    );
    return ChatModel.fromRow((await db.first<ChatMessageRow>('SELECT * FROM trip_messages WHERE id = ?', [id]))!);
  },

  /** Whoever wrote it, or an organizer. */
  async remove(id: string): Promise<void> {
    const db = await getDatabase();
    const row = await db.first<{ trip_id: string; created_by: string | null }>(
      'SELECT trip_id, created_by FROM trip_messages WHERE id = ?',
      [id],
    );
    const uid = Session.get();
    if (!row || !uid || !(await isAuthorOrOrganizer(db, row.trip_id, row.created_by, uid))) {
      throw new TripServiceError(
        'not_permitted',
        'That message is already gone, or only whoever wrote it or the trip organizer can delete it.',
      );
    }
    await db.transaction(() => db.run('DELETE FROM trip_messages WHERE id = ?', [id]));
  },
};
