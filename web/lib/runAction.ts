import { revalidatePath } from 'next/cache';

// What a Server Action tells the form: the text to show, or null when it worked.
export interface ActionResult {
  error: string | null;
}

// Runs one change on the server, then updates the pages that show it.
// An error is returned, not thrown: in production Next.js hides the text of thrown errors.
export async function runAction(change: () => Promise<unknown>, vehicleId?: string): Promise<ActionResult> {
  try {
    await change();
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Something went wrong' };
  }
  revalidatePath('/');
  if (vehicleId !== undefined) revalidatePath(`/vehicles/${vehicleId}`);
  return { error: null };
}
