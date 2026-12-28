import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'dashboard',
  base: '/dashboard/',
  plugins: [react()],
  build: {
    outDir: '../store/dashboard',
    emptyOutDir: true,
  },
  server: { port: 5173 },
});
