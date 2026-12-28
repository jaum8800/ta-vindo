import test from 'node:test';
import assert from 'node:assert/strict';
import { distancia, emViagem, fatiar, medir, noTrajeto, rumo } from '../src/tempo.js';
import { lerCaminho, lerCoordenadas, lerEndereco, lerLugares, procurar } from '../src/servicos.js';
import { porExtenso } from '../src/searchNormalizer.js';

const rua = [[-23.5, -46.7], [-23.5, -46.69], [-23.49, -46.69]];

test('acha o lugar e a direção no meio do trajeto', () => {
  const total = medir(rua).at(-1), p = noTrajeto(rua, 500);
  assert.ok(Math.abs(distancia(rua[0], p.lugar) - 500) < 1);
  assert.equal(Math.round(p.rumo), 90);
  assert.equal(Math.round(rumo(rua[1], rua[2])), 0);
  assert.deepEqual(noTrajeto(rua, total + 999).lugar, rua[2]);
});

test('corta o trajeto em andado e restante sem perder metros', () => {
  const total = medir(rua).at(-1);
  const soma = medir(fatiar(rua, 0, 700)).at(-1) + medir(fatiar(rua, 700, total)).at(-1);
  assert.ok(Math.abs(soma - total) < 1);
});

test('prevê onde os ônibus estão pela tabela', () => {
  const linha = ['Centro', 'USD', 60, 12000, Array(24).fill(1800)];
  const onde = emViagem(linha, { dia: '2026-12-28', minutos: 600 }).map(o => o.metros);
  assert.deepEqual(onde, [12000, 6000, 0]);
});

test('lê endereços sem repetir e com o detalhe certo', () => {
  const f = { properties: { name: 'Avenida Paulista', district: 'Bela Vista', city: 'São Paulo', state: 'São Paulo' }, geometry: { coordinates: [-46.65, -23.56] } };
  const r = lerLugares({ features: [f, f] });
  assert.equal(r.length, 1);
  assert.equal(r[0].detalhe, 'Bela Vista, São Paulo, SP');
  assert.deepEqual(r[0].lugar, [-23.56, -46.65]);
});

test('lê o caminho e soma os metros até cada curva', () => {
  const r = lerCaminho({ trip: { legs: [{ shape: '??_ibE_ibE', summary: { time: 90 }, maneuvers: [{ instruction: 'Siga', type: 1, length: 0.4 }, { instruction: 'Vire', type: 10, length: 0.1 }] }] } });
  assert.deepEqual(r.passos.map(p => p.em), [0, 400]);
  assert.equal(r.metros, 500);
  assert.equal(r.segundos, 90);
});

test('endereço de um toque no mapa', () => {
  const casa = { properties: { type: 'house', street: 'Rua Ilha da Vitória', housenumber: '40', district: 'Vila Perus', city: 'São Paulo', postcode: '05209-295' } };
  assert.deepEqual(lerEndereco({ features: [casa] }, 'Rua Ilha da Vitória'), { nome: 'Rua Ilha da Vitória, perto do 40', detalhe: 'Vila Perus, São Paulo' });
  assert.deepEqual(lerEndereco({ features: [casa] }, 'Rua Nova Vida'), { nome: 'Rua Nova Vida', detalhe: 'Vila Perus, São Paulo' });
  assert.equal(lerEndereco({}), null);
});

test('coordenadas coladas na pesquisa', () => {
  assert.deepEqual(lerCoordenadas('-23.418472,-46.748530'), [-23.418472, -46.74853]);
  assert.equal(lerCoordenadas('05209-295'), null);
});

test('sigla vira o nome que o mapa conhece', async () => {
  assert.equal(porExtenso('Etec Jaraguá'), 'escola técnica estadual Jaraguá');
  assert.equal(porExtenso('Av. Paulista'), 'avenida Paulista');
  assert.equal(porExtenso('Terminal Pirituba'), null);
  const antes = globalThis.fetch, pedidos = [];
  let falhas = 1;
  globalThis.fetch = async u => {
    const q = new URL(u).searchParams.get('q'); pedidos.push(q);
    if (falhas-- > 0) throw new Error('sem rede');
    return { ok: true, json: async () => ({ features: q.startsWith('escola') ? [{ properties: { name: 'Escola Técnica Estadual Jaraguá', city: 'São Paulo' }, geometry: { coordinates: [-46.74, -23.45] } }] : [] }) };
  };
  try {
    const r = await procurar('Etec Jaraguá');
    assert.equal(r[0].nome, 'Escola Técnica Estadual Jaraguá');
    assert.equal(pedidos.length, 3); // uma falhou e foi tentada de novo
  } finally { globalThis.fetch = antes; }
});
