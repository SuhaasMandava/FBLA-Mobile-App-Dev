import { personName } from '../utils/names';
import { Trip, TripModel } from './TripModel';

/**
 * Domain shape of a ticket or booking (a flight, a park pass, a show) plus the
 * mapping to/from the Supabase `tickets` row. Pure data: no React, no network.
 */
export const TICKET_KINDS = ['flight', 'transit', 'attraction', 'event', 'other'] as const;
export type TicketKind = (typeof TICKET_KINDS)[number];

export const TICKET_KIND_LABELS: Record<TicketKind, string> = {
  flight: 'Flight',
  transit: 'Train or Bus',
  attraction: 'Attraction',
  event: 'Show or Event',
  other: 'Other',
};

export interface Ticket {
  id: string;
  tripId: string;
  title: string;
  kind: TicketKind;
  day: string; // YYYY-MM-DD
  time: string | null; // 24-hour HH:MM
  location: string | null;
  /** The confirmation or booking reference to show at the gate. */
  code: string | null;
  /** Seat, gate, row: whatever finds your place. */
  seat: string | null;
  notes: string | null;
  /** Whose ticket it is; null means the whole group. */
  holderId: string | null;
  /** Where its photo is kept in storage (016), or null. */
  photoPath: string | null;
  createdBy: string | null;
  createdAt: string; // ISO timestamp
}

export interface TicketRow {
  id: string;
  trip_id: string;
  title: string;
  kind: string | null;
  day: string;
  time: string | null; // Postgres returns HH:MM:SS
  location: string | null;
  confirmation_code: string | null;
  seat: string | null;
  notes: string | null;
  holder_id: string | null;
  /** Absent until 016_ticket_photos.sql is run. */
  photo_path?: string | null;
  created_by: string | null;
  created_at: string;
}

/** What the form supplies; the id, trip, author and timestamp are assigned on save. */
export type NewTicket = Pick<
  Ticket,
  'title' | 'kind' | 'day' | 'time' | 'location' | 'code' | 'seat' | 'notes' | 'holderId'
>;

const isKind = (value: unknown): value is TicketKind =>
  typeof value === 'string' && (TICKET_KINDS as readonly string[]).includes(value);

/** Day, then time; a ticket with no time covers the whole day, so it leads. */
const bySoonest = (a: Ticket, b: Ticket) =>
  a.day.localeCompare(b.day) || (a.time ?? '').localeCompare(b.time ?? '') || a.id.localeCompare(b.id);

export const TicketModel = {
  fromRow(row: TicketRow): Ticket {
    return {
      id: row.id,
      tripId: row.trip_id,
      title: row.title,
      kind: isKind(row.kind) ? row.kind : 'other',
      day: row.day,
      time: row.time ? row.time.slice(0, 5) : null,
      location: row.location ?? null,
      code: row.confirmation_code ?? null,
      seat: row.seat ?? null,
      notes: row.notes ?? null,
      holderId: row.holder_id ?? null,
      photoPath: row.photo_path ?? null,
      createdBy: row.created_by ?? null,
      createdAt: row.created_at,
    };
  },

  toInsertRow(tripId: string, ticket: NewTicket) {
    return { trip_id: tripId, ...TicketModel.toUpdateRow(ticket) };
  },

  toUpdateRow(ticket: NewTicket) {
    return {
      title: ticket.title,
      kind: ticket.kind,
      day: ticket.day,
      time: ticket.time,
      location: ticket.location,
      confirmation_code: ticket.code,
      seat: ticket.seat,
      notes: ticket.notes,
      holder_id: ticket.holderId,
    };
  },

  sort(tickets: Ticket[]): Ticket[] {
    return [...tickets].sort(bySoonest);
  },

  /** Today's and later tickets soonest first; earlier ones latest first. */
  split(tickets: Ticket[], today: string): { upcoming: Ticket[]; past: Ticket[] } {
    const sorted = TicketModel.sort(tickets);
    return {
      upcoming: sorted.filter((t) => t.day >= today),
      past: sorted.filter((t) => t.day < today).reverse(),
    };
  },

  /** The same rule the database enforces: whoever added a ticket, or a trip organizer, can change or delete it. */
  canManage(ticket: Ticket, trip: Trip, userId: string | null): boolean {
    return userId !== null && (ticket.createdBy === userId || TripModel.isOrganizer(trip, userId));
  },

  /** "Everyone", "You", or the holder's name. */
  holderLabel(trip: Trip, holderId: string | null, me: string | null): string {
    return holderId === null ? 'Everyone' : personName(trip, holderId, me);
  },
};
