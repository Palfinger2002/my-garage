import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Settings for the Prisma CLI, which doesn't read .env by itself.
// A variable that is already set (CI, tests) wins over the one in the file.
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Not Prisma's env() helper: it throws when the variable is missing, and generate runs without it.
  datasource: { url: process.env.DATABASE_URL },
});
