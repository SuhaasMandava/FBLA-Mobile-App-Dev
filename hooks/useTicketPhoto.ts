import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../services/errors';
import { TicketPhotoService } from '../services/TicketPhotoService';

interface Loaded {
  path: string;
  uri: string | null;
  error: string | null;
}

async function locate(path: string): Promise<Loaded> {
  try {
    return { path, uri: await TicketPhotoService.link(path), error: null };
  } catch (e) {
    console.warn('Loading a ticket photo failed', e);
    return { path, uri: null, error: getErrorMessage(e) };
  }
}

/** The picture for a ticket's saved photo (`path` null: the ticket has none). */
export function useTicketPhoto(path: string | null) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!path) return;
    let active = true;
    void locate(path).then((result) => {
      if (active) setLoaded(result);
    });
    return () => {
      active = false;
    };
  }, [path, attempt]);

  const retry = useCallback(() => {
    setLoaded(null);
    setAttempt((n) => n + 1);
  }, []);

  // An answer for a previous photo doesn't count.
  const current = loaded && loaded.path === path ? loaded : null;
  return { uri: current?.uri ?? null, error: current?.error ?? null, loading: path !== null && current === null, retry };
}
