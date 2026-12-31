import { connection } from 'next/server';
import { ApiUnavailableError, listVehicles } from '@/lib/api';
import type { Vehicle } from '@/lib/types';
import AddVehicleForm from '@/components/vehicle/AddVehicleForm/AddVehicleForm';
import VehicleList from '@/components/garage/VehicleList/VehicleList';
import WakingUp from '@/components/shared/WakingUp/WakingUp';
import styles from './page.module.css';

// Server component: loads the vehicles from the API and sends ready HTML.
export default async function GaragePage() {
  // Wait for a real request: without this, "next build" would try to load the vehicles.
  await connection();
  let vehicles: Vehicle[];
  try {
    vehicles = await listVehicles();
  } catch (err) {
    if (err instanceof ApiUnavailableError) return <WakingUp />;
    throw err;
  }

  return (
    <section>
      <h1 className={styles.title}>My Garage</h1>
      <VehicleList vehicles={vehicles} />
      <AddVehicleForm />
    </section>
  );
}
