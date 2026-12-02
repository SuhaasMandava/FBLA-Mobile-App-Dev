import { LiveChange } from '../models/LiveChange';

/** Tables the app keeps live. Kept as a type so callers don't change. */
export type LiveTable =
  | 'trips'
  | 'trip_members'
  | 'itinerary_items'
  | 'expenses'
  | 'settlements'
  | 'checklist_items'
  | 'trip_announcements'
  | 'activity_comments'
  | 'trip_messages'
  | 'tickets';

export type LiveStatus = 'live' | 'down';

export interface LiveBinding {
  table: LiveTable;
  onChange: (change: LiveChange<Record<string, unknown>>) => void;
}

export const RealtimeService = {
  /**
   * Nothing to listen to: the database lives on this phone and every screen already updates from
   * its own saves, so no change ever arrives from elsewhere. Reports `live` so callers behave
   * as before. Returns a function that stops listening.
   */
  subscribe(_tripId: string, _bindings: LiveBinding[], onStatus: (status: LiveStatus) => void): () => void {
    onStatus('live');
    return () => {};
  },
};
