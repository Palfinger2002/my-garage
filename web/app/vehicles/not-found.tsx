import Link from 'next/link';
import ErrorMessage from '@/components/shared/ErrorMessage/ErrorMessage';

// One level above [id], because a notFound() in a layout is caught by the folder above it.
export default function VehicleNotFound() {
  return (
    <>
      <p>
        <Link href="/">← Back to the garage</Link>
      </p>
      <ErrorMessage message="Vehicle not found" />
    </>
  );
}
