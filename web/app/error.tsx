'use client';

import ErrorMessage from '@/components/shared/ErrorMessage/ErrorMessage';

// Shown when a page can't load its data because of a bug or a wrong setting (an API that is asleep has
// its own message, WakingUp). The text is fixed, because in production Next.js hides the
// message of a server error from the browser (it is in the server log).
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <ErrorMessage message="Can't load this page. Try again in a minute." />
      <button type="button" onClick={() => retry()}>
        Try again
      </button>
    </>
  );
}
