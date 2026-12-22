// Runs once before the tests (npm's "pretest"): creates the test databases if they are missing and
// applies the migrations to them.
import { execFileSync } from 'node:child_process';
import { secondTestDatabaseUrl, testDatabaseUrl } from './env.ts';

for (const url of [testDatabaseUrl, secondTestDatabaseUrl]) {
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'inherit',
  });
}
