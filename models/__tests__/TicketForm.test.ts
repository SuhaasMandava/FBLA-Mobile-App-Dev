import {
  emptyTicketForm,
  TicketFormContext,
  TicketFormValues,
  ticketDateWindow,
  ticketToFormValues,
  validateTicketForm,
} from '../TicketForm';
import { Ticket } from '../TicketModel';

const context: TicketFormContext = { range: { start: '2027-03-01', end: '2027-03-05' }, memberIds: ['mia', 'ray'] };

const valid = (overrides: Partial<TicketFormValues> = {}): TicketFormValues => ({
  ...emptyTicketForm('2027-03-01'),
  title: 'Flight out',
  ...overrides,
});

function errorsOf(values: TicketFormValues, with_: TicketFormContext = context) {
  const result = validateTicketForm(values, with_);
  if (result.ok) throw new Error('expected the form to be rejected');
  return result.errors;
}

function dataOf(values: TicketFormValues, with_: TicketFormContext = context) {
  const result = validateTicketForm(values, with_);
  if (!result.ok) throw new Error(`expected the form to pass: ${JSON.stringify(result.errors)}`);
  return result.data;
}

describe('validateTicketForm: syntactic rules', () => {
  it('requires a name, trims it, and limits it to 80 characters', () => {
    expect(errorsOf(valid({ title: '  ' })).title).toBe('Give the ticket a name.');
    expect(dataOf(valid({ title: '  Park pass ' })).title).toBe('Park pass');
    expect(errorsOf(valid({ title: 'x'.repeat(81) })).title).toMatch(/under 80/);
  });

  it('requires a real date and a valid time', () => {
    expect(errorsOf(valid({ day: '' })).day).toBe('Date is required.');
    expect(errorsOf(valid({ day: '2027-02-30' })).day).toBe('Date must be a real date.');
    expect(errorsOf(valid({ time: '25:00' })).time).toBe('Enter a valid time.');
  });

  it('accepts ordinary confirmation codes and refuses symbols that are not part of one', () => {
    expect(dataOf(valid({ code: ' ABC-123 /4 #7 ' })).code).toBe('ABC-123 /4 #7');
    expect(errorsOf(valid({ code: '<script>' })).code).toMatch(/letters, numbers/);
    expect(errorsOf(valid({ code: 'A'.repeat(41) })).code).toMatch(/under 40/);
  });

  it('limits the optional fields', () => {
    expect(errorsOf(valid({ location: 'x'.repeat(121) })).location).toMatch(/under 120/);
    expect(errorsOf(valid({ seat: 'x'.repeat(41) })).seat).toMatch(/under 40/);
    expect(errorsOf(valid({ notes: 'x'.repeat(501) })).notes).toMatch(/under 500/);
  });

  it('saves empty optional fields as nothing', () => {
    expect(dataOf(valid())).toEqual({
      title: 'Flight out',
      kind: 'flight',
      day: '2027-03-01',
      time: null,
      location: null,
      code: null,
      seat: null,
      notes: null,
      holderId: null,
    });
  });
});

describe('validateTicketForm: semantic rules', () => {
  it('allows travel days up to a week either side of the trip', () => {
    expect(ticketDateWindow(context.range)).toEqual({ start: '2027-02-22', end: '2027-03-12' });
    expect(dataOf(valid({ day: '2027-02-22' })).day).toBe('2027-02-22');
    expect(dataOf(valid({ day: '2027-03-12' })).day).toBe('2027-03-12');
    expect(errorsOf(valid({ day: '2027-02-21' })).day).toMatch(/within a week of the trip/);
    expect(errorsOf(valid({ day: '2027-03-13' })).day).toMatch(/within a week of the trip/);
  });

  it('needs the holder to be on the trip', () => {
    expect(dataOf(valid({ holderId: 'ray' })).holderId).toBe('ray');
    expect(errorsOf(valid({ holderId: 'gone' })).holderId).toBe('That person is no longer on this trip.');
  });

  it('leaves a saved date and holder alone, even if the trip changed since', () => {
    const editing = { ...context, original: { day: '2027-01-10', holderId: 'gone' } };
    expect(dataOf(valid({ day: '2027-01-10', holderId: 'gone' }), editing)).toMatchObject({ holderId: 'gone' });
    expect(errorsOf(valid({ day: '2027-01-11' }), editing).day).toMatch(/within a week/);
  });
});

describe('ticketToFormValues', () => {
  it('fills the form from a saved ticket', () => {
    const ticket: Ticket = {
      id: 'k1',
      tripId: 't1',
      title: 'Show',
      kind: 'event',
      day: '2027-03-02',
      time: '19:30',
      location: null,
      code: 'XY12',
      seat: null,
      notes: null,
      holderId: null,
      photoPath: null,
      createdBy: 'mia',
      createdAt: '2027-01-01T00:00:00Z',
    };
    expect(ticketToFormValues(ticket)).toEqual({
      title: 'Show',
      kind: 'event',
      day: '2027-03-02',
      time: '19:30',
      location: '',
      code: 'XY12',
      seat: '',
      notes: '',
      holderId: '',
    });
  });
});
