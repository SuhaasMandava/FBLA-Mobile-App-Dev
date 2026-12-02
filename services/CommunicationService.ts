import {
  ActivityComment,
  ActivityCommentRow,
  Announcement,
  AnnouncementRow,
  CommunicationModel,
} from '../models/CommunicationModel';
import { getDatabase } from './db/Database';
import { isAuthorOrOrganizer, isMember, isOrganizer, newId, nowIso, requireMember, Session } from './db/support';
import { TripServiceError } from './errors';

export const CommunicationService = {
  /** A trip's announcements, newest first. Any member may read them. */
  async listAnnouncements(tripId: string): Promise<Announcement[]> {
    const db = await getDatabase();
    if (!(await isMember(db, tripId, Session.get()))) return [];
    const rows = await db.all<AnnouncementRow>('SELECT * FROM trip_announcements WHERE trip_id = ?', [tripId]);
    return CommunicationModel.sortAnnouncements(rows.map(CommunicationModel.announcementFromRow));
  },

  /** Post to the whole group. Organizers only. */
  async postAnnouncement(tripId: string, body: string): Promise<Announcement> {
    const db = await getDatabase();
    const uid = Session.require();
    if (!(await isOrganizer(db, tripId, uid))) {
      throw new TripServiceError('not_permitted', 'Only the trip organizer can post announcements.');
    }
    const id = newId();
    await db.transaction(() =>
      db.run('INSERT INTO trip_announcements (id, trip_id, body, created_by, created_at) VALUES (?, ?, ?, ?, ?)', [
        id,
        tripId,
        body,
        uid,
        nowIso(),
      ]),
    );
    return CommunicationModel.announcementFromRow(
      (await db.first<AnnouncementRow>('SELECT * FROM trip_announcements WHERE id = ?', [id]))!,
    );
  },

  /** Organizers only. */
  async deleteAnnouncement(id: string): Promise<void> {
    const db = await getDatabase();
    const row = await db.first<{ trip_id: string }>('SELECT trip_id FROM trip_announcements WHERE id = ?', [id]);
    if (!row || !(await isOrganizer(db, row.trip_id, Session.get()))) {
      throw new TripServiceError('not_permitted', 'That announcement is already gone, or only the trip organizer can delete it.');
    }
    await db.transaction(() => db.run('DELETE FROM trip_announcements WHERE id = ?', [id]));
  },

  /** Every comment on every activity of a trip, oldest first. */
  async listComments(tripId: string): Promise<ActivityComment[]> {
    const db = await getDatabase();
    if (!(await isMember(db, tripId, Session.get()))) return [];
    const rows = await db.all<ActivityCommentRow>('SELECT * FROM activity_comments WHERE trip_id = ?', [tripId]);
    return CommunicationModel.sortComments(rows.map(CommunicationModel.commentFromRow));
  },

  /** Comment on an activity. Any member may; the trip is worked out from the activity. */
  async addComment(itemId: string, body: string): Promise<ActivityComment> {
    const db = await getDatabase();
    const item = await db.first<{ trip_id: string }>('SELECT trip_id FROM itinerary_items WHERE id = ?', [itemId]);
    if (!item) throw new TripServiceError('item_not_found', 'That activity was removed, so it can no longer get comments.');
    const uid = await requireMember(db, item.trip_id);
    const id = newId();
    await db.transaction(() =>
      db.run('INSERT INTO activity_comments (id, item_id, trip_id, body, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
        id,
        itemId,
        item.trip_id,
        body,
        uid,
        nowIso(),
      ]),
    );
    return CommunicationModel.commentFromRow(
      (await db.first<ActivityCommentRow>('SELECT * FROM activity_comments WHERE id = ?', [id]))!,
    );
  },

  /** Whoever wrote it, or an organizer. */
  async deleteComment(id: string): Promise<void> {
    const db = await getDatabase();
    const row = await db.first<{ trip_id: string; created_by: string | null }>(
      'SELECT trip_id, created_by FROM activity_comments WHERE id = ?',
      [id],
    );
    const uid = Session.get();
    if (!row || !uid || !(await isAuthorOrOrganizer(db, row.trip_id, row.created_by, uid))) {
      throw new TripServiceError(
        'not_permitted',
        'That comment is already gone, or only whoever wrote it or the trip organizer can delete it.',
      );
    }
    await db.transaction(() => db.run('DELETE FROM activity_comments WHERE id = ?', [id]));
  },
};
