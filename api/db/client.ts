import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';

// Creates a client for one database. It connects on the first query, not here.
export function createClient(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error('DATABASE_URL is not set. Copy api/.env.example to api/.env.');
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

// The client the whole app shares: each client has its own pool of connections.
export const prisma = createClient();
