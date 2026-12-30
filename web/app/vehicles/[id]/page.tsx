import Link from 'next/link';
import { getSummary, listTasks } from '@/lib/api';
import AddTaskForm from '@/components/tasks/AddTaskForm/AddTaskForm';
import SummaryCard from '@/components/vehicle/SummaryCard/SummaryCard';
import TaskBoard from '@/components/tasks/TaskBoard/TaskBoard';
import VehicleDetails from '@/components/vehicle/VehicleDetails/VehicleDetails';
import VehicleControls from './_components/VehicleControls';
import { getVehicleOr404 } from './getVehicleOr404';

// Server component: loads the vehicle, its summary and its tasks together and sends ready HTML.
export default async function VehiclePage({ params }: PageProps<'/vehicles/[id]'>) {
  const { id } = await params;
  const [vehicle, summary, tasks] = await Promise.all([getVehicleOr404(id), getSummary(id), listTasks(id)]);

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
