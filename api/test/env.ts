// Points everything that runs for the tests at the test databases. Import it before db/client.ts.
import { existsSync } from 'node:fs';

// A variable that is already set (CI) wins over the one in the file.
const envFile = new URL('../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error('TEST_DATABASE_URL is not set. Copy api/.env.example to api/.env.');

// The tests delete everything in this database, so a wrong address must not get through.
if (!new URL(url).pathname.endsWith('_test')) {
  throw new Error('TEST_DATABASE_URL: the database name must end in _test');
}

// The second test database: the same name with _2.
const second = new URL(url);
second.pathname += '_2';

export const testDatabaseUrl = url;
export const secondTestDatabaseUrl = second.href;

process.env.DATABASE_URL = url;
