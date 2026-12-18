'use client';

import { useState } from 'react';
import ErrorMessage from '@/components/shared/ErrorMessage/ErrorMessage';
import styles from './ConfirmDelete.module.css';

interface Props {
  message: string;
  // Does the delete. If it throws, its message is shown and the box stays open.
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

// Asks on the page before deleting (no browser dialog). Nothing is deleted until "Delete" is clicked.
export default function ConfirmDelete({ message, onConfirm, onCancel }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleConfirm() {
    setDeleting(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setDeleting(false);
    }
  }

  return (
    <div className={styles.box} role="group" aria-label="Confirm delete">
      <p className={styles.message}>{message}</p>

      <ErrorMessage message={error} />

      <div className={styles.buttons}>
        <button type="button" className={styles.danger} onClick={handleConfirm} disabled={deleting}>
          {deleting ? 'Deleting…' : 'Delete'}
        </button>
        <button type="button" onClick={onCancel} disabled={deleting}>
          Cancel
        </button>
      </div>
    </div>
  );
}
