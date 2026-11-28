import { createContext, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useLiveSync } from '../hooks/useLiveSync';
import { useNetwork } from '../hooks/useNetwork';
import { applyLiveChange, LiveChange } from '../models/LiveChange';
import { NewTicket, Ticket, TicketModel, TicketRow } from '../models/TicketModel';
import { PhotoChange } from '../models/TicketPhoto';
import { CacheService } from '../services/CacheService';
import { getErrorMessage } from '../services/errors';
import { TicketPhotoFiles } from '../services/TicketPhotoFiles';
import { TicketPhotoService } from '../services/TicketPhotoService';
import { TicketService } from '../services/TicketService';
import { MutationResult } from './ItineraryContext';
import { PerTripProvider } from './PerTripProvider';

export interface TicketContextValue {
  /** The active trip's tickets, soonest first. */
  tickets: Ticket[];
  /** True while the first load for this trip is running or a refresh is in progress. */
  loading: boolean;
  /** Why loading failed, if it did. Saved tickets are still shown alongside it. */
  error: string | null;
  refresh: () => Promise<void>;
  /** A success carries the new ticket's id, so a photo can be attached to it. */
  addTicket: (ticket: NewTicket) => Promise<AddResult>;
  updateTicket: (id: string, ticket: NewTicket) => Promise<MutationResult>;
  deleteTicket: (id: string) => Promise<MutationResult>;
  /** Upload, replace or remove a saved ticket's photo. */
  setPhoto: (id: string, change: PhotoChange) => Promise<MutationResult>;
}

export type AddResult = { ok: true; id: string } | { ok: false; error: string };

export const TicketContext = createContext<TicketContextValue | undefined>(undefined);

const OK: MutationResult = { ok: true };
const NO_TRIP: { ok: false; error: string } = { ok: false, error: 'Pick a trip first.' };
/** Writes need the server; say so up front instead of waiting for the request to time out. */
const OFFLINE: { ok: false; error: string } = {
  ok: false,
  error: "You're offline. Tickets can be saved once you're connected again.",
};

function failure(what: string, error: unknown): { ok: false; error: string } {
  console.error(what, error);
  return { ok: false, error: getErrorMessage(error) };
}

type LoadResult = { tickets: Ticket[] } | { error: string };

/** Never throws: failures come back as a user-facing message so callers just apply the result. */
async function fetchTickets(tripId: string): Promise<LoadResult> {
  try {
    return { tickets: await TicketService.listByTrip(tripId) };
  } catch (e) {
    console.warn('Loading tickets failed', e);
    return { error: getErrorMessage(e) };
  }
}

/**
 * The active trip's tickets. Runs once per trip (PerTripProvider keys it on the trip id), so
 * switching trips never shows the previous trip's tickets. Readable offline from the saved
 * copy, which matters at a gate with no signal; changes need a connection.
 */
function useTicketStore(tripId: string | null): TicketContextValue {
  const { userId } = useAuth();
  const { online, onReconnect } = useNetwork();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(tripId !== null);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false); // has the saved copy been read yet?
  const gotFreshData = useRef(false); // a server answer always beats the saved copy
  const cacheName = `tickets:${tripId}`;

  const applyCache = useCallback((cached: Ticket[] | null) => {
    if (cached && !gotFreshData.current) setTickets(TicketModel.sort(cached));
    setHydrated(true);
  }, []);

  const applyLoadResult = useCallback((result: LoadResult) => {
    if ('tickets' in result) {
      gotFreshData.current = true;
      setTickets(result.tickets);
      setError(null);
    } else {
      setError(result.error); // keep showing the saved tickets
    }
    setLoading(false);
  }, []);

  // Show the saved copy straight away while the real one loads.
  useEffect(() => {
    if (!tripId || !userId) return;
    void CacheService.read<Ticket[]>(userId, cacheName).then(applyCache);
    void fetchTickets(tripId).then(applyLoadResult);
  }, [tripId, userId, cacheName, applyCache, applyLoadResult]);

  // Keep the saved copy current. Waits until the old copy has been read so it isn't overwritten empty.
  useEffect(() => {
    if (tripId && userId && hydrated) void CacheService.write(userId, cacheName, tickets);
  }, [tripId, userId, hydrated, cacheName, tickets]);

  const refresh = useCallback(async () => {
    if (!tripId) return;
    setLoading(true);
    setError(null);
    applyLoadResult(await fetchTickets(tripId));
  }, [tripId, applyLoadResult]);

  // Catch up automatically when the connection comes back.
  useEffect(() => onReconnect(() => void refresh()), [onReconnect, refresh]);

  // Tickets added on other phones arrive live; a quiet reload covers anything missed.
  const resync = useCallback(async () => {
    if (tripId) applyLoadResult(await fetchTickets(tripId));
  }, [tripId, applyLoadResult]);
  useLiveSync({
    tripId,
    tables: [
      {
        table: 'tickets',
        onChange: (change: LiveChange<TicketRow>) =>
          setTickets((current) => applyLiveChange(current, change, TicketModel.fromRow, TicketModel.sort)),
      },
    ],
    onResync: () => void resync(),
  });

  // Save a copy of every ticket photo while there's a connection, ready for a gate without one.
  useEffect(() => {
    if (!online || !TicketPhotoFiles.supported) return;
    let active = true;
    const missing = tickets.flatMap((t) => (t.photoPath && !TicketPhotoFiles.find(t.photoPath) ? [t.photoPath] : []));
    void (async () => {
      for (const path of missing) {
        if (!active) return;
        try {
          await TicketPhotoFiles.download(path, await TicketPhotoService.link(path));
        } catch (e) {
          console.warn('Saving a ticket photo for offline use failed', e);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [tickets, online]);

  const addTicket = useCallback(
    async (input: NewTicket): Promise<AddResult> => {
      if (!tripId) return NO_TRIP;
      if (!online) return OFFLINE;
      try {
        const created = await TicketService.create(tripId, input);
        // Replaces rather than appends: the live echo of this ticket may have arrived first.
        setTickets((current) => TicketModel.sort([...current.filter((t) => t.id !== created.id), created]));
        return { ok: true, id: created.id };
      } catch (e) {
        return failure('Adding ticket failed', e);
      }
    },
    [tripId, online],
  );

  const updateTicket = useCallback(
    async (id: string, input: NewTicket): Promise<MutationResult> => {
      if (!online) return OFFLINE;
      try {
        const updated = await TicketService.update(id, input);
        setTickets((current) => TicketModel.sort(current.map((t) => (t.id === id ? updated : t))));
        return OK;
      } catch (e) {
        return failure('Updating ticket failed', e);
      }
    },
    [online],
  );

  const deleteTicket = useCallback(
    async (id: string): Promise<MutationResult> => {
      if (!online) return OFFLINE;
      const photo = tickets.find((t) => t.id === id)?.photoPath;
      try {
        await TicketService.remove(id);
        setTickets((current) => current.filter((t) => t.id !== id));
        if (photo) {
          TicketPhotoFiles.remove(photo);
          await TicketPhotoService.remove([photo]);
        }
        return OK;
      } catch (e) {
        return failure('Deleting ticket failed', e);
      }
    },
    [online, tickets],
  );

  const setPhoto = useCallback(
    async (id: string, change: PhotoChange): Promise<MutationResult> => {
      if (change.kind === 'keep') return OK;
      if (!tripId) return NO_TRIP;
      if (!online) return OFFLINE;
      const previous = tickets.find((t) => t.id === id)?.photoPath ?? null;
      try {
        let path: string | null = null;
        if (change.kind === 'replace') {
          path = await TicketPhotoService.upload(tripId, id, change.photo);
          // Saved before the ticket points at it, so showing it never needs a download.
          await TicketPhotoFiles.keep(path, change.photo.base64);
        }
        let updated: Ticket;
        try {
          updated = await TicketService.setPhotoPath(id, path);
        } catch (e) {
          if (path) {
            TicketPhotoFiles.remove(path);
            await TicketPhotoService.remove([path]); // nothing points at it
          }
          throw e;
        }
        setTickets((current) => TicketModel.sort([...current.filter((t) => t.id !== id), updated]));
        if (previous) {
          TicketPhotoFiles.remove(previous);
          await TicketPhotoService.remove([previous]);
        }
        return OK;
      } catch (e) {
        return failure('Saving ticket photo failed', e);
      }
    },
    [tripId, online, tickets],
  );

  return useMemo<TicketContextValue>(
    () => ({ tickets, loading, error, refresh, addTicket, updateTicket, deleteTicket, setPhoto }),
    [tickets, loading, error, refresh, addTicket, updateTicket, deleteTicket, setPhoto],
  );
}

/** Provides the active trip's tickets. Changing `tripId` resets them without remounting what's inside. */
export function TicketProvider({ tripId, children }: { tripId: string | null; children: ReactNode }) {
  return (
    <PerTripProvider tripId={tripId} context={TicketContext} useStore={useTicketStore}>
      {children}
    </PerTripProvider>
  );
}
