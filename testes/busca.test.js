import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { corrigir, normalizar, pareceEndereco } from '../src/searchNormalizer.js';
import { montar, procurarPois } from '../src/poiSearchService.js';

const pois = JSON.parse(readFileSync(new URL('../public/dados/pois_sp.json', import.meta.url)));
const base = montar(pois), jaragua = [-23.4527, -46.7352];
const achar = (t, perto) => procurarPois(base, t, perto).map(x => `${x.nome} ${x.detalhe}`);

test('a base tem o formato combinado e está dentro da região', () => {
  const tipos = new Set(['faculdade', 'escola', 'transporte', 'saude', 'lazer']);
  assert.ok(pois.length > 3000);
  assert.equal(new Set(pois.map(p => p.id)).size, pois.length);
  for (const p of pois) {
    assert.ok(p.nome && typeof p.sigla === 'string' && tipos.has(p.categoria), p.id);
    assert.ok(p.lat > -24.1 && p.lat < -23.1 && p.lng > -47 && p.lng < -46.1, p.nome);
  }
});
test('corrige abreviação, erro e gíria', () => {
  assert.equal(corrigir('Campos UNIC SUL'), 'campus unicsul');
  assert.equal(corrigir('Term. Pq. D. Pedro'), 'terminal parque d pedro');
  assert.equal(corrigir('hosp Jd São Luís'), 'hospital jardim sao luis');
  assert.equal(corrigir('est. Jaraguá'), 'estacao jaragua');
  assert.equal(normalizar('Etec Jaraguá').extenso, 'escola tecnica estadual jaragua');
  assert.equal(corrigir('Campos Elíseos'), 'campos eliseos');
});
for (const [frase, certo] of [
  ['etec jaragua', /Jaraguá.*ETEC|Escola Técnica Estadual Jaraguá/], ['Etec Jaraguá', /Jaraguá/], ['etek jaragwa', /Jaraguá/], ['escola tecnica jaragua', /Jaraguá/],
  ['unicsul', /Cruzeiro do Sul/], ['unic sul', /Cruzeiro do Sul/], ['campos unicsul analia franco', /Cruzeiro do Sul/], ['facul cruzeiro do sul', /Cruzeiro do Sul/],
  ['uninove barra funda', /Uninove.*Barra Funda/i], ['usp', /USP|Universidade de São Paulo/], ['makenzie', /Mackenzie/i], ['masp', /MASP|Museu de Arte de S/i],
  ['poupa tempo se', /Poupatempo Sé/], ['term lapa', /Terminal.*Lapa/i], ['est barra funda', /Estação Palmeiras - Barra Funda/], ['metro consolaçao', /Estação Consolação/],
  ['hosp das clinicas', /Hospital das Clínicas/i], ['ubs jd ipora', /UBS Jardim Iporã/], ['fatec ipiranga', /FATEC Ipiranga/i], ['ceu aricanduva', /CEU Aricanduva|Aricanduva/], ['ibira', /Ibirapuera/i], ['parque vila lobos', /Villa.?Lobos/i]
]) test(`acha: ${frase}`, () => { const r = achar(frase); assert.match(r[0] ?? '(nada)', certo, r.slice(0, 5).join(' | ')); });
test('entre nomes iguais, o mais perto vem primeiro', () => {
  const [a] = procurarPois(base, 'ubs', jaragua), d = p => Math.hypot(p.lugar[0] - jaragua[0], p.lugar[1] - jaragua[1]);
  assert.ok(d(a) < 0.03, a.nome);
});
test('responde rápido e no máximo 10', () => {
  const t = performance.now();
  for (const f of ['escola estadual', 'hospital', 'universidade nove de julho campus']) assert.ok(procurarPois(base, f, jaragua).length <= 10);
  assert.ok((performance.now() - t) / 3 < 250, `${(performance.now() - t) / 3} ms`);
});
test('endereço e pergunta vão para a internet', () => {
  for (const f of ['Rua Mogeiro 199', 'av paulista', '02998-060', 'onde tem farmácia?']) assert.ok(pareceEndereco(f), f);
  for (const f of ['etec jaragua', 'unicsul', 'ceu perus']) assert.ok(!pareceEndereco(f), f);
});
