import { LiveChange } from '../models/LiveChange';
import { getStore, Row } from './firebase/Store';
import { Session } from './firebase/support';

/** Collections the app keeps live. */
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
   * Listen to the trip's collections in Firestore and report each change. Trip and member changes
   * share one listener (membership is stored on the trip document). `onStatus` says `live` once the
   * listeners are connected and `down` if one fails. Returns a function that stops listening.
   */
  subscribe(tripId: string, bindings: LiveBinding[], onStatus: (status: LiveStatus) => void): () => void {
    let stopped = false;
    const stops: (() => void)[] = [];
    const down = new Set<number>();

    void getStore().then((store) => {
      if (stopped) return;
      const uid = Session.get();
      const seen = new Set<string>();
      bindings.forEach((binding, index) => {
        const isTripTable = binding.table === 'trips' || binding.table === 'trip_members';
        const key = isTripTable ? 'trips' : binding.table;
        if (seen.has(key)) return;
        seen.add(key);
        // Trip documents are found by membership (the rules allow that query); everything else by trip.
        const filters = isTripTable
          ? [{ field: 'member_ids', op: 'array-contains' as const, value: uid }]
          : [{ field: 'trip_id', op: '==' as const, value: tripId }];
        stops.push(
          store.subscribe(
            isTripTable ? 'trips' : binding.table,
            filters,
            (change: LiveChange<Row>) => binding.onChange(change),
            (status) => {
              if (status === 'down') down.add(index);
              else down.delete(index);
              onStatus(down.size === 0 ? 'live' : 'down');
            },
          ),
        );
      });
    });

    return () => {
      stopped = true;
      stops.forEach((stop) => stop());
    };
  },
};
