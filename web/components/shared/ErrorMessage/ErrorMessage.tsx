import styles from './ErrorMessage.module.css';

// Shows an error text (the API's { error }) or nothing.
export default function ErrorMessage({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className={styles.error} role="alert">
      {message}
    </p>
  );
}
