import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { decodeBase64 } from '../models/TicketPhoto';

/**
 * This phone's own copies of ticket photos, so a ticket opens at a gate with no signal.
 * expo-file-system has no web version, so on the web nothing is saved and photos load from
 * the server. Every method is safe to call anywhere and never throws: a copy that can't be
 * saved only means the photo needs a connection.
 */
const supported = Platform.OS !== 'web';
const FOLDER = 'ticket-photos';

const fileFor = (path: string) => new File(Paths.document, FOLDER, ...path.split('/'));

/** Downloads under way, so the background save and an opened ticket never write one file at once. */
const downloading = new Map<string, Promise<string | null>>();

function prepare(path: string): File {
  const file = fileFor(path);
  file.parentDirectory.create({ intermediates: true, idempotent: true });
  return file;
}

function removeFolder(...parts: string[]): void {
  if (!supported) return;
  try {
    const folder = new Directory(Paths.document, FOLDER, ...parts);
    if (folder.exists) folder.delete();
  } catch (e) {
    console.warn('Removing saved ticket photos failed', e);
  }
}

export const TicketPhotoFiles = {
  /** False on the web, where no copies are kept. */
  supported,

  /** Where this photo is saved on the phone, or null if it isn't (or is still arriving). */
  find(path: string): string | null {
    if (!supported || downloading.has(path)) return null;
    try {
      const file = fileFor(path);
      return file.exists ? file.uri : null;
    } catch (e) {
      console.warn('Looking for a saved ticket photo failed', e);
      return null;
    }
  },

  /** Keep a copy of a photo just picked on this phone, without downloading it again. */
  async keep(path: string, base64: string): Promise<void> {
    if (!supported) return;
    try {
      await prepare(path).write(decodeBase64(base64));
    } catch (e) {
      console.warn('Saving a ticket photo failed', e);
    }
  },

  /** Download a photo from its link and return the saved copy's address, or null if that didn't work. */
  download(path: string, url: string): Promise<string | null> {
    if (!supported) return Promise.resolve(null);
    const running = downloading.get(path);
    if (running) return running;
    const started = (async () => {
      try {
        const file = await File.downloadFileAsync(url, prepare(path), { idempotent: true });
        return file.uri;
      } catch (e) {
        console.warn('Downloading a ticket photo failed', e);
        TicketPhotoFiles.remove(path); // never leave half a picture behind
        return null;
      } finally {
        downloading.delete(path);
      }
    })();
    downloading.set(path, started);
    return started;
  },

  remove(path: string): void {
    if (!supported) return;
    try {
      const file = fileFor(path);
      if (file.exists) file.delete();
    } catch (e) {
      console.warn('Removing a saved ticket photo failed', e);
    }
  },

  /** After leaving or deleting a trip. */
  removeTrip(tripId: string): void {
    removeFolder(tripId);
  },

  /** On sign-out: nothing of this account stays on the phone. */
  clear(): void {
    removeFolder();
  },
};
