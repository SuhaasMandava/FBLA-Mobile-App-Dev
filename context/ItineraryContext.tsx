import { createContext, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { PerTripProvider } from './PerTripProvider';
import { useLiveSync } from '../hooks/useLiveSync';
import { useNetwork } from '../hooks/useNetwork';
import { ItineraryItem, ItineraryItemRow, ItineraryModel, NewItineraryItem } from '../models/ItineraryModel';
import { applyLiveChange, LiveChange } from '../models/LiveChange';
import { CacheService } from '../services/CacheService';
import { getErrorMessage } from '../services/errors';
import { TripService } from '../services/TripService';

/** Outcome of a change: it worked, or here's what to tell the user. Mutations never throw. */
export type MutationResult = { ok: true } | { ok: false; error: string };

export interface ItineraryContextValue {
  /** Activities of the active trip, in day-then-position order. */
  items: ItineraryItem[];
  /** True while the first load for this trip is running or a refresh is in progress. */
  loading: boolean;
  /** Why loading failed, if it did. Saved activities are still shown alongside it. */
  error: string | null;
  refresh: () => Promise<void>;
  /** The activity lands among its day's others according to its time (at the end if it has none). */
  addItem: (item: NewItineraryItem) => Promise<MutationResult>;
  /** A new day or time moves the activity to match; other edits leave it where it is. */
  updateItem: (id: string, patch: Partial<NewItineraryItem>) => Promise<MutationResult>;
  deleteItem: (id: string) => Promise<MutationResult>;
  /** Move an activity one step earlier (-1) or later (+1) within its day. */
  moveItem: (id: string, direction: -1 | 1) => Promise<MutationResult>;
}

export const ItineraryContext = createContext<ItineraryContextValue | undefined>(undefined);

const OK: MutationResult = { ok: true };
const NO_TRIP: MutationResult = { ok: false, error: 'Pick a trip first.' };

function failure(what: string, error: unknown): MutationResult {
  console.error(what, error);
  return { ok: false, error: getErrorMessage(error) };
}

type LoadResult = { items: ItineraryItem[] } | { error: string };

/** Never throws: failures come back as a user-facing message so callers just apply the result. */
async function fetchItems(tripId: string): Promise<LoadResult> {
  try {
    return { items: await TripService.getItineraryItems(tripId) };
  } catch (e) {
    console.error('Loading itinerary failed', e);
    return { error: getErrorMessage(e) };
  }
}

/**
 * The active trip's itinerary. Runs once per trip (PerTripProvider keys it on the
 * trip id), so switching trips starts from a clean slate instead of showing the
 * previous trip's activities.
 */
function useItineraryStore(tripId: string | null): ItineraryContextValue {
  const { userId } = useAuth();
  const { onReconnect } = useNetwork();
  const [items, setItems] = useState<ItineraryItem[]>([]);
  const [loading, setLoading] = useState(tripId !== null);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false); // has the saved copy been read yet?
  const gotFreshData = useRef(false); // a server answer always beats the saved copy
  const cacheName = `itinerary:${tripId}`;

  const applyCache = useCallback((cached: ItineraryItem[] | null) => {
    if (cached && !gotFreshData.current) setItems(ItineraryModel.sort(cached));
    setHydrated(true);
  }, []);

  const applyLoadResult = useCallback((result: LoadResult) => {
    if ('items' in result) {
      gotFreshData.current = true;
      setItems(result.items);
      setError(null);
    } else {
      setError(result.error); // keep showing the saved activities
    }
    setLoading(false);
  }, []);

  // Show the saved copy straight away while the real one loads.
  useEffect(() => {
    if (!tripId || !userId) return;
    void CacheService.read<ItineraryItem[]>(userId, cacheName).then(applyCache);
    void fetchItems(tripId).then(applyLoadResult);
  }, [tripId, userId, cacheName, applyCache, applyLoadResult]);

  // Keep the saved copy current (including after adds, edits, deletes and reorders).
  // Waits until the old copy has been read so it isn't overwritten empty.
  useEffect(() => {
    if (tripId && userId && hydrated) void CacheService.write(userId, cacheName, items);
  }, [tripId, userId, hydrated, cacheName, items]);

  const refresh = useCallback(async () => {
    if (!tripId) return;
    setLoading(true);
    setError(null);
    applyLoadResult(await fetchItems(tripId));
  }, [tripId, applyLoadResult]);

  // Catch up automatically when the connection comes back.
  useEffect(() => onReconnect(() => void refresh()), [onReconnect, refresh]);

  // Changes from other phones arrive live; a quiet reload covers anything missed.
  const resync = useCallback(async () => {
    if (tripId) applyLoadResult(await fetchItems(tripId));
  }, [tripId, applyLoadResult]);
  useLiveSync({
    tripId,
    tables: [
      {
        table: 'itinerary_items',
        onChange: (change: LiveChange<ItineraryItemRow>) =>
          setItems((current) => applyLiveChange(current, change, ItineraryModel.fromRow, ItineraryModel.sort)),
      },
    ],
    onResync: () => void resync(),
  });

  /**
   * Move a just-saved activity to where its time belongs. The activity itself is already saved,
   * so if this fails it simply stays put and can be moved by hand.
   */
  const placeByTime = useCallback(
    async (saved: ItineraryItem) => {
      if (!tripId) return;
      const order = ItineraryModel.placeByTime([...items.filter((i) => i.id !== saved.id), saved], saved.id);
      if (!order) return;
      try {
        await TripService.reorderItems(tripId, saved.day, order);
        setItems((current) => ItineraryModel.sort(ItineraryModel.renumber(current, order)));
      } catch (e) {
        console.warn('Placing an activity by its time failed', e);
      }
    },
    [tripId, items],
  );

  const addItem = useCallback(
    async (input: NewItineraryItem): Promise<MutationResult> => {
      if (!tripId) return NO_TRIP;
      try {
        const created = await TripService.addItineraryItem(tripId, input, ItineraryModel.nextSortOrder(items, input.day));
        // The live update for this same activity may have arrived first.
        setItems((current) => ItineraryModel.sort([...current.filter((i) => i.id !== created.id), created]));
        await placeByTime(created);
        return OK;
      } catch (e) {
        return failure('Adding activity failed', e);
      }
    },
    [tripId, items, placeByTime],
  );

  const updateItem = useCallback(
    async (id: string, patch: Partial<NewItineraryItem>): Promise<MutationResult> => {
      const existing = items.find((i) => i.id === id);
      const movedDay = patch.day !== undefined && existing !== undefined && patch.day !== existing.day;
      try {
        const updated = await TripService.updateItineraryItem(
          id,
          patch,
          movedDay ? ItineraryModel.nextSortOrder(items, patch.day as string) : undefined,
        );
        setItems((current) => ItineraryModel.sort(current.map((i) => (i.id === id ? updated : i))));
        if (movedDay || updated.time !== existing?.time) await placeByTime(updated);
        return OK;
      } catch (e) {
        return failure('Updating activity failed', e);
      }
    },
    [items, placeByTime],
  );

  const deleteItem = useCallback(async (id: string): Promise<MutationResult> => {
    try {
      await TripService.deleteItineraryItem(id);
      setItems((current) => current.filter((i) => i.id !== id));
      return OK;
    } catch (e) {
      return failure('Deleting activity failed', e);
    }
  }, []);

  const moveItem = useCallback(
    async (id: string, direction: -1 | 1): Promise<MutationResult> => {
      if (!tripId) return NO_TRIP;
      const moved = ItineraryModel.move(items, id, direction);
      const target = items.find((i) => i.id === id);
      if (!moved || !target) return OK; // already first/last: nothing to do

      // Show the new order straight away, and put the old one back if saving fails.
      const previous = items;
      setItems(moved);
      try {
        await TripService.reorderItems(
          tripId,
          target.day,
          ItineraryModel.forDay(moved, target.day).map((i) => i.id),
        );
        return OK;
      } catch (e) {
        setItems(previous);
        return failure('Reordering activities failed', e);
      }
    },
    [tripId, items],
  );

  const value = useMemo<ItineraryContextValue>(
    () => ({ items, loading, error, refresh, addItem, updateItem, deleteItem, moveItem }),
    [items, loading, error, refresh, addItem, updateItem, deleteItem, moveItem],
  );

  return value;
}

/** Provides the active trip's data. Changing `tripId` resets it without remounting what's inside. */
export function ItineraryProvider({ tripId, children }: { tripId: string | null; children: ReactNode }) {
  return (
    <PerTripProvider tripId={tripId} context={ItineraryContext} useStore={useItineraryStore}>
      {children}
    </PerTripProvider>
  );
}
