import { getVehicleOr404 } from './getVehicleOr404';

// Checks that the vehicle exists before loading.tsx is sent: once it is sent, the status is already
// 200 and can't become 404.
export default async function VehicleLayout({ children, params }: LayoutProps<'/vehicles/[id]'>) {
  const { id } = await params;
  await getVehicleOr404(id);
  return children;
}
