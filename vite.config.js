import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// A edição sobe quando saem correções sem mudar o número da versão
const { version: versao, edicao = 1 } = JSON.parse(readFileSync('./package.json'));
// Arquivo que o aplicativo aberto consulta para saber se saiu versão nova
const avisoDeVersao = {
  name: 'aviso-de-versao',
  generateBundle() {
    const parte = readFileSync('./CHANGELOG.md', 'utf8').split(/^## /m).find(p => p.startsWith(versao)) ?? '';
    const novidades = [...parte.matchAll(/^- (.+)$/gm)].slice(0, 3).map(m => m[1]);
    this.emitFile({ type: 'asset', fileName: 'versao.json', source: JSON.stringify({ versao, edicao, novidades }) });
  }
};

export default defineConfig({
  base: './',
  define: { __VERSAO__: JSON.stringify(versao), __EDICAO__: edicao },
  plugins: [react(), avisoDeVersao],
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
