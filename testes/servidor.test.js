import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../servidor/worker.js';
import { ligarFalsa } from './sptrans-falsa.js';

const site = 'https://exemplo.github.io';
const pedir = (caminho, env, origem = site, metodo = 'GET') =>
  worker.fetch(new Request(`https://servidor${caminho}`, { method: metodo, headers: { origin: origem } }), env);

test('servidor do tempo real', async t => {
  const { servidor, conta, derrubar } = await ligarFalsa(4901);
  const env = { SPTRANS_URL: 'http://localhost:4901', SPTRANS_TOKEN: 'certa', ORIGENS: site };
  t.after(() => servidor.close());

  await t.test('chave errada ou faltando não passa, e a chave nunca aparece', async () => {
    assert.equal((await pedir('/ponto/18848', { ...env, SPTRANS_TOKEN: '' })).status, 503);
    const r = await pedir('/ponto/18848', { ...env, SPTRANS_TOKEN: 'segredo123' });
    assert.equal(r.status, 502);
    assert.ok(!(await r.text()).includes('segredo123'));
  });
  await t.test('previsão, com pedidos iguais juntos em um só', async () => {
    const rs = await Promise.all(Array.from({ length: 20 }, () => pedir('/ponto/301764', env)));
    const x = await rs[0].json();
    assert.ok(x.linhas.length > 0);
    assert.match(x.linhas[0].onibus[0].chega, /^\d\d:\d\d$/);
    assert.equal(conta.previsao, 1);
  });
  await t.test('entra de novo quando a sessão vence', async () => {
    derrubar();
    const antes = conta.login;
    assert.equal((await pedir('/linha/8000-10/0', env)).status, 200);
    assert.equal(conta.login, antes + 1);
  });
  await t.test('posição só da linha pedida', async () => {
    const { onibus } = await (await pedir('/linha/8000-10/1', env)).json();
    assert.equal(onibus.length, 4);
    assert.equal(conta.buscar, 1, 'o código da linha fica guardado');
  });
  await t.test('recusa o que não conhece', async () => {
    for (const c of ['/ponto/abc', '/linha/8000-10/2', '/Posicao']) assert.equal((await pedir(c, env)).status, 404, c);
    assert.equal((await pedir('/ponto/18848', env, site, 'POST')).status, 405);
    assert.equal((await pedir('/', env, 'https://outro.com')).headers.get('access-control-allow-origin'), null);
    assert.equal((await pedir('/', env)).headers.get('access-control-allow-origin'), site);
  });
});
