import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  define: { __VERSAO__: JSON.stringify(JSON.parse(readFileSync('./package.json')).version) },
  plugins: [react()],
  build: {
    outDir: 'docs',
    assetsDir: 'arquivos',
    rollupOptions: {
      output: {
        codeSplitting: false, // um arquivo só: funciona sem internet já na primeira visita
        entryFileNames: 'arquivos/[name].js',
        assetFileNames: 'arquivos/[name][extname]'
      }
    }
  }
});
