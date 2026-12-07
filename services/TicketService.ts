import { NewTicket, Ticket, TicketModel, TicketRow } from '../models/TicketModel';
import { TripServiceError } from './errors';
import { deleteDoc, getStore, Row, setDoc, Store, updateDoc } from './firebase/Store';
import { addDaysIso, C, getTrip, isAuthorOrOrganizer, isMemberOf, newId, nowIso, requireMember, Session, TripDoc } from './firebase/support';

const NOT_ALLOWED = 'Only whoever added this ticket, or the trip organizer, can change it.';

/** A ticket's date may fall up to a week outside the trip (an early flight, a late train home). */
function checkTicket(trip: TripDoc, ticket: NewTicket, before: TicketRow | null): void {
  if (ticket.holderId && ticket.holderId !== before?.holder_id && !trip.member_ids.includes(ticket.holderId)) {
    throw new TripServiceError('invalid_assignee', 'That person is no longer on the trip. Refresh and pick someone else.');
  }
  if (ticket.day !== before?.day) {
    if (ticket.day < addDaysIso(trip.start_date, -7) || ticket.day > addDaysIso(trip.end_date, 7)) {
      throw new TripServiceError('day_outside_trip', 'Pick a date within a week of the trip.');
    }
  }
}

async function findEditable(store: Store, id: string): Promise<{ row: TicketRow; trip: TripDoc }> {
  const row = await store.get<TicketRow>(C.tickets, id).catch(() => null);
  const uid = Session.get();
  if (!row || !uid || !(await isAuthorOrOrganizer(store, row.trip_id, row.created_by, uid))) {
    throw new TripServiceError('ticket_not_found', `That ticket was removed. ${NOT_ALLOWED}`);
  }
  return { row, trip: (await getTrip(store, row.trip_id))! };
}

const fields = (ticket: NewTicket) => ({
  title: ticket.title,
  kind: ticket.kind,
  day: ticket.day,
  time: ticket.time,
  location: ticket.location,
  confirmation_code: ticket.code,
  seat: ticket.seat,
  notes: ticket.notes,
  holder_id: ticket.holderId,
});

export const TicketService = {
  /** Every ticket on a trip, soonest first. Any member may read them. */
  async listByTrip(tripId: string): Promise<Ticket[]> {
    const store = await getStore();
    if (!isMemberOf(await getTrip(store, tripId), Session.get())) return [];
    const rows = await store.query<TicketRow>(C.tickets, [{ field: 'trip_id', op: '==', value: tripId }]);
    return TicketModel.sort(rows.map(TicketModel.fromRow));
  },

  /** Add a ticket. Any member may. */
  async create(tripId: string, ticket: NewTicket): Promise<Ticket> {
    const store = await getStore();
    const { uid, trip } = await requireMember(store, tripId);
    checkTicket(trip, ticket, null);
    const id = newId();
    const row = { id, trip_id: tripId, ...fields(ticket), photo_path: null, created_by: uid, created_at: nowIso() };
    await store.write([setDoc(C.tickets, id, row as Row)]);
    return TicketModel.fromRow(row as TicketRow);
  },

  /** Change a ticket. Only whoever added it, or an organizer. */
  async update(id: string, ticket: NewTicket): Promise<Ticket> {
    const store = await getStore();
    const { row, trip } = await findEditable(store, id);
    checkTicket(trip, ticket, row);
    await store.write([updateDoc(C.tickets, id, fields(ticket))]);
    return TicketModel.fromRow((await store.get<TicketRow>(C.tickets, id))!);
  },

  /** Point a ticket at its photo, or at none. Same people as `update`. */
  async setPhotoPath(id: string, path: string | null): Promise<Ticket> {
    const store = await getStore();
    const { row } = await findEditable(store, id);
    if (path !== null && !path.startsWith(`${row.trip_id}/${id}/`)) {
      throw new TripServiceError('not_permitted', 'That photo belongs to a different ticket.');
    }
    await store.write([updateDoc(C.tickets, id, { photo_path: path })]);
    return TicketModel.fromRow((await store.get<TicketRow>(C.tickets, id))!);
  },

  /** Delete a ticket. Only whoever added it, or a trip organizer, may. */
  async remove(id: string): Promise<void> {
    const store = await getStore();
    const row = await store.get<{ trip_id: string; created_by: string | null }>(C.tickets, id).catch(() => null);
    const uid = Session.get();
    if (!row || !uid || !(await isAuthorOrOrganizer(store, row.trip_id, row.created_by, uid))) {
      throw new TripServiceError('not_permitted', `That ticket is already gone. ${NOT_ALLOWED}`);
    }
    await store.write([deleteDoc(C.tickets, id)]);
  },
};
