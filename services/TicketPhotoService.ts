import { randomUUID } from 'expo-crypto';
import { decodeBase64, photoPath, PickedPhoto } from '../models/TicketPhoto';
import { TripServiceError } from './errors';
import { supabase } from './supabase';

const BUCKET = 'ticket-photos';
/** How long a viewing link works. The app saves its own copy, so it only needs to last the download. */
const LINK_SECONDS = 60 * 60;

/** Storage failures come back as messages (see 016_ticket_photos.sql); turn those into plain language. */
function toPhotoError(error: { message: string }): unknown {
  if (/bucket not found/i.test(error.message)) {
    return new TripServiceError('not_set_up', "Ticket photos aren't switched on for this server yet.");
  }
  if (/row-level security|unauthorized/i.test(error.message)) {
    return new TripServiceError('not_permitted', 'Only whoever added this ticket, or the trip organizer, can change its photo.');
  }
  return error;
}

export const TicketPhotoService = {
  /** Put a photo in the ticket's folder and return where it went. */
  async upload(tripId: string, ticketId: string, photo: PickedPhoto): Promise<string> {
    const path = photoPath(tripId, ticketId, randomUUID(), photo.extension);
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(path, decodeBase64(photo.base64).buffer, { contentType: photo.mimeType });
    if (error) throw toPhotoError(error);
    return path;
  },

  /** A temporary link for viewing a photo. Only people on the trip can get one. */
  async link(path: string): Promise<string> {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, LINK_SECONDS);
    if (error) throw toPhotoError(error);
    return data.signedUrl;
  },

  /** Tidy up files no ticket uses any more. Never throws: a leftover file mustn't fail the change that orphaned it. */
  async remove(paths: string[]): Promise<void> {
    if (paths.length === 0) return;
    try {
      const { error } = await supabase.storage.from(BUCKET).remove(paths);
      if (error) console.warn('Removing ticket photos failed', error.message);
    } catch (e) {
      console.warn('Removing ticket photos failed', e);
    }
  },

  /** Remove every photo on a trip. Call before deleting the trip: afterwards nobody is allowed to. */
  async removeForTrip(tripId: string): Promise<void> {
    try {
      const { data, error } = await supabase.from('tickets').select('photo_path').eq('trip_id', tripId);
      if (error) return; // no tickets table or photo column yet: nothing to remove
      await TicketPhotoService.remove(data.map((row) => row.photo_path as string | null).filter((p) => p !== null));
    } catch (e) {
      console.warn('Removing a trip’s photos failed', e);
    }
  },

  /**
   * Before deleting an account: remove photos on trips only this person is on, which are deleted
   * with it. Does nothing if the deletion is going to be refused (012: they are the only
   * organizer of a trip with other members).
   */
  async removeBeforeAccountDeletion(userId: string): Promise<void> {
    try {
      const { data, error } = await supabase.from('trip_members').select('trip_id, user_id, role');
      if (error) return;
      const mine = data.filter((row) => row.user_id === userId);
      const others = (tripId: string) => data.filter((row) => row.trip_id === tripId && row.user_id !== userId);
      const refused = mine.some((m) => {
        const rest = others(m.trip_id);
        return m.role === 'organizer' && rest.length > 0 && !rest.some((row) => row.role === 'organizer');
      });
      if (refused) return;
      for (const m of mine) if (others(m.trip_id).length === 0) await TicketPhotoService.removeForTrip(m.trip_id);
    } catch (e) {
      console.warn('Removing photos before account deletion failed', e);
    }
  },
};
