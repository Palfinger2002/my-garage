import { unstable_rethrow } from 'next/navigation';
import { useState, useTransition } from 'react';
import type { ActionResult } from './runAction.ts';

// The browser side of a Server Action: runs it, and keeps its error text and pending state.
// "pending" stays true until the updated page is shown.
export function useServerAction() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>, onSuccess?: () => void) {
    setError(null);
    startTransition(async () => {
      let result: ActionResult;
      try {
        result = await action();
      } catch (err) {
        // redirect() in an action arrives here as an error that Next.js must get.
        unstable_rethrow(err);
        result = { error: "Can't reach the web app. Is it running?" };
      }
      // After an await, React needs startTransition again to show this together with the new page.
      startTransition(() => {
        if (result.error === null) onSuccess?.();
        else setError(result.error);
      });
    });
  }

  return { error, pending, run, clearError: () => setError(null) };
}
