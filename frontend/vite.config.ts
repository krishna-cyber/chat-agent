import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
  // the build is served by the Nest server at /bot/widget/
  base: command === 'build' ? '/bot/widget/' : '/',
  build: { outDir: '../server/public/widget', emptyOutDir: true },
}));
