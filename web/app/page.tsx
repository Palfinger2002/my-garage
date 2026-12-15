import styles from './page.module.css';

export default function GaragePage() {
  return (
    <section>
      <h1 className={styles.title}>My Garage</h1>
      <p className={styles.hint}>Vehicles will appear here.</p>
    </section>
  );
}
