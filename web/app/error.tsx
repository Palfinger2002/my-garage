'use client';

import ErrorMessage from '@/components/shared/ErrorMessage/ErrorMessage';

// Shown when a page can't load its data. The text is fixed, because in production Next.js hides the
// message of a server error from the browser (it is in the server log).
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <ErrorMessage message="Can't load this page. Is the API running?" />
      <button type="button" onClick={() => retry()}>
        Try again
      </button>
    </>
  );
}
