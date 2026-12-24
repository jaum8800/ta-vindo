import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'docs',
    assetsDir: 'arquivos',
    rollupOptions: {
      output: {
        entryFileNames: 'arquivos/[name].js',
        chunkFileNames: 'arquivos/[name].js',
        assetFileNames: 'arquivos/[name][extname]'
      }
    }
  }
});
