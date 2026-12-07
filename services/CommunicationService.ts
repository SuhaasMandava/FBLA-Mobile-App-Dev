import {
  ActivityComment,
  ActivityCommentRow,
  Announcement,
  AnnouncementRow,
  CommunicationModel,
} from '../models/CommunicationModel';
import { ItineraryItemRow } from '../models/ItineraryModel';
import { TripServiceError } from './errors';
import { deleteDoc, getStore, Row, setDoc } from './firebase/Store';
import { C, getTrip, isAuthorOrOrganizer, isMemberOf, isOrganizerOf, newId, nowIso, requireMember, Session } from './firebase/support';

const byTrip = (tripId: string) => [{ field: 'trip_id', op: '==' as const, value: tripId }];

export const CommunicationService = {
  /** A trip's announcements, newest first. Any member may read them. */
  async listAnnouncements(tripId: string): Promise<Announcement[]> {
    const store = await getStore();
    if (!isMemberOf(await getTrip(store, tripId), Session.get())) return [];
    const rows = await store.query<AnnouncementRow>(C.announcements, byTrip(tripId));
    return CommunicationModel.sortAnnouncements(rows.map(CommunicationModel.announcementFromRow));
  },

  /** Post to the whole group. Organizers only. */
  async postAnnouncement(tripId: string, body: string): Promise<Announcement> {
    const store = await getStore();
    const uid = Session.require();
    if (!isOrganizerOf(await getTrip(store, tripId).catch(() => null), uid)) {
      throw new TripServiceError('not_permitted', 'Only the trip organizer can post announcements.');
    }
    const id = newId();
    const row = { id, trip_id: tripId, body, created_by: uid, created_at: nowIso() } as AnnouncementRow;
    await store.write([setDoc(C.announcements, id, row as unknown as Row)]);
    return CommunicationModel.announcementFromRow(row);
  },

  /** Organizers only. */
  async deleteAnnouncement(id: string): Promise<void> {
    const store = await getStore();
    const row = await store.get<{ trip_id: string }>(C.announcements, id).catch(() => null);
    const trip = row ? await getTrip(store, row.trip_id).catch(() => null) : null;
    if (!row || !isOrganizerOf(trip, Session.get())) {
      throw new TripServiceError('not_permitted', 'That announcement is already gone, or only the trip organizer can delete it.');
    }
    await store.write([deleteDoc(C.announcements, id)]);
  },

  /** Every comment on every activity of a trip, oldest first. */
  async listComments(tripId: string): Promise<ActivityComment[]> {
    const store = await getStore();
    if (!isMemberOf(await getTrip(store, tripId), Session.get())) return [];
    const rows = await store.query<ActivityCommentRow>(C.comments, byTrip(tripId));
    return CommunicationModel.sortComments(rows.map(CommunicationModel.commentFromRow));
  },

  /** Comment on an activity. Any member may; the trip is worked out from the activity. */
  async addComment(itemId: string, body: string): Promise<ActivityComment> {
    const store = await getStore();
    const item = await store.get<ItineraryItemRow>(C.items, itemId).catch(() => null);
    if (!item) throw new TripServiceError('item_not_found', 'That activity was removed, so it can no longer get comments.');
    const { uid } = await requireMember(store, item.trip_id);
    const id = newId();
    const row = { id, item_id: itemId, trip_id: item.trip_id, body, created_by: uid, created_at: nowIso() } as ActivityCommentRow;
    await store.write([setDoc(C.comments, id, row as unknown as Row)]);
    return CommunicationModel.commentFromRow(row);
  },

  /** Whoever wrote it, or an organizer. */
  async deleteComment(id: string): Promise<void> {
    const store = await getStore();
    const row = await store.get<{ trip_id: string; created_by: string | null }>(C.comments, id).catch(() => null);
    const uid = Session.get();
    if (!row || !uid || !(await isAuthorOrOrganizer(store, row.trip_id, row.created_by, uid))) {
      throw new TripServiceError(
        'not_permitted',
        'That comment is already gone, or only whoever wrote it or the trip organizer can delete it.',
      );
    }
    await store.write([deleteDoc(C.comments, id)]);
  },
};
