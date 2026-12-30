// The (garage) folder is not part of the URL. It keeps this file from covering the vehicle page too:
// there it would send status 200 before the page knows that a vehicle does not exist.
export default function Loading() {
  return <p>Loading…</p>;
}
