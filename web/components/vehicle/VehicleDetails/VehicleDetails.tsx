import { formatMileage } from '../../../lib/format.ts';
import type { Vehicle } from '../../../lib/types.ts';
import styles from './VehicleDetails.module.css';

export default function VehicleDetails({ vehicle }: { vehicle: Vehicle }) {
  return (
    <section>
      <h1 className={styles.title}>{vehicle.name}</h1>
      <dl className={styles.facts}>
        <div>
          <dt>Type</dt>
          <dd>{vehicle.type}</dd>
        </div>
        <div>
          <dt>Make</dt>
          <dd>{vehicle.make}</dd>
        </div>
        <div>
          <dt>Model</dt>
          <dd>{vehicle.model}</dd>
        </div>
        <div>
          <dt>Year</dt>
          <dd>{vehicle.year ?? '—'}</dd>
        </div>
        <div>
          <dt>Mileage</dt>
          <dd>{formatMileage(vehicle.mileage)}</dd>
        </div>
      </dl>
    </section>
  );
}
