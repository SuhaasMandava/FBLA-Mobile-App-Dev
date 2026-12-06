import { IdeaModel, TripIdea } from '../IdeaModel';
import { validateCreateTripForm } from '../TripForm';

const idea = (id: string, votes: number, createdBy: string | null = 'u1', createdAt = '2026-12-01T00:00:00Z'): TripIdea => ({
  id,
  tripId: 't',
  destination: id,
  plan: '',
  estCostCents: null,
  createdBy,
  createdAt,
  votes,
});

describe('IdeaModel', () => {
  it('finds a clear winner or the tied leaders', () => {
    expect(IdeaModel.leaders([idea('a', 2), idea('b', 1)]).map((i) => i.id)).toEqual(['a']);
    expect(IdeaModel.leaders([idea('a', 1), idea('b', 1), idea('c', 0)]).map((i) => i.id)).toEqual(['a', 'b']);
    expect(IdeaModel.leaders([])).toEqual([]);
  });

  it('never lets people vote for their own idea', () => {
    expect(IdeaModel.canVoteFor(idea('a', 0, 'me'), 'me')).toBe(false);
    expect(IdeaModel.canVoteFor(idea('a', 0, 'you'), 'me')).toBe(true);
    expect(IdeaModel.canVoteFor(idea('a', 0, 'you'), null)).toBe(false);
    expect(IdeaModel.hasNothingToVoteFor([idea('a', 0, 'me')], 'me')).toBe(true);
  });

  it('lists oldest first while collecting, most votes first after', () => {
    const list = [idea('late', 3, 'u', '2026-12-02T00:00:00Z'), idea('early', 1, 'u', '2026-12-01T00:00:00Z')];
    expect(IdeaModel.sorted(list, 'ideas').map((i) => i.id)).toEqual(['early', 'late']);
    expect(IdeaModel.sorted(list, 'voting').map((i) => i.id)).toEqual(['late', 'early']);
    expect(IdeaModel.votesLabel(1)).toBe('1 vote');
    expect(IdeaModel.votesLabel(0)).toBe('0 votes');
  });

  it('creates a trip without a destination when the group will vote', () => {
    const values = { name: 'Spring Break', destination: '', startDate: '2027-03-10', endDate: '2027-03-14', budget: '2000' };
    expect(validateCreateTripForm(values, '2026-12-01').ok).toBe(false);
    const result = validateCreateTripForm({ ...values, voteOnDestination: true }, '2026-12-01');
    expect(result).toEqual({
      ok: true,
      data: { name: 'Spring Break', destination: '', startDate: '2027-03-10', endDate: '2027-03-14', budgetCents: 200000, stage: 'ideas' },
    });
  });
});
