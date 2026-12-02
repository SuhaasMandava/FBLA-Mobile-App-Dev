/**
 * Everything is saved on the phone, so nothing needs a connection and the app is never "offline".
 * The shape stays so the screens that check `online` keep working unchanged.
 */
export const NetworkService = {
  async isOnline(): Promise<boolean> {
    return true;
  },

  /** Calls `listener(true)` right away. Connectivity never changes anything, so it never calls again. */
  subscribe(listener: (online: boolean) => void): () => void {
    listener(true);
    return () => {};
  },
};
