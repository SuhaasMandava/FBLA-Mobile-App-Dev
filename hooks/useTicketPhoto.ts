import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../services/errors';
import { TicketPhotoFiles } from '../services/TicketPhotoFiles';
import { TicketPhotoService } from '../services/TicketPhotoService';
import { useNetwork } from './useNetwork';

interface Loaded {
  path: string;
  uri: string | null;
  error: string | null;
}

const NOT_SAVED = "This photo isn't saved on this phone yet. Connect once to download it.";

/** Where to show a ticket's photo from: the copy on this phone if there is one, otherwise the server. */
async function locate(path: string, online: boolean): Promise<Loaded> {
  const saved = TicketPhotoFiles.find(path);
  if (saved) return { path, uri: saved, error: null };
  if (!online) return { path, uri: null, error: NOT_SAVED };
  try {
    const link = await TicketPhotoService.link(path);
    return { path, uri: (await TicketPhotoFiles.download(path, link)) ?? link, error: null };
  } catch (e) {
    console.warn('Loading a ticket photo failed', e);
    return { path, uri: null, error: getErrorMessage(e) };
  }
}

/** The picture for a ticket's saved photo (`path` null: the ticket has none). */
export function useTicketPhoto(path: string | null) {
  const { online } = useNetwork();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!path) return;
    let active = true;
    void locate(path, online).then((result) => {
      if (active) setLoaded(result);
    });
    return () => {
      active = false;
    };
  }, [path, online, attempt]);

  const retry = useCallback(() => {
    if (path) TicketPhotoFiles.remove(path); // a saved copy that won't draw is fetched again
    setLoaded(null);
    setAttempt((n) => n + 1);
  }, [path]);

  // An answer for a previous photo doesn't count.
  const current = loaded && loaded.path === path ? loaded : null;
  return { uri: current?.uri ?? null, error: current?.error ?? null, loading: path !== null && current === null, retry };
}
