import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Builds into dist/; the server's Maven build copies it into the jar.
export default defineConfig({
  plugins: [react()],
  build: { target: 'es2022' },
  server: {
    port: 5173,
    proxy: { '/ws': { target: process.env.SERVER ?? 'ws://localhost:8080', ws: true } },
  },
});
