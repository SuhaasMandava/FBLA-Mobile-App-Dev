import { z } from 'zod';
import { addDays, formatDateRange, isValidClockTime, isValidISODate } from '../utils/dates';
import { NewTicket, Ticket, TICKET_KINDS, TicketKind } from './TicketModel';
import { firstIssuePerField, Validation } from './validation';

export const TICKET_TITLE_MAX = 80;
export const TICKET_LOCATION_MAX = 120;
export const TICKET_CODE_MAX = 40;
export const TICKET_SEAT_MAX = 40;
export const TICKET_NOTES_MAX = 500;
/** Travel days: a ticket may fall this many days before or after the trip (the database checks the same). */
export const TICKET_TRAVEL_DAYS = 7;

/** Letters, numbers, spaces and the punctuation booking references use. */
const CODE_PATTERN = /^[A-Za-z0-9 ._/#-]*$/;

/** Raw values from the ticket form. Optional fields may be empty; `holderId` is '' for the whole group. */
export interface TicketFormValues {
  title: string;
  kind: TicketKind;
  day: string;
  time: string;
  location: string;
  code: string;
  seat: string;
  notes: string;
  holderId: string;
}

export interface TicketFormContext {
  /** The trip's first and last day. */
  range: { start: string; end: string };
  memberIds: string[];
  /** The saved date and holder when editing. Left as they are, they're accepted even if the trip has changed since. */
  original?: Pick<Ticket, 'day' | 'holderId'>;
}

export function emptyTicketForm(day: string): TicketFormValues {
  return { title: '', kind: 'flight', day, time: '', location: '', code: '', seat: '', notes: '', holderId: '' };
}

export function ticketToFormValues(ticket: Ticket): TicketFormValues {
  return {
    title: ticket.title,
    kind: ticket.kind,
    day: ticket.day,
    time: ticket.time ?? '',
    location: ticket.location ?? '',
    code: ticket.code ?? '',
    seat: ticket.seat ?? '',
    notes: ticket.notes ?? '',
    holderId: ticket.holderId ?? '',
  };
}

/** The first and last day a ticket for this trip may be dated. */
export function ticketDateWindow({ start, end }: { start: string; end: string }): { start: string; end: string } {
  return { start: addDays(start, -TICKET_TRAVEL_DAYS), end: addDays(end, TICKET_TRAVEL_DAYS) };
}

const optional = (max: number, what: string) =>
  z.string().trim().max(max, `Keep the ${what} under ${max} characters.`);

/**
 * Syntactic rules live on the fields (required, length, real date and time, code
 * characters); semantic rules relate them to the trip: the date is near it and the
 * holder is on it.
 */
function ticketSchema({ range, memberIds, original }: TicketFormContext) {
  const dates = ticketDateWindow(range);
  return z.object({
    title: z
      .string()
      .trim()
      .min(1, 'Give the ticket a name.')
      .max(TICKET_TITLE_MAX, `Keep the name under ${TICKET_TITLE_MAX} characters.`),
    kind: z.enum(TICKET_KINDS, 'Pick a type.'),
    day: z
      .string()
      .min(1, 'Date is required.')
      .refine((v) => v === '' || isValidISODate(v), 'Date must be a real date.')
      .refine(
        (v) => !isValidISODate(v) || v === original?.day || (v >= dates.start && v <= dates.end),
        `Pick a date within a week of the trip (${formatDateRange(range.start, range.end)}).`,
      ),
    time: z.string().refine((v) => v === '' || isValidClockTime(v), 'Enter a valid time.'),
    location: optional(TICKET_LOCATION_MAX, 'location'),
    code: optional(TICKET_CODE_MAX, 'code').regex(CODE_PATTERN, 'Use letters, numbers, spaces and - . _ / # only.'),
    seat: optional(TICKET_SEAT_MAX, 'seat or gate'),
    notes: optional(TICKET_NOTES_MAX, 'notes'),
    holderId: z
      .string()
      .refine(
        (id) => id === '' || id === original?.holderId || memberIds.includes(id),
        'That person is no longer on this trip.',
      ),
  });
}

/** Validate the ticket form; empty optional fields become null. */
export function validateTicketForm(
  values: TicketFormValues,
  context: TicketFormContext,
): Validation<TicketFormValues, NewTicket> {
  const result = ticketSchema(context).safeParse(values);
  if (!result.success) return { ok: false, errors: firstIssuePerField(result.error) };

  const { title, kind, day, time, location, code, seat, notes, holderId } = result.data;
  return {
    ok: true,
    data: {
      title,
      kind,
      day,
      time: time || null,
      location: location || null,
      code: code || null,
      seat: seat || null,
      notes: notes || null,
      holderId: holderId || null,
    },
  };
}
