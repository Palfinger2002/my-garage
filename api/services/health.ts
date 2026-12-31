import type { Store } from '../db/store.ts';

export type HealthService = ReturnType<typeof createHealthService>;

export function createHealthService(store: Store) {
  return {
    // Whether the database answers. The reason is only logged: the caller can't fix it.
    async databaseAnswers(): Promise<boolean> {
      try {
        await store.ping();
        return true;
      } catch (err) {
        console.error(err);
        return false;
      }
    },
  };
}
