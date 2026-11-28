import { addDays } from '../utils/dates';
import { TICKET_TITLE_MAX } from './TicketForm';
import { Ticket } from './TicketModel';
import { Trip } from './TripModel';

/**
 * Made-up tickets shown on the Tickets tab while a trip has none of its own, so
 * the tab can be seen working. They are never saved. Every code starts with DEMO.
 * To remove them, delete this file and the two places that import it
 * (screens/TicketsScreen.tsx and screens/TicketScreen.tsx).
 */
const PREFIX = 'sample-';

export const isSampleTicket = (id: string) => id.startsWith(PREFIX);

type Sample = Pick<Ticket, 'title' | 'kind' | 'day' | 'time' | 'location' | 'code' | 'seat' | 'notes'>;

/** Dated to the trip: out on the first day, a day at the park, home on the last. */
export function sampleTickets(trip: Trip): Ticket[] {
  const second = addDays(trip.startDate, 1);
  const parkDay = second <= trip.endDate ? second : trip.startDate;
  const samples: Sample[] = [
    {
      title: `Flight to ${trip.destination}`.slice(0, TICKET_TITLE_MAX),
      kind: 'flight',
      day: trip.startDate,
      time: '08:15',
      location: 'Example International Airport, Terminal 2',
      code: 'DEMO-4K7Q',
      seat: 'Gate B12, seat 14C',
      notes: 'Boarding starts 30 minutes before departure.',
    },
    {
      title: 'Adventure Park day pass',
      kind: 'attraction',
      day: parkDay,
      time: '10:00',
      location: 'Adventure Park, main gate',
      code: 'DEMO-PARK-26',
      seat: 'Group entry',
      notes: 'Bring water. Lockers are by the entrance.',
    },
    {
      title: 'Evening show',
      kind: 'event',
      day: parkDay,
      time: '19:30',
      location: 'Riverside Theater',
      code: 'DEMO-SHOW-88',
      seat: 'Row F, seats 7-10',
      notes: null,
    },
    {
      title: 'Flight home',
      kind: 'flight',
      day: trip.endDate,
      time: '17:40',
      location: 'Example Regional Airport',
      code: 'DEMO-9M2X',
      seat: 'Gate A4, seat 22A',
      notes: null,
    },
  ];
  return samples.map((sample, index) => ({
    ...sample,
    id: `${PREFIX}${index + 1}`,
    tripId: trip.id,
    holderId: null,
    photoPath: null,
    createdBy: null,
    createdAt: `${trip.startDate}T00:00:00Z`,
  }));
}
