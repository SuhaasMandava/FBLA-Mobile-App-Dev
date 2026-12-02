import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { AuthService } from '../services/AuthService';
import { CacheService } from '../services/CacheService';
import { useAuth } from './useAuth';
import { useTrip } from './useTrip';

const CACHE_NAME = 'display-name';

/**
 * The signed-in person's name as others see it, or null while it isn't known. Their trips carry
 * it; with no trips it comes from their profile, read again each time the screen is shown.
 */
export function useDisplayName(): string | null {
  const { userId } = useAuth();
  const { trips } = useTrip();
  const fromTrips = trips.flatMap((t) => t.members).find((m) => m.userId === userId)?.displayName ?? null;
  const needsProfile = fromTrips === null;
  const [profile, setProfile] = useState<{ userId: string; name: string } | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!userId || !needsProfile) return;
      let active = true;
      let fresh = false; // a server answer beats the saved copy
      const show = (name: string | null) => {
        if (active && name) setProfile({ userId, name });
      };
      void CacheService.read<string>(userId, CACHE_NAME).then((saved) => {
        if (!fresh) show(saved);
      });
      AuthService.getDisplayName(userId)
        .then((name) => {
          fresh = true;
          show(name);
          if (name) void CacheService.write(userId, CACHE_NAME, name);
        })
        .catch((e) => console.warn('Loading your name failed', e));
      return () => {
        active = false;
      };
    }, [userId, needsProfile]),
  );

  return fromTrips ?? (profile && profile.userId === userId ? profile.name : null);
}
