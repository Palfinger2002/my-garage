import { revalidatePath } from 'next/cache';
import { ApiUnavailableError, checkApi } from './api.ts';

// What a Server Action tells the form: the text to show, or null when it worked.
export interface ActionResult {
  error: string | null;
}

const WAKING_UP = 'The demo is waking up. Nothing was saved. Try again in a minute.';

const messageOf = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong');

// Runs one change on the server, then updates the pages that show it.
// An error is returned, not thrown: in production Next.js hides the text of thrown errors.
export async function runAction(change: () => Promise<unknown>, vehicleId?: string): Promise<ActionResult> {
  // First, because here it is still certain that nothing was saved.
  try {
    await checkApi();
  } catch (err) {
    return { error: err instanceof ApiUnavailableError ? WAKING_UP : messageOf(err) };
  }
  try {
    await change();
  } catch (err) {
    return { error: messageOf(err) };
  }
  revalidatePath('/');
  if (vehicleId !== undefined) revalidatePath(`/vehicles/${vehicleId}`);
  return { error: null };
}
