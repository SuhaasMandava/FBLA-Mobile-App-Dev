import { PostgrestError } from '@supabase/supabase-js';
import { NewTicket, Ticket, TicketModel, TicketRow } from '../models/TicketModel';
import { TripServiceError } from './errors';
import { supabase } from './supabase';

const INSUFFICIENT_PRIVILEGE = '42501';
/** PostgREST and Postgres, respectively, for a table that doesn't exist (015_tickets.sql not run). */
const MISSING_TABLE = ['PGRST205', '42P01'];
/** PostgREST's code for a column that doesn't exist (016_ticket_photos.sql not run). */
const MISSING_COLUMN = 'PGRST204';
const NOT_ALLOWED = 'Only whoever added this ticket, or the trip organizer, can change it.';

/** Ticket requests fail with a trigger message or an error code (see 015_tickets.sql); turn those into plain language. */
function toTicketError(error: PostgrestError): unknown {
  if (MISSING_TABLE.includes(error.code)) {
    return new TripServiceError('not_set_up', "Tickets aren't switched on for this server yet.");
  }
  if (error.message.includes('ticket_holder_not_member')) {
    return new TripServiceError('invalid_assignee', 'That person is no longer on the trip. Refresh and pick someone else.');
  }
  if (error.message.includes('ticket_day_outside_trip')) {
    return new TripServiceError('day_outside_trip', 'Pick a date within a week of the trip.');
  }
  if (error.code === INSUFFICIENT_PRIVILEGE) return new TripServiceError('not_permitted', "You're not part of this trip.");
  return error;
}

export const TicketService = {
  /** Every ticket on a trip, soonest first. Any member may read them. */
  async listByTrip(tripId: string): Promise<Ticket[]> {
    const { data, error } = await supabase.from('tickets').select('*').eq('trip_id', tripId);
    if (error) throw toTicketError(error);
    return TicketModel.sort((data as TicketRow[]).map(TicketModel.fromRow));
  },

  /** Add a ticket. Any member may. */
  async create(tripId: string, ticket: NewTicket): Promise<Ticket> {
    const { data, error } = await supabase
      .from('tickets')
      .insert(TicketModel.toInsertRow(tripId, ticket))
      .select('*')
      .single();
    if (error) throw toTicketError(error);
    return TicketModel.fromRow(data as TicketRow);
  },

  /** Change a ticket. Only whoever added it, or an organizer; to anyone else it matches no rows. */
  async update(id: string, ticket: NewTicket): Promise<Ticket> {
    const { data, error } = await supabase
      .from('tickets')
      .update(TicketModel.toUpdateRow(ticket))
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw toTicketError(error);
    if (!data) throw new TripServiceError('ticket_not_found', `That ticket was removed. ${NOT_ALLOWED}`);
    return TicketModel.fromRow(data as TicketRow);
  },

  /** Point a ticket at its photo, or at none. Same people as `update`. */
  async setPhotoPath(id: string, path: string | null): Promise<Ticket> {
    const { data, error } = await supabase.from('tickets').update({ photo_path: path }).eq('id', id).select('*').maybeSingle();
    if (error?.code === MISSING_COLUMN) {
      throw new TripServiceError('not_set_up', "Ticket photos aren't switched on for this server yet.");
    }
    if (error) throw toTicketError(error);
    if (!data) throw new TripServiceError('ticket_not_found', `That ticket was removed. ${NOT_ALLOWED}`);
    return TicketModel.fromRow(data as TicketRow);
  },

  /** Delete a ticket. Only whoever added it, or a trip organizer, may. */
  async remove(id: string): Promise<void> {
    const { data, error } = await supabase.from('tickets').delete().eq('id', id).select('id');
    if (error) throw toTicketError(error);
    if (!data || data.length === 0) {
      throw new TripServiceError('not_permitted', `That ticket is already gone. ${NOT_ALLOWED}`);
    }
  },
};
