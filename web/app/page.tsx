import GarageView from '../components/garage/GarageView/GarageView.tsx';
import styles from './page.module.css';

// Server component: only the static shell. The data is loaded in the browser by GarageView.
export default function GaragePage() {
  return (
    <section>
      <h1 className={styles.title}>My Garage</h1>
      <GarageView />
    </section>
  );
}
