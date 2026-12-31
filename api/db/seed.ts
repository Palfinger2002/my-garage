// npm run db:seed: DELETES everything in the database at DATABASE_URL and saves the demo garage.
// GitHub Actions runs it every night against the production database.
import { prisma } from './client.ts';
import { demoGarage } from './demoData.ts';
import { createStore } from './store.ts';

try {
  await createStore().replaceAll(demoGarage);
  console.log(`The database now has only the demo garage: ${demoGarage.length} vehicles.`);
} finally {
  // Without this, open connections keep the process running for some seconds.
  await prisma.$disconnect();
}
