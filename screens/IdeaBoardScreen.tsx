import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { View } from 'react-native';
import { AppText } from '../components/AppText';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { InlineBanner } from '../components/InlineBanner';
import { Sheet } from '../components/Sheet';
import { SkeletonList } from '../components/Skeleton';
import { TextField } from '../components/TextField';
import { useAuth } from '../hooks/useAuth';
import { useIdeas } from '../hooks/useIdeas';
import { useTheme } from '../hooks/useTheme';
import { useTrip } from '../hooks/useTrip';
import { IdeaBoard, IdeaModel, MIN_IDEAS_TO_VOTE, TripIdea } from '../models/IdeaModel';
import { Trip, TripModel } from '../models/TripModel';
import { confirmDestructive } from '../utils/confirm';
import { formatCents, normalizeDollarInput, parseDollarsToCents } from '../utils/money';
import { RootNavigation } from './types';

/** The planning stage: suggest where to go, then vote. Opened from the Home screen. */
export default function IdeaBoardScreen() {
  const navigation = useNavigation<RootNavigation>();
  const { activeTrip } = useTrip();
  if (!activeTrip) {
    return (
      <EmptyState title="No trip selected" body="Pick a trip to see its ideas.">
        <Button label="Go Back" variant="tinted" onPress={() => navigation.goBack()} />
      </EmptyState>
    );
  }
  return <Board key={activeTrip.id} trip={activeTrip} />;
}

const STEPS = {
  ideas: {
    step: 'Step 1 of 3 · Share ideas',
    body: 'Everyone suggests where to go and what to do there. All ideas are visible to the whole group.',
  },
  voting: {
    step: 'Step 2 of 3 · Vote',
    body: "Pick the idea you like best. You get one vote, you can change it until voting closes, and you can't vote for your own idea.",
  },
  planned: {
    step: 'Step 3 of 3 · Decided',
    body: 'The group picked a destination. Now plan the days, the budget and the packing list.',
  },
} as const;

function Board({ trip }: { trip: Trip }) {
  const navigation = useNavigation<RootNavigation>();
  const { spacing } = useTheme();
  const { userId } = useAuth();
  const ideas = useIdeas(trip.id, trip.stage);
  // The organizer closed a tied vote and is choosing the winner.
  const [picking, setPicking] = useState(false);
  const { board } = ideas;
  const isOrganizer = TripModel.isOrganizer(trip, userId);
  const sorted = IdeaModel.sorted(board.ideas, board.stage);
  const leaders = IdeaModel.leaders(board.ideas);
  const tied = board.stage === 'voting' && leaders.length > 1;
  const tieBreak = picking && tied && isOrganizer;
  const winner = board.ideas.find((i) => i.id === board.chosenIdeaId);
  const nameOf = (id: string | null) => {
    if (id === userId) return 'You';
    const member = trip.members.find((m) => m.userId === id) ?? trip.formerMembers?.find((m) => m.userId === id);
    return member?.displayName ?? 'A trip member';
  };

  const footer = isOrganizer ? (
    board.stage === 'ideas' ? (
      <Button
        label="Start Voting"
        icon="checkmark-circle"
        hint="Locks the list of ideas and lets everyone vote."
        onPress={() => void ideas.startVoting()}
        loading={ideas.busy === 'start'}
        disabled={board.ideas.length < MIN_IDEAS_TO_VOTE}
      />
    ) : board.stage === 'voting' && !tieBreak ? (
      <Button
        label="Close Voting"
        icon="flag"
        hint="Ends the vote. The idea with the most votes becomes the trip's destination."
        onPress={() =>
          confirmDestructive({
            title: 'Close voting?',
            message: tied
              ? `${board.votedCount} of ${trip.members.length} members have voted, and it's a tie. You'll pick the winner from the tied ideas.`
              : `${board.votedCount} of ${trip.members.length} members have voted. The top idea becomes the destination.`,
            confirmLabel: 'Close Voting',
            destructive: false,
            onConfirm: async () => {
              if (tied) setPicking(true);
              else await ideas.closeVoting();
            },
          })
        }
        loading={ideas.busy === 'close'}
      />
    ) : undefined
  ) : undefined;

  return (
    <Sheet footer={footer}>
      <Card variant="hero">
        <AppText variant="caption" color="onHeroSecondary">
          {STEPS[board.stage].step.toUpperCase()}
        </AppText>
        <AppText variant="title2" color="onHero">
          {board.stage === 'planned' && winner ? `${winner.destination} wins!` : 'Where should we go?'}
        </AppText>
        <AppText variant="subhead" color="onHeroSecondary">
          {STEPS[board.stage].body}
        </AppText>
        {board.stage === 'voting' ? (
          <AppText variant="headline" color="onHero">
            {`${board.votedCount} of ${trip.members.length} members have voted`}
          </AppText>
        ) : null}
      </Card>

      {ideas.error ? <InlineBanner tone="error" message={ideas.error} /> : null}
      {tieBreak ? (
        <InlineBanner
          tone="warning"
          message="It's a tie. As the organizer, pick the winner from the tied ideas below."
          action={{ label: 'Keep Voting', onPress: () => setPicking(false) }}
        />
      ) : null}
      {board.stage === 'voting' && !isOrganizer && IdeaModel.hasNothingToVoteFor(board.ideas, userId) ? (
        <InlineBanner tone="warning" message="Every idea here is yours, so there's nothing for you to vote on." />
      ) : null}
      {board.stage === 'ideas' && isOrganizer && board.ideas.length < MIN_IDEAS_TO_VOTE ? (
        <AppText variant="footnote" color="labelSecondary">
          {`Voting opens once there are at least ${MIN_IDEAS_TO_VOTE} ideas.`}
        </AppText>
      ) : null}

      {ideas.loading ? (
        <SkeletonList label="Loading ideas" />
      ) : sorted.length === 0 ? (
        <EmptyState inline title="No ideas yet" body="Be the first: say where you'd like to go and what you'd do there." />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <AppText variant="headline">{`Ideas · ${sorted.length}`}</AppText>
          {sorted.map((idea) => (
            <IdeaCard
              key={idea.id}
              idea={idea}
              board={board}
              by={nameOf(idea.createdBy)}
              mine={idea.createdBy === userId}
              canDelete={board.stage === 'ideas' && (idea.createdBy === userId || isOrganizer)}
              canPick={tieBreak && leaders.some((l) => l.id === idea.id)}
              busy={ideas.busy}
              onVote={() => void ideas.vote(idea.id)}
              onPick={() => void ideas.closeVoting(idea.id)}
              onDelete={() =>
                confirmDestructive({
                  title: 'Delete this idea?',
                  message: `"${idea.destination}" will be removed for everyone.`,
                  confirmLabel: 'Delete Idea',
                  onConfirm: async () => {
                    await ideas.deleteIdea(idea.id);
                  },
                })
              }
            />
          ))}
        </View>
      )}

      {board.stage === 'ideas' ? <AddIdeaForm busy={ideas.busy === 'add'} onAdd={ideas.addIdea} /> : null}
      {board.stage === 'planned' && !ideas.loading ? (
        <Button label="Start Planning" icon="map" onPress={() => navigation.goBack()} />
      ) : null}
    </Sheet>
  );
}

/** $450 rather than $450.00 for round guesses. */
const wholeDollars = (cents: number) => (cents % 100 === 0 ? formatCents(cents).replace(/\.00$/, '') : formatCents(cents));

interface IdeaCardProps {
  idea: TripIdea;
  board: IdeaBoard;
  by: string;
  mine: boolean;
  canDelete: boolean;
  canPick: boolean;
  busy: string | null;
  onVote: () => void;
  onPick: () => void;
  onDelete: () => void;
}

function IdeaCard({ idea, board, by, mine, canDelete, canPick, busy, onVote, onPick, onDelete }: IdeaCardProps) {
  const { spacing, colors } = useTheme();
  const myVote = board.myVoteIdeaId === idea.id;
  const showVotes = board.stage !== 'ideas';
  const won = board.chosenIdeaId === idea.id;
  const cost = idea.estCostCents !== null ? `About ${wholeDollars(idea.estCostCents)} per person` : null;
  return (
    <Card
      accessible={false}
      style={won ? { borderWidth: 2, borderColor: colors.accent } : undefined}
      accessibilityLabel={`${idea.destination}. ${idea.plan}. Suggested by ${by}.`}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm }}>
        <AppText variant="title3" style={{ flexShrink: 1 }}>
          {idea.destination}
        </AppText>
        {won ? <Badge label="Winner" /> : showVotes ? <Badge label={IdeaModel.votesLabel(idea.votes)} /> : null}
      </View>
      {idea.plan ? <AppText variant="subhead">{idea.plan}</AppText> : null}
      <AppText variant="footnote" color="labelSecondary">
        {[cost, `Suggested by ${by}`].filter(Boolean).join(' · ')}
      </AppText>

      {board.stage === 'voting' ? (
        mine ? (
          <AppText variant="footnote" color="labelSecondary">
            {"Your idea. You can't vote for it."}
          </AppText>
        ) : (
          <Button
            label={myVote ? 'Your Vote' : 'Vote for This'}
            icon={myVote ? 'checkmark-circle' : 'thumbs-up-outline'}
            variant={myVote ? 'filled' : 'tinted'}
            hint={myVote ? 'You voted for this idea.' : 'Gives this idea your vote. You can change it until voting closes.'}
            onPress={onVote}
            disabled={myVote}
            loading={busy === `vote:${idea.id}`}
          />
        )
      ) : null}
      {canPick ? (
        <Button
          label="Pick This One"
          icon="trophy-outline"
          hint="Breaks the tie: this idea becomes the trip's destination."
          onPress={onPick}
          loading={busy === `pick:${idea.id}`}
        />
      ) : null}
      {canDelete ? (
        <Button label="Delete Idea" variant="plain" compact onPress={onDelete} loading={busy === `delete:${idea.id}`} />
      ) : null}
    </Card>
  );
}

function AddIdeaForm({ busy, onAdd }: { busy: boolean; onAdd: (idea: { destination: string; plan: string; estCostCents: number | null }) => Promise<boolean> }) {
  const [destination, setDestination] = useState('');
  const [plan, setPlan] = useState('');
  const [cost, setCost] = useState('');
  const [costError, setCostError] = useState<string | null>(null);

  const submit = async () => {
    const clean = normalizeDollarInput(cost);
    const cents = clean === '' ? null : parseDollarsToCents(clean);
    if (clean !== '' && cents === null) {
      setCostError('Enter an amount like 400, or leave it blank.');
      return;
    }
    setCostError(null);
    if (await onAdd({ destination, plan, estCostCents: cents })) {
      setDestination('');
      setPlan('');
      setCost('');
    }
  };

  return (
    <Card variant="form">
      <AppText variant="headline">Suggest an idea</AppText>
      <TextField label="Where to?" placeholder="e.g. San Diego, CA" value={destination} onChangeText={setDestination} autoCapitalize="words" />
      <TextField
        label="What would we do?"
        placeholder="e.g. Beach day, Balboa Park, the zoo"
        value={plan}
        onChangeText={setPlan}
        multiline
        growing
      />
      <TextField
        label="Rough cost per person (USD)"
        helper="Optional. A guess is fine."
        placeholder="e.g. 400"
        value={cost}
        onChangeText={setCost}
        keyboardType="decimal-pad"
        error={costError}
      />
      <Button label="Add Idea" icon="add" onPress={() => void submit()} loading={busy} disabled={!destination.trim()} />
    </Card>
  );
}
