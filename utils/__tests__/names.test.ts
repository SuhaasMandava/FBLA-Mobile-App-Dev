import { Trip, TripModel } from '../../models/TripModel';
import { displayNameOf, personName } from '../names';

const trip: Trip = {
  id: 't1',
  name: 'Lake week',
  destination: 'Tahoe',
  startDate: '2027-03-01',
  endDate: '2027-03-05',
  budgetCents: 90000,
  inviteCode: 'AUD234',
  members: [{ userId: 'mia', role: 'organizer', displayName: 'Mia' }],
};

const [withNoa] = TripModel.withFormerMembers(
  [trip],
  [
    { trip_id: 't1', user_id: 'noa', display_name: 'Noa' },
    { trip_id: 'other', user_id: 'pia', display_name: 'Pia' },
  ],
);

describe('names of people on, and gone from, a trip', () => {
  it('keeps only this trip’s former members', () => {
    expect(withNoa.formerMembers).toEqual([{ userId: 'noa', displayName: 'Noa' }]);
  });

  it('names current members, and says "You" for yourself', () => {
    expect(personName(withNoa, 'mia', null)).toBe('Mia');
    expect(personName(withNoa, 'mia', 'mia')).toBe('You');
  });

  it('names someone who left, and says they left', () => {
    expect(personName(withNoa, 'noa', 'mia')).toBe('Noa (left)');
    expect(displayNameOf(withNoa, 'noa')).toBe('Noa');
  });

  it('falls back when nothing is known about the person', () => {
    expect(personName(withNoa, 'gone', 'mia')).toBe('Former member');
    expect(personName(trip, 'noa', 'mia')).toBe('Former member');
    expect(displayNameOf(trip, 'noa')).toBeNull();
  });
});
