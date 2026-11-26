try {
  await import('dotenv/config');
} catch {}
import { spawnSync } from 'node:child_process';
import { closeSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const prisma = fileURLToPath(new URL('node_modules/prisma/build/index.js', root));
const args = process.argv.slice(2);

if (process.env.DATABASE_URL?.startsWith('file:')) {
  const schema = readFileSync(new URL('prisma/schema.prisma', root), 'utf8');
  const datasource = schema.indexOf('datasource db {');
  if (datasource === -1) throw new Error('Prisma schema is missing its datasource.');

  const definitions = schema.slice(datasource).replace('"postgresql"', '"sqlite"');
  const localSchema = new URL('prisma/.local-schema.prisma', root);
  writeFileSync(localSchema, `generator client {
  provider            = "prisma-client"
  output              = "../src/generated/prisma"
  engineType          = "client"
  importFileExtension = "ts"
}

generator defaultClient {
  provider = "prisma-client-js"
}

${definitions}`);
  args.push('--schema', fileURLToPath(localSchema));

  const databaseUrl = process.env.DATABASE_URL;
  const databasePath = new URL(databaseUrl, localSchema);
  if (args[0] === 'db' && args[1] === 'push' &&
      !databaseUrl.startsWith('file::memory:') && databasePath.searchParams.get('mode') !== 'memory') {
    // Initialize a missing SQLite file without truncating an existing database.
    closeSync(openSync(databasePath, 'a'));
  }
}

const result = spawnSync(process.execPath, [prisma, ...args], {
  cwd: fileURLToPath(root),
  stdio: 'inherit',
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
