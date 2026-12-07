import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { localAdminPlugin } from './server/localAdminPlugin.mjs';

export default defineConfig({
  plugins: [react(), tailwindcss(), localAdminPlugin()],
  server: {
    watch: {
      ignored: ['**/data/**', '**/public/works/**'],
    },
  },
});
