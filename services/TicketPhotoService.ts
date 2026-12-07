import { randomUUID } from 'expo-crypto';
import { photoIdFromPath, photoPath, PickedPhoto } from '../models/TicketPhoto';
import { TripServiceError } from './errors';
import { deleteDoc, getStore, setDoc } from './firebase/Store';
import { C, nowIso, requireMember, TripDoc } from './firebase/support';
import { TicketPhotoFiles } from './TicketPhotoFiles';

/**
 * Ticket photos are shrunk when picked (`PhotoPickerService`) and saved in Firestore, one document
 * per photo in `ticket_photos` (base64 in `data`), so everyone on the trip sees them. Firebase
 * Storage would need the paid Blaze plan. The ticket stores the photo's path `<trip>/<ticket>/<id>.jpg`;
 * `<id>` is the document id. A copy is kept on the phone so the photo opens without downloading again.
 */
interface PhotoDoc {
  trip_id: string;
  ticket_id: string;
  mime_type: string;
  data: string;
  created_by: string;
  created_at: string;
}

function keepCopy(path: string, base64: string): void {
  if (!TicketPhotoFiles.supported) return;
  try {
    TicketPhotoFiles.write(path, base64);
  } catch (e) {
    console.warn('Keeping a copy of a ticket photo failed', e); // only a copy: the saved photo is fine
  }
}

export const TicketPhotoService = {
  /** Save a photo for the ticket and return its path. */
  async upload(tripId: string, ticketId: string, photo: PickedPhoto): Promise<string> {
    const store = await getStore();
    const { uid } = await requireMember(store, tripId);
    const id = randomUUID();
    const path = photoPath(tripId, ticketId, id, photo.extension);
    const doc: PhotoDoc = {
      trip_id: tripId,
      ticket_id: ticketId,
      mime_type: photo.mimeType,
      data: photo.base64,
      created_by: uid,
      created_at: nowIso(),
    };
    try {
      await store.write([setDoc(C.photos, id, { ...doc })]);
    } catch (e) {
      console.warn('Saving a ticket photo failed', e);
      throw new TripServiceError('not_set_up', "Couldn't save that photo. Check your connection and try again.");
    }
    keepCopy(path, photo.base64);
    return path;
  },

  /** Where to show a photo from: the copy on this phone, or the saved photo as a data address. */
  async link(path: string): Promise<string> {
    const local = TicketPhotoFiles.find(path);
    if (local) return local;
    const store = await getStore();
    const doc = await store.get<PhotoDoc>(C.photos, photoIdFromPath(path)).catch((e) => {
      console.warn('Loading a ticket photo failed', e);
      throw new TripServiceError('not_set_up', "Couldn't load this photo. Check your connection and try again.");
    });
    if (!doc) throw new TripServiceError('not_set_up', 'This photo was removed.');
    keepCopy(path, doc.data);
    return `data:${doc.mime_type};base64,${doc.data}`;
  },

  /** Tidy up photos no ticket uses any more. Never throws. */
  async remove(paths: string[]): Promise<void> {
    for (const path of paths) {
      TicketPhotoFiles.remove(path);
      try {
        await (await getStore()).write([deleteDoc(C.photos, photoIdFromPath(path))]);
      } catch (e) {
        console.warn('Removing a ticket photo failed', e);
      }
    }
  },

  /** Remove this phone's copies of a trip's photos. The saved photos go with the trip (`deleteTripCascade`). */
  async removeForTrip(tripId: string): Promise<void> {
    TicketPhotoFiles.removeTrip(tripId);
  },

  /**
   * Before deleting an account: remove this phone's copies of photos on trips only this person is on,
   * which are deleted with it. Does nothing if the deletion is going to be refused (they are the only
   * organizer of a trip that has other members).
   */
  async removeBeforeAccountDeletion(userId: string): Promise<void> {
    try {
      const store = await getStore();
      const mine = await store.query<TripDoc>(C.trips, [{ field: 'member_ids', op: 'array-contains', value: userId }]);
      const refused = mine.some(
        (t) => t.organizer_ids.includes(userId) && t.member_ids.length > 1 && t.organizer_ids.every((o) => o === userId),
      );
      if (refused) return;
      for (const trip of mine) if (trip.member_ids.length === 1) TicketPhotoFiles.removeTrip(trip.id);
    } catch (e) {
      console.warn('Removing photos before account deletion failed', e);
    }
  },
};
