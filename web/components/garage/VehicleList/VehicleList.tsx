import Link from 'next/link';
import { formatMileage } from '@/lib/format';
import { VEHICLE_TYPE_LABELS } from '@/lib/labels';
import type { Vehicle } from '@/lib/types';
import styles from './VehicleList.module.css';

export default function VehicleList({ vehicles }: { vehicles: Vehicle[] }) {
  if (vehicles.length === 0) {
    return <p className={styles.empty}>No vehicles yet. Add the first one below.</p>;
  }

  return (
    <ul className={styles.list}>
      {vehicles.map((vehicle) => (
        <li key={vehicle.id}>
          <Link href={`/vehicles/${vehicle.id}`} className={styles.card}>
            <span className={styles.name}>{vehicle.name}</span>
            <span className={styles.details}>
              {VEHICLE_TYPE_LABELS[vehicle.type]} · {vehicle.make} {vehicle.model}
              {vehicle.year !== undefined ? ` · ${vehicle.year}` : ''}
            </span>
            <span className={styles.mileage}>{formatMileage(vehicle.mileage)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
