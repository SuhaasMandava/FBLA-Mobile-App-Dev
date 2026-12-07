import { addNetworkStateListener, getNetworkStateAsync, NetworkState } from 'expo-network';

/**
 * Whether the device has a connection, from `expo-network` (in Expo Go; on the web it follows the
 * browser's online/offline events). "Offline" means the device reports no connection at all
 * (airplane mode, no signal); a connected-but-slow network isn't second-guessed, because failing
 * requests already show a clear message. Assumed online until the first report.
 */
let current = true;
const listeners = new Set<(online: boolean) => void>();
let stopWatching: (() => void) | null = null;

const isOnlineState = (state: NetworkState): boolean => state.isConnected !== false;

function report(online: boolean): void {
  if (online === current) return;
  current = online;
  listeners.forEach((listener) => listener(online));
}

function startWatching(): void {
  if (stopWatching) return;
  const subscription = addNetworkStateListener((state) => report(isOnlineState(state)));
  stopWatching = () => subscription.remove();
  getNetworkStateAsync()
    .then((state) => report(isOnlineState(state)))
    .catch((e) => console.warn('Network state unavailable', e));
}

export const NetworkService = {
  /** The last known state, without waiting. Saves check this so they fail at once offline instead of waiting for a connection. */
  isOnlineNow(): boolean {
    return current;
  },

  async isOnline(): Promise<boolean> {
    try {
      return isOnlineState(await getNetworkStateAsync());
    } catch {
      return current;
    }
  },

  /** Calls `listener(online)` right away and again whenever connectivity changes. Returns an unsubscribe function. */
  subscribe(listener: (online: boolean) => void): () => void {
    listeners.add(listener);
    startWatching();
    listener(current);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0 && stopWatching) {
        stopWatching();
        stopWatching = null;
      }
    };
  },
};
