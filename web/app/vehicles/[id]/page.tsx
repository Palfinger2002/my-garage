import Link from 'next/link';
import { ApiUnavailableError, getSummary, listTasks } from '@/lib/api';
import AddTaskForm from '@/components/tasks/AddTaskForm/AddTaskForm';
import SummaryCard from '@/components/vehicle/SummaryCard/SummaryCard';
import TaskBoard from '@/components/tasks/TaskBoard/TaskBoard';
import VehicleDetails from '@/components/vehicle/VehicleDetails/VehicleDetails';
import WakingUp from '@/components/shared/WakingUp/WakingUp';
import VehicleControls from './_components/VehicleControls';
import { getVehicleOr404 } from './getVehicleOr404';

// Server component: loads the vehicle, its summary and its tasks together and sends ready HTML.
export default async function VehiclePage({ params }: PageProps<'/vehicles/[id]'>) {
  const { id } = await params;
  const load = () => Promise.all([getVehicleOr404(id), getSummary(id), listTasks(id)]);
  let loaded: Awaited<ReturnType<typeof load>>;
  try {
    loaded = await load();
  } catch (err) {
    // The layout checks this too, but it does not run again on every navigation.
    if (err instanceof ApiUnavailableError) return <WakingUp />;
    throw err;
  }
  const [vehicle, summary, tasks] = loaded;

  return (
    <>
      <p>
        <Link href="/">← Back to the garage</Link>
      </p>
      <VehicleControls vehicle={vehicle} taskCount={tasks.length}>
        <VehicleDetails vehicle={vehicle} />
      </VehicleControls>
      <SummaryCard summary={summary} />
      <TaskBoard tasks={tasks} vehicleMileage={vehicle.mileage} />
      <AddTaskForm vehicleId={id} />
    </>
  );
}
