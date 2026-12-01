import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.VITE_BASE ?? './',
  optimizeDeps: {
    exclude: ['@dimforge/rapier3d-compat'],
  },
});
