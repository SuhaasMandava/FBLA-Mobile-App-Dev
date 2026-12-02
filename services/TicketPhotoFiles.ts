import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { decodeBase64 } from '../models/TicketPhoto';

/**
 * Where ticket photos live: files in this app's folder on the phone, named by the path stored on
 * the ticket (`<trip>/<ticket>/<file>`). expo-file-system has no web version, so on the web
 * photos can't be kept (`supported` is false).
 */
const supported = Platform.OS !== 'web';
const FOLDER = 'ticket-photos';

const fileFor = (path: string) => new File(Paths.document, FOLDER, ...path.split('/'));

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
  /** False on the web, where photos can't be kept. */
  supported,

  /** The photo's address on the phone, or null if the file is missing. */
  find(path: string): string | null {
    if (!supported) return null;
    try {
      const file = fileFor(path);
      return file.exists ? file.uri : null;
    } catch (e) {
      console.warn('Looking for a saved ticket photo failed', e);
      return null;
    }
  },

  /** Save a photo. Throws if it can't be written, so a ticket never points at a missing file. */
  write(path: string, base64: string): void {
    const file = fileFor(path);
    file.parentDirectory.create({ intermediates: true, idempotent: true });
    file.write(decodeBase64(base64));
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
};
