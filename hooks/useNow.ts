import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

const EVERY_MS = 30_000;

/** The current time, refreshed twice a minute and on return to the app, for screens that depend on the clock. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, EVERY_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  return now;
}
