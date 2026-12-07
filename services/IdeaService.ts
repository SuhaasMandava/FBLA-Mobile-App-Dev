import {
  EMPTY_IDEA_BOARD,
  IDEA_DESTINATION_MAX,
  IDEA_PLAN_MAX,
  IdeaBoard,
  IdeaModel,
  IdeaRow,
  MIN_IDEAS_TO_VOTE,
  NewIdea,
  TripIdea,
} from '../models/IdeaModel';
import { Trip } from '../models/TripModel';
import { TripServiceError } from './errors';
import { deleteDoc, getStore, Row, setDoc, Store, updateDoc } from './firebase/Store';
import {
  C,
  getTrip,
  isAuthorOrOrganizer,
  isMemberOf,
  isOrganizerOf,
  newId,
  nowIso,
  requireMember,
  Session,
  TripDoc,
} from './firebase/support';
import { TripService } from './TripService';

const NOT_ORGANIZER = 'Only the trip organizer can do that.';

interface VoteRow {
  trip_id: string;
  voter_id: string;
  idea_id: string;
  created_at: string;
}

const byTrip = (tripId: string) => [{ field: 'trip_id', op: '==' as const, value: tripId }];
const voteId = (tripId: string, voterId: string) => `${tripId}_${voterId}`;

/** Votes from people who have left the trip don't count. */
async function loadVotes(store: Store, trip: TripDoc): Promise<VoteRow[]> {
  return (await store.query<VoteRow>(C.votes, byTrip(trip.id))).filter((v) => trip.member_ids.includes(v.voter_id));
}

/** Ideas with their vote counts, oldest first. */
async function loadIdeas(store: Store, trip: TripDoc): Promise<TripIdea[]> {
  const [ideas, votes] = await Promise.all([store.query<Omit<IdeaRow, 'votes'>>(C.ideas, byTrip(trip.id)), loadVotes(store, trip)]);
  ideas.sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  return ideas.map((i) => IdeaModel.fromRow({ ...i, votes: votes.filter((v) => v.idea_id === i.id).length }));
}

function cleanIdea(input: NewIdea): NewIdea {
  const destination = input.destination.trim();
  const plan = input.plan.trim();
  if (!destination) throw new TripServiceError('invalid_idea', 'Say where the group could go.');
  if (destination.length > IDEA_DESTINATION_MAX) {
    throw new TripServiceError('invalid_idea', `Keep the place under ${IDEA_DESTINATION_MAX} characters.`);
  }
  if (plan.length > IDEA_PLAN_MAX) {
    throw new TripServiceError('invalid_idea', `Keep the plan under ${IDEA_PLAN_MAX} characters.`);
  }
  if (input.estCostCents !== null && (!Number.isInteger(input.estCostCents) || input.estCostCents < 0)) {
    throw new TripServiceError('invalid_idea', 'Enter a cost like 400, or leave it blank.');
  }
  return { destination, plan, estCostCents: input.estCostCents };
}

export const IdeaService = {
  /** The Idea Board for a trip: its stage, every idea with votes, and how the signed-in person voted. */
  async getBoard(tripId: string): Promise<IdeaBoard> {
    const store = await getStore();
    const uid = Session.get();
    const trip = await getTrip(store, tripId).catch(() => null);
    if (!trip || !isMemberOf(trip, uid)) return EMPTY_IDEA_BOARD;
    const votes = await loadVotes(store, trip);
    return {
      stage: trip.stage ?? 'planned',
      ideas: await loadIdeas(store, trip),
      myVoteIdeaId: votes.find((v) => v.voter_id === uid)?.idea_id ?? null,
      votedCount: votes.length,
      chosenIdeaId: trip.chosen_idea_id ?? null,
    };
  },

  /** Suggest a place and what to do there. Any member may, while the trip is collecting ideas. */
  async addIdea(tripId: string, input: NewIdea): Promise<void> {
    const store = await getStore();
    const { uid, trip } = await requireMember(store, tripId);
    const idea = cleanIdea(input);
    if (trip.stage !== 'ideas') throw new TripServiceError('ideas_closed', 'Voting has started, so new ideas are closed.');
    const id = newId();
    const row = {
      id,
      trip_id: tripId,
      destination: idea.destination,
      plan: idea.plan,
      est_cost_cents: idea.estCostCents,
      created_by: uid,
      created_at: nowIso(),
    };
    await store.write([setDoc(C.ideas, id, row as Row)]);
  },

  /** Take an idea back. Only whoever suggested it, or the organizer, may, and only before voting starts. */
  async deleteIdea(ideaId: string): Promise<void> {
    const store = await getStore();
    const idea = await store.get<{ trip_id: string; created_by: string | null }>(C.ideas, ideaId).catch(() => null);
    const uid = Session.get();
    if (!idea || !uid || !(await isAuthorOrOrganizer(store, idea.trip_id, idea.created_by, uid))) {
      throw new TripServiceError('not_permitted', 'Only whoever suggested this idea, or the organizer, can delete it.');
    }
    if ((await getTrip(store, idea.trip_id))?.stage !== 'ideas') {
      throw new TripServiceError('ideas_closed', "Voting has started, so ideas can't be removed.");
    }
    await store.write([deleteDoc(C.ideas, ideaId)]);
  },

  /** Organizer only: lock the ideas and open voting. Needs at least two ideas to choose from. */
  async startVoting(tripId: string): Promise<Trip> {
    const store = await getStore();
    const trip = await getTrip(store, tripId).catch(() => null);
    if (!isOrganizerOf(trip, Session.get())) throw new TripServiceError('not_permitted', NOT_ORGANIZER);
    if (trip!.stage !== 'ideas') throw new TripServiceError('wrong_stage', 'Voting has already started.');
    if ((await store.query(C.ideas, byTrip(tripId))).length < MIN_IDEAS_TO_VOTE) {
      throw new TripServiceError('not_enough_ideas', `Voting needs at least ${MIN_IDEAS_TO_VOTE} ideas to choose from.`);
    }
    await store.write([updateDoc(C.trips, tripId, { stage: 'voting' })]);
    return TripService.getTrip(tripId);
  },

  /** Vote for an idea, or move your vote to another one. One vote each, never for your own idea. */
  async vote(tripId: string, ideaId: string): Promise<void> {
    const store = await getStore();
    const { uid, trip } = await requireMember(store, tripId);
    if (trip.stage !== 'voting') throw new TripServiceError('wrong_stage', "Voting isn't open right now.");
    const idea = await store.get<{ trip_id: string; created_by: string | null }>(C.ideas, ideaId).catch(() => null);
    if (!idea || idea.trip_id !== tripId) throw new TripServiceError('idea_not_found', 'That idea was removed.');
    if (idea.created_by === uid) throw new TripServiceError('own_idea', "You can't vote for your own idea.");
    const vote: VoteRow = { trip_id: tripId, voter_id: uid, idea_id: ideaId, created_at: nowIso() };
    await store.write([setDoc(C.votes, voteId(tripId, uid), vote as unknown as Row)]);
  },

  /**
   * Organizer only: close voting. The idea with the most votes becomes the trip's destination. On a tie,
   * pass `winnerId` (one of the tied ideas) to break it; without it a tie is refused.
   */
  async closeVoting(tripId: string, winnerId?: string): Promise<Trip> {
    const store = await getStore();
    const trip = await getTrip(store, tripId).catch(() => null);
    if (!isOrganizerOf(trip, Session.get())) throw new TripServiceError('not_permitted', NOT_ORGANIZER);
    if (trip!.stage !== 'voting') throw new TripServiceError('wrong_stage', "Voting isn't open right now.");
    const leaders = IdeaModel.leaders(await loadIdeas(store, trip!));
    let winner = leaders.length === 1 ? leaders[0] : undefined;
    if (winnerId !== undefined) {
      winner = leaders.find((i) => i.id === winnerId);
      if (!winner) throw new TripServiceError('not_a_leader', 'Pick one of the ideas with the most votes.');
    }
    if (!winner) throw new TripServiceError('vote_tie', "It's a tie. Pick the winner from the tied ideas.");
    await store.write([updateDoc(C.trips, tripId, { stage: 'planned', destination: winner.destination, chosen_idea_id: winner.id })]);
    return TripService.getTrip(tripId);
  },
};
