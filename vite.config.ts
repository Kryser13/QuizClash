import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function isPublishableKey(key: string) {
  if (/^sb_publishable_[\w-]+$/.test(key)) return true;

  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return payload?.role === 'anon';
  } catch {
    return false;
  }
}

export default defineConfig(({ mode }) => {
  const { VITE_SUPABASE_PUBLISHABLE_KEY: key } = loadEnv(mode, process.cwd(), 'VITE_');
  if (key && !isPublishableKey(key)) {
    throw new Error(
      'VITE_SUPABASE_PUBLISHABLE_KEY doit contenir une clé publiable Supabase ou la clé anon historique.',
    );
  }

  return {
    cacheDir: mode === 'e2e' ? 'node_modules/.vite-e2e' : undefined,
    plugins: [react(), tailwindcss()],
  };
});
