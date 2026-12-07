import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const action = process.argv[2];
if (!['integration', 'e2e', 'env'].includes(action)) {
  throw new Error('Choisir integration, e2e ou env.');
}

function localUrl(value, protocol) {
  const url = new URL(value);
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    !protocol.includes(url.protocol)
  ) {
    throw new Error('Ces commandes requièrent une instance Supabase locale.');
  }
  return value;
}

let status;
const executable = (name) => (process.platform === 'win32' ? `${name}.cmd` : name);
try {
  status = JSON.parse(
    execFileSync(executable('supabase'), ['status', '-o', 'json'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      shell: process.platform === 'win32',
    }),
  );
} catch {
  throw new Error('Supabase local indisponible. Exécuter npm run backend:start.');
}

const url = localUrl(status.API_URL ?? status.PROJECT_URL, ['http:', 'https:']);
const publishableKey = status.PUBLISHABLE_KEY || status.ANON_KEY;
if (!publishableKey || /[\s"'#]/.test(publishableKey)) {
  throw new Error('Clé publiable locale indisponible.');
}

if (action === 'env') {
  try {
    writeFileSync(
      '.env.local',
      `VITE_SUPABASE_URL=${url}\nVITE_SUPABASE_PUBLISHABLE_KEY=${publishableKey}\n`,
      { flag: 'wx', mode: 0o600 },
    );
    console.log('Configuration publique locale créée dans .env.local.');
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.log('.env.local existe déjà et a été conservé.');
  }
} else {
  const dbUrl = localUrl(status.DB_URL, ['postgres:', 'postgresql:']);
  const command =
    action === 'integration'
      ? ['vitest', 'run', '--project', 'integration']
      : ['playwright', 'test'];
  const result = spawnSync(executable(command[0]), command.slice(1), {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      DATABASE_URL: dbUrl,
      SUPABASE_URL: url,
      SUPABASE_PUBLISHABLE_KEY: publishableKey,
      VITE_SUPABASE_URL: url,
      VITE_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    },
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
