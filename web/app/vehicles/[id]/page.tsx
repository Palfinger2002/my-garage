import VehicleView from '../../../components/vehicle/VehicleView/VehicleView.tsx';

// Server component: only reads the id from the URL. VehicleView loads the data in the browser.
export default async function VehiclePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <VehicleView key={id} id={id} />;
}
