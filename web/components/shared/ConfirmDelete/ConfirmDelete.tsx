'use client';

import type { ActionResult } from '@/lib/runAction';
import { useServerAction } from '@/lib/useServerAction';
import ErrorMessage from '@/components/shared/ErrorMessage/ErrorMessage';
import styles from './ConfirmDelete.module.css';

interface Props {
  message: string;
  // Does the delete. If it returns an error, the text is shown and the box stays open.
  onConfirm: () => Promise<ActionResult>;
  onCancel: () => void;
}

// Asks on the page before deleting (no browser dialog). Nothing is deleted until "Delete" is clicked.
export default function ConfirmDelete({ message, onConfirm, onCancel }: Props) {
  const { error, pending, run } = useServerAction();

  return (
    <div className={styles.box} role="group" aria-label="Confirm delete">
      <p className={styles.message}>{message}</p>

      <ErrorMessage message={error} />

      <div className={styles.buttons}>
        <button type="button" className={styles.danger} onClick={() => run(onConfirm)} disabled={pending}>
          {pending ? 'Deleting…' : 'Delete'}
        </button>
        <button type="button" onClick={onCancel} disabled={pending}>
          Cancel
        </button>
      </div>
    </div>
  );
}
