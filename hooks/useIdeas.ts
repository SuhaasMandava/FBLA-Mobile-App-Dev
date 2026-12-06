import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { EMPTY_IDEA_BOARD, IdeaBoard, NewIdea } from '../models/IdeaModel';
import { Trip, TripStage } from '../models/TripModel';
import { getErrorMessage } from '../services/errors';
import { IdeaService } from '../services/IdeaService';
import { useTrip } from './useTrip';

/** The Idea Board for one trip, with the actions of the planning stage. Each action reports an error the screen shows. */
export function useIdeas(tripId: string, initialStage: TripStage = 'planned') {
  const { upsertTrip } = useTrip();
  const [board, setBoard] = useState<IdeaBoard>({ ...EMPTY_IDEA_BOARD, stage: initialStage });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setBoard(await IdeaService.getBoard(tripId));
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  // First load for this trip. State is set from the promise's callbacks, so a closed screen is left alone.
  useEffect(() => {
    let live = true;
    IdeaService.getBoard(tripId).then(
      (next) => {
        if (!live) return;
        setBoard(next);
        setLoading(false);
      },
      (e) => {
        if (!live) return;
        setError(getErrorMessage(e));
        setLoading(false);
      },
    );
    return () => {
      live = false;
    };
  }, [tripId]);

  /** Run one action (named by `key`, so only its button spins), then reload. True if it worked. */
  const run = useCallback(
    async (key: string, action: () => Promise<Trip | void>): Promise<boolean> => {
      setBusy(key);
      setError(null);
      try {
        const trip = await action();
        if (trip) upsertTrip(trip);
        await refresh();
        return true;
      } catch (e) {
        const message = getErrorMessage(e);
        setError(message);
        AccessibilityInfo.announceForAccessibility(message);
        return false;
      } finally {
        setBusy(null);
      }
    },
    [refresh, upsertTrip],
  );

  return {
    board,
    loading,
    error,
    busy,
    refresh,
    addIdea: (idea: NewIdea) => run('add', () => IdeaService.addIdea(tripId, idea)),
    deleteIdea: (ideaId: string) => run(`delete:${ideaId}`, () => IdeaService.deleteIdea(ideaId)),
    vote: (ideaId: string) => run(`vote:${ideaId}`, () => IdeaService.vote(tripId, ideaId)),
    startVoting: () => run('start', () => IdeaService.startVoting(tripId)),
    closeVoting: (winnerId?: string) => run(winnerId ? `pick:${winnerId}` : 'close', () => IdeaService.closeVoting(tripId, winnerId)),
  };
}
