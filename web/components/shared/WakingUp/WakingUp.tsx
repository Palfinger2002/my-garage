'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import styles from './WakingUp.module.css';

const RETRY_EVERY = 3_000;
// Starting takes about a minute. After three, something is wrong.
const GIVE_UP_AFTER = 180_000;

// Shown instead of a page while the API does not answer. It loads the page again and again; when the
// API answers, the server sends the real page and this disappears.
export default function WakingUp() {
  const router = useRouter();
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [gaveUp, setGaveUp] = useState(false);
  // True until the refreshed page is here, so there is only one attempt at a time.
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (pending || gaveUp) return;
    const timer = setTimeout(() => {
      if (Date.now() - startedAt >= GIVE_UP_AFTER) setGaveUp(true);
      else startTransition(() => router.refresh());
    }, RETRY_EVERY);
    return () => clearTimeout(timer);
  }, [pending, gaveUp, startedAt, router]);

  function tryAgain() {
    setStartedAt(Date.now());
    setGaveUp(false);
    startTransition(() => router.refresh());
  }

  return (
    <div className={styles.box}>
      <p className={styles.text} role="status">
        {gaveUp
          ? 'The demo is not answering. Try again later.'
          : 'The demo is waking up. It sleeps when nobody uses it, and starting takes about a minute. This page will update by itself.'}
      </p>
      {gaveUp && (
        <button type="button" onClick={tryAgain}>
          Try again
        </button>
      )}
    </div>
  );
}
