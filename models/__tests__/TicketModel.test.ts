import { isSampleTicket, sampleTickets } from '../SampleTickets';
import { validateTicketForm, ticketToFormValues } from '../TicketForm';
import { Ticket, TicketModel, TicketRow } from '../TicketModel';
import { Trip } from '../TripModel';

const trip: Trip = {
  id: 't1',
  name: 'Lake week',
  destination: 'Tahoe',
  startDate: '2027-03-01',
  endDate: '2027-03-05',
  budgetCents: 90000,
  inviteCode: 'AUD234',
  members: [
    { userId: 'mia', role: 'organizer', displayName: 'Mia' },
    { userId: 'ray', role: 'member', displayName: 'Ray' },
    { userId: 'sky', role: 'member', displayName: 'Sky' },
  ],
};

const row: TicketRow = {
  id: 'k1',
  trip_id: 't1',
  title: 'Flight out',
  kind: 'flight',
  day: '2027-03-01',
  time: '08:15:00',
  location: 'Gate B12',
  confirmation_code: 'ABC123',
  seat: '14C',
  notes: null,
  holder_id: 'ray',
  created_by: 'ray',
  created_at: '2027-01-01T00:00:00Z',
};

const ticket = (overrides: Partial<Ticket>): Ticket => ({ ...TicketModel.fromRow(row), ...overrides });

describe('TicketModel', () => {
  it('reads a database row, trimming the seconds off the time', () => {
    expect(TicketModel.fromRow(row)).toMatchObject({ code: 'ABC123', holderId: 'ray', time: '08:15' });
    expect(TicketModel.fromRow({ ...row, kind: 'boat' }).kind).toBe('other');
  });

  it('writes only the columns people may change', () => {
    // The photo is saved separately, so ordinary saves work on a server without photos.
    const { id, tripId, photoPath, createdBy, createdAt, ...fields } = TicketModel.fromRow({ ...row, photo_path: 'a/b/c.jpg' });
    expect(photoPath).toBe('a/b/c.jpg');
    expect(TicketModel.toInsertRow('t1', fields)).toEqual({
      trip_id: 't1',
      title: 'Flight out',
      kind: 'flight',
      day: '2027-03-01',
      time: '08:15',
      location: 'Gate B12',
      confirmation_code: 'ABC123',
      seat: '14C',
      notes: null,
      holder_id: 'ray',
    });
  });

  it('lists what is coming soonest first, and what has passed latest first', () => {
    const tickets = [
      ticket({ id: 'later', day: '2027-03-04' }),
      ticket({ id: 'old', day: '2027-02-27' }),
      ticket({ id: 'evening', day: '2027-03-02', time: '19:00' }),
      ticket({ id: 'allDay', day: '2027-03-02', time: null }),
      ticket({ id: 'recent', day: '2027-03-01' }),
    ];
    const { upcoming, past } = TicketModel.split(tickets, '2027-03-02');
    expect(upcoming.map((t) => t.id)).toEqual(['allDay', 'evening', 'later']);
    expect(past.map((t) => t.id)).toEqual(['recent', 'old']);
  });

  it('lets whoever added a ticket, or an organizer, change it', () => {
    expect(TicketModel.canManage(ticket({}), trip, 'ray')).toBe(true);
    expect(TicketModel.canManage(ticket({}), trip, 'mia')).toBe(true);
    expect(TicketModel.canManage(ticket({}), trip, 'sky')).toBe(false);
    expect(TicketModel.canManage(ticket({ createdBy: null }), trip, null)).toBe(false);
  });

  it('says who a ticket is for', () => {
    expect(TicketModel.holderLabel(trip, null, 'ray')).toBe('Everyone');
    expect(TicketModel.holderLabel(trip, 'ray', 'ray')).toBe('You');
    expect(TicketModel.holderLabel(trip, 'sky', 'ray')).toBe('Sky');
    expect(TicketModel.holderLabel(trip, 'gone', 'ray')).toBe('Former member');
  });
});

describe('sample tickets', () => {
  const samples = sampleTickets(trip);

  it('are clearly marked as made up', () => {
    expect(samples.length).toBeGreaterThanOrEqual(3);
    expect(samples.every((t) => isSampleTicket(t.id) && t.code?.startsWith('DEMO'))).toBe(true);
    expect(isSampleTicket('k1')).toBe(false);
  });

  it('fall on the trip’s own dates and pass the form’s rules', () => {
    const context = { range: { start: trip.startDate, end: trip.endDate }, memberIds: [] };
    for (const sample of samples) {
      expect(sample.day >= trip.startDate && sample.day <= trip.endDate).toBe(true);
      expect(validateTicketForm(ticketToFormValues(sample), context).ok).toBe(true);
    }
  });

  it('stay inside a one-day trip', () => {
    const dayTrip = { ...trip, endDate: trip.startDate };
    expect(sampleTickets(dayTrip).every((t) => t.day === trip.startDate)).toBe(true);
  });

  it('keep long destination names within the title limit', () => {
    const far = { ...trip, destination: 'x'.repeat(120) };
    expect(sampleTickets(far).every((t) => t.title.length <= 80)).toBe(true);
  });
});
