// Roda o mesmo servidor no computador, para testar: node servidor/local.js
// Antes, defina a chave:  set SPTRANS_TOKEN=sua_chave
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import worker from './worker.js';

export function ligar(env, porta) {
  return new Promise(pronto => {
    const servidor = createServer(async (pedido, resposta) => {
      const partes = [];
      for await (const x of pedido) partes.push(x);
      const body = partes.length ? Buffer.concat(partes) : undefined;
      const r = await worker.fetch(new Request(`http://localhost${pedido.url}`, { method: pedido.method, headers: pedido.headers, body }), env);
      resposta.writeHead(r.status, Object.fromEntries(r.headers));
      resposta.end(await r.text());
    }).listen(porta, () => pronto(servidor));
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await ligar({ ORIGENS: '*', ...process.env }, 8787);
  console.log('Servidor em http://localhost:8787');
}
