import { NewTicket, Ticket, TicketModel, TicketRow } from '../models/TicketModel';
import { Db, getDatabase } from './db/Database';
import { addDaysIso, isAuthorOrOrganizer, isMember, newId, nowIso, requireMember, Session } from './db/support';
import { TripServiceError } from './errors';

const NOT_ALLOWED = 'Only whoever added this ticket, or the trip organizer, can change it.';

/** A ticket's date may fall up to a week outside the trip (an early flight, a late train home). */
async function checkTicket(db: Db, tripId: string, ticket: NewTicket, before: TicketRow | null): Promise<void> {
  if (ticket.holderId && ticket.holderId !== before?.holder_id && !(await isMember(db, tripId, ticket.holderId))) {
    throw new TripServiceError('invalid_assignee', 'That person is no longer on the trip. Refresh and pick someone else.');
  }
  if (ticket.day !== before?.day) {
    const trip = await db.first<{ start_date: string; end_date: string }>(
      'SELECT start_date, end_date FROM trips WHERE id = ?',
      [tripId],
    );
    if (trip && (ticket.day < addDaysIso(trip.start_date, -7) || ticket.day > addDaysIso(trip.end_date, 7))) {
      throw new TripServiceError('day_outside_trip', 'Pick a date within a week of the trip.');
    }
  }
}

async function findEditable(db: Db, id: string): Promise<TicketRow> {
  const row = await db.first<TicketRow>('SELECT * FROM tickets WHERE id = ?', [id]);
  const uid = Session.get();
  if (!row || !uid || !(await isAuthorOrOrganizer(db, row.trip_id, row.created_by, uid))) {
    throw new TripServiceError('ticket_not_found', `That ticket was removed. ${NOT_ALLOWED}`);
  }
  return row;
}

export const TicketService = {
  /** Every ticket on a trip, soonest first. Any member may read them. */
  async listByTrip(tripId: string): Promise<Ticket[]> {
    const db = await getDatabase();
    if (!(await isMember(db, tripId, Session.get()))) return [];
    const rows = await db.all<TicketRow>('SELECT * FROM tickets WHERE trip_id = ?', [tripId]);
    return TicketModel.sort(rows.map(TicketModel.fromRow));
  },

  /** Add a ticket. Any member may. */
  async create(tripId: string, ticket: NewTicket): Promise<Ticket> {
    const db = await getDatabase();
    const uid = await requireMember(db, tripId);
    const id = newId();
    await db.transaction(async () => {
      await checkTicket(db, tripId, ticket, null);
      await db.run(
        `INSERT INTO tickets (id, trip_id, title, kind, day, time, location, confirmation_code, seat, notes, holder_id, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          tripId,
          ticket.title,
          ticket.kind,
          ticket.day,
          ticket.time,
          ticket.location,
          ticket.code,
          ticket.seat,
          ticket.notes,
          ticket.holderId,
          uid,
          nowIso(),
        ],
      );
    });
    return TicketModel.fromRow((await db.first<TicketRow>('SELECT * FROM tickets WHERE id = ?', [id]))!);
  },

  /** Change a ticket. Only whoever added it, or an organizer. */
  async update(id: string, ticket: NewTicket): Promise<Ticket> {
    const db = await getDatabase();
    const before = await findEditable(db, id);
    await db.transaction(async () => {
      await checkTicket(db, before.trip_id, ticket, before);
      await db.run(
        `UPDATE tickets SET title = ?, kind = ?, day = ?, time = ?, location = ?, confirmation_code = ?, seat = ?,
                notes = ?, holder_id = ? WHERE id = ?`,
        [
          ticket.title,
          ticket.kind,
          ticket.day,
          ticket.time,
          ticket.location,
          ticket.code,
          ticket.seat,
          ticket.notes,
          ticket.holderId,
          id,
        ],
      );
    });
    return TicketModel.fromRow((await db.first<TicketRow>('SELECT * FROM tickets WHERE id = ?', [id]))!);
  },

  /** Point a ticket at its photo, or at none. Same people as `update`. */
  async setPhotoPath(id: string, path: string | null): Promise<Ticket> {
    const db = await getDatabase();
    const before = await findEditable(db, id);
    if (path !== null && !path.startsWith(`${before.trip_id}/${id}/`)) {
      throw new TripServiceError('not_permitted', 'That photo belongs to a different ticket.');
    }
    await db.transaction(() => db.run('UPDATE tickets SET photo_path = ? WHERE id = ?', [path, id]));
    return TicketModel.fromRow((await db.first<TicketRow>('SELECT * FROM tickets WHERE id = ?', [id]))!);
  },

  /** Delete a ticket. Only whoever added it, or a trip organizer, may. */
  async remove(id: string): Promise<void> {
    const db = await getDatabase();
    const row = await db.first<{ trip_id: string; created_by: string | null }>(
      'SELECT trip_id, created_by FROM tickets WHERE id = ?',
      [id],
    );
    const uid = Session.get();
    if (!row || !uid || !(await isAuthorOrOrganizer(db, row.trip_id, row.created_by, uid))) {
      throw new TripServiceError('not_permitted', `That ticket is already gone. ${NOT_ALLOWED}`);
    }
    await db.transaction(() => db.run('DELETE FROM tickets WHERE id = ?', [id]));
  },
};
