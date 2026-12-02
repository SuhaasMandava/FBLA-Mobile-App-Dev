import { randomUUID } from 'expo-crypto';
import { photoPath, PickedPhoto } from '../models/TicketPhoto';
import { getDatabase } from './db/Database';
import { TripServiceError } from './errors';
import { TicketPhotoFiles } from './TicketPhotoFiles';

/** Ticket photos are files on this phone; the ticket row only stores their path. */
export const TicketPhotoService = {
  /** Save a photo in the ticket's folder and return its path. */
  async upload(tripId: string, ticketId: string, photo: PickedPhoto): Promise<string> {
    if (!TicketPhotoFiles.supported) {
      throw new TripServiceError('not_set_up', 'Ticket photos need the phone app. They can\'t be saved in a browser.');
    }
    const path = photoPath(tripId, ticketId, randomUUID(), photo.extension);
    try {
      TicketPhotoFiles.write(path, photo.base64);
    } catch (e) {
      console.warn('Saving a ticket photo failed', e);
      throw new TripServiceError('not_set_up', "Couldn't save that photo on this phone. Check its free space and try again.");
    }
    return path;
  },

  /** Where to show a photo from. */
  async link(path: string): Promise<string> {
    const uri = TicketPhotoFiles.find(path);
    if (!uri) throw new TripServiceError('not_set_up', "This photo isn't on this phone anymore.");
    return uri;
  },

  /** Tidy up files no ticket uses any more. Never throws. */
  async remove(paths: string[]): Promise<void> {
    for (const path of paths) TicketPhotoFiles.remove(path);
  },

  /** Remove every photo on a trip. Call before deleting the trip, while its tickets can still be read. */
  async removeForTrip(tripId: string): Promise<void> {
    TicketPhotoFiles.removeTrip(tripId);
  },

  /**
   * Before deleting an account: remove photos on trips only this person is on, which are deleted
   * with it. Does nothing if the deletion is going to be refused (they are the only organizer
   * of a trip that has other members).
   */
  async removeBeforeAccountDeletion(userId: string): Promise<void> {
    try {
      const db = await getDatabase();
      const rows = await db.all<{ trip_id: string; user_id: string; role: string }>(
        'SELECT trip_id, user_id, role FROM trip_members',
      );
      const mine = rows.filter((row) => row.user_id === userId);
      const others = (tripId: string) => rows.filter((row) => row.trip_id === tripId && row.user_id !== userId);
      const refused = mine.some((m) => {
        const rest = others(m.trip_id);
        return m.role === 'organizer' && rest.length > 0 && !rest.some((row) => row.role === 'organizer');
      });
      if (refused) return;
      for (const m of mine) if (others(m.trip_id).length === 0) TicketPhotoFiles.removeTrip(m.trip_id);
    } catch (e) {
      console.warn('Removing photos before account deletion failed', e);
    }
  },
};
