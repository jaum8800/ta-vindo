import test from 'node:test';
import assert from 'node:assert/strict';

const agora = Date.now(), hora = min => new Date(agora - min * 60000).toISOString();
const linha = (id, status = 'Operação Normal', description = '', company = 'Metro') => ({ id, name: 'x', status, description, company });
const pagina = (dados, id = 'dados-linhas') => `<html><h1>CPTM</h1><script type="application/json" id="${id}">${JSON.stringify(dados)}</script></html>`;
const completa = (minutos = 3) => ({
  cptm: [linha(10, 'Operação Normal', '', 'CPTM')], metro: [linha(1), linha(3, 'Paralisada', 'Falha de <b>energia</b>  na Sé')],
  concedidas: [linha(9, 'Velocidade Reduzida', 'Falha na sinalização', 'ViaMobilidade 8 e 9'), linha(7, 'Operação Encerrada', '', 'TIC Trens'), linha(4, 'Maiores Intervalos'), linha(5, 'Operação Parcial')],
  lastQuery: hora(minutos), lastQueries: { cptm: hora(minutos), metro: hora(minutos), concedidas: hora(minutos) }
});
let vez = 0;
/** Cada teste usa um servidor novo, com a memória vazia, e uma CPTM de mentira. */
async function pedir(resposta, vezes = 1) {
  const { default: servidor } = await import(`../servidor/worker.js?t=${vez++}`);
  const antes = globalThis.fetch;
  let pedidos = 0;
  globalThis.fetch = async (...x) => { pedidos++; return resposta(...x); };
  try {
    let r;
    for (let k = 0; k < vezes; k++) r = await servidor.fetch(new Request('https://x/api/trilhos/status', { headers: { origin: 'https://jaum8800.github.io' } }), {});
    return { r, d: await r.json(), pedidos };
  } finally { globalThis.fetch = antes; }
}
const de = (d, n) => d.linhas.find(l => l.numero === n);

test('trilhos: lê todas as situações e guarda por 2 minutos', async () => {
  const { r, d, pedidos } = await pedir(async () => new Response(pagina(completa())), 3);
  assert.equal(pedidos, 1);
  assert.equal(r.headers.get('access-control-allow-origin'), 'https://jaum8800.github.io');
  assert.equal(r.headers.get('cache-control'), 'public, max-age=120');
  assert.deepEqual([d.disponivel, d.defasado, d.linhas.length], [true, false, 7]);
  assert.deepEqual([de(d, 1).nivel, de(d, 1).nome, de(d, 1).operadora], ['normal', 'Azul', 'Metrô']);
  assert.deepEqual([de(d, 9).nivel, de(d, 9).status, de(d, 9).descricao], ['atencao', 'Velocidade Reduzida', 'Falha na sinalização']);
  assert.deepEqual([de(d, 3).nivel, de(d, 3).descricao], ['grave', 'Falha de energia na Sé']);
  assert.deepEqual([de(d, 7).nivel, de(d, 4).nivel, de(d, 5).nivel], ['encerrada', 'atencao', 'grave']);
});
test('trilhos: avisa quando a CPTM parou de atualizar', async () => {
  const { d } = await pedir(async () => new Response(pagina(completa(1800))));
  assert.equal(d.defasado, true);
  assert.ok(d.linhas.every(l => l.defasado));
});
test('trilhos: ainda lê se o bloco mudar de nome', async () => {
  const { d } = await pedir(async () => new Response(pagina(completa(), 'outro-nome')));
  assert.equal(de(d, 3).nivel, 'grave');
  assert.equal(d.defasado, false);
});
test('trilhos: erro de rede, demora e página diferente não quebram o aplicativo', async () => {
  for (const x of [async () => { throw new TypeError('sem rede'); }, async () => { throw new DOMException('', 'TimeoutError'); }, async () => new Response('', { status: 503 }), async () => new Response('<html>em manutenção</html>')]) {
    const { r, d, pedidos } = await pedir(x, 2);
    assert.equal(r.status, 200);
    assert.deepEqual([d.disponivel, d.linhas.length, pedidos], [false, 0, 1]);
    assert.equal(r.headers.get('cache-control'), 'no-store');
  }
});
test('aplicativo: a situação vale só para agora e para a linha certa', async () => {
  const { situacaoDa, graves } = await import('../src/situacao.js');
  const { d } = await pedir(async () => new Response(pagina(completa())));
  const l = (letreiro, modo = 'metro') => ({ letreiro, modo, nome: `Linha ${letreiro}` });
  assert.equal(situacaoDa(d, l('L1')), null);
  assert.equal(situacaoDa(d, l('L9', 'trem')).nivel, 'atencao');
  assert.equal(situacaoDa(d, l('8000-10', 'onibus')), null);
  assert.equal(situacaoDa(null, l('L9')), null);
  assert.deepEqual(graves(d, [l('L9'), l('L3'), l('L3')]).map(x => x.numero), [3]);
  const velho = (await pedir(async () => new Response(pagina(completa(1800))))).d;
  assert.equal(situacaoDa(velho, l('L3')).defasado, true);
  assert.deepEqual(graves(velho, [l('L3')]), []);
});
