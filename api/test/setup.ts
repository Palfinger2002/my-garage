// Loaded into every test file (node --import), so the tests themselves don't have to clean up.
// env.ts comes first: it chooses the database that client.ts connects to.
import './env.ts';
import { after, beforeEach } from 'node:test';
import { prisma } from '../db/client.ts';

// Deleting the vehicles deletes their tasks too.
beforeEach(async () => {
  await prisma.vehicle.deleteMany();
});

// Without this, open connections keep the test process running for some seconds.
after(async () => {
  await prisma.$disconnect();
});
