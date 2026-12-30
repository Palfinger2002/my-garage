import { formatMileage } from '@/lib/format';
import { VEHICLE_TYPE_LABELS } from '@/lib/labels';
import type { Vehicle } from '@/lib/types';
import styles from './VehicleDetails.module.css';

export default function VehicleDetails({ vehicle }: { vehicle: Vehicle }) {
  return (
    <section>
      <h1 className={styles.title}>{vehicle.name}</h1>
      <dl className={styles.facts}>
        <div>
          <dt>Type</dt>
          <dd>{VEHICLE_TYPE_LABELS[vehicle.type]}</dd>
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
