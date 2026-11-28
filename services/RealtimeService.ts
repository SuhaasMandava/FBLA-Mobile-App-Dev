import { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { LiveChange } from '../models/LiveChange';
import { supabase } from './supabase';

/**
 * Tables the app listens to, all in the realtime publication (009, 010, 013, 014, 015). Each has a
 * `trip_id` column, except `trips`, where the trip is the row's own `id`.
 */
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

/** `live` once the server is sending changes; `down` when the channel failed, timed out or closed. */
export type LiveStatus = 'live' | 'down';

/** One table to listen to, and what to do with each change. Rows are untyped here; each caller knows its row shape. */
export interface LiveBinding {
  table: LiveTable;
  onChange: (change: LiveChange<Record<string, unknown>>) => void;
}

let channelCount = 0;

export const RealtimeService = {
  /**
   * Listen for changes to one trip's rows in the given tables, on one channel. Inserts and
   * updates come filtered to the trip (and checked against Row Level Security by Supabase).
   * Deletes can't be filtered: a deleted row carries only its primary key, so a filter on
   * `trip_id` would match none of them. They are listened for separately and arrive for every
   * trip, with only an id (for `trip_members`, which has no id, the trip's), so callers ignore
   * ids they don't know. Returns a function that stops listening.
   */
  subscribe(tripId: string, bindings: LiveBinding[], onStatus: (status: LiveStatus) => void): () => void {
    // A unique topic per subscription, so a quick unsubscribe/subscribe never collides with the old channel.
    channelCount += 1;
    let channel = supabase.channel(`live:${tripId}:${channelCount}`);
    for (const { table, onChange } of bindings) {
      const receive = (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
        if (payload.eventType === 'DELETE') {
          const id = payload.old[table === 'trip_members' ? 'trip_id' : 'id'];
          if (typeof id === 'string') onChange({ type: 'delete', id });
        } else {
          onChange({ type: 'upsert', row: payload.new });
        }
      };
      const column = table === 'trips' ? 'id' : 'trip_id';
      channel = channel
        .on('postgres_changes', { event: '*', schema: 'public', table, filter: `${column}=eq.${tripId}` }, receive)
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table }, receive);
    }
    channel.subscribe((status, err) => {
      if (status === 'SUBSCRIBED') {
        onStatus('live');
      } else {
        if (err) console.warn('Live updates unavailable', err.message);
        onStatus('down');
      }
    });
    return () => {
      void supabase.removeChannel(channel);
    };
  },
};
