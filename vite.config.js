import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const ciRunNumberRaw = process.env.GITHUB_RUN_NUMBER;
const ciRunNumber = ciRunNumberRaw && /^\d+$/.test(ciRunNumberRaw) ? Number(ciRunNumberRaw) : 0;
const appVersion = ciRunNumber > 0 ? `1.0.${ciRunNumber}` : '1.0.0';
const appVersionCode = ciRunNumber > 0 ? ciRunNumber + 10 : 1;

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_VERSION_CODE__: JSON.stringify(appVersionCode),
    __APP_BUILD_NUMBER__: JSON.stringify(ciRunNumber),
  },
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
  },
});
