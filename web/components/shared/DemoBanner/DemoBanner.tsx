import styles from './DemoBanner.module.css';

// At the top of every page. The nightly reset is .github/workflows/reset-demo.yml.
export default function DemoBanner() {
  return (
    <p className={styles.banner}>
      <strong>Demo:</strong> everyone sees the same garage, and it resets every night.
    </p>
  );
}
