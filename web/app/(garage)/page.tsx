import { connection } from 'next/server';
import { listVehicles } from '@/lib/api';
import AddVehicleForm from '@/components/vehicle/AddVehicleForm/AddVehicleForm';
import VehicleList from '@/components/garage/VehicleList/VehicleList';
import styles from './page.module.css';

// Server component: loads the vehicles from the API and sends ready HTML.
export default async function GaragePage() {
  // Wait for a real request: without this, "next build" would try to load the vehicles.
  await connection();
  const vehicles = await listVehicles();

  return (
    <section>
      <h1 className={styles.title}>My Garage</h1>
      <VehicleList vehicles={vehicles} />
      <AddVehicleForm />
    </section>
  );
}
