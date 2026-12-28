import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ler = c => JSON.parse(readFileSync(new URL(`../public/dados/${c}`, import.meta.url)));
globalThis.fetch = async u => ({ ok: true, json: async () => ler(u.replace('./dados/', '')) });
const { base, buscar, parada, perto } = await import('../src/dados.js');
const { alternativas, noturnas, rotas } = await import('../src/rotas.js');
const { custo, gratis } = await import('../src/tarifa.js');
const { comboio, faltamPontos, pressa } = await import('../src/tempo.js');
const b = await base;
const tarde = { dia: '2026-12-22', minutos: 15 * 60 };
const paulista = [-23.5614, -46.656], lapa = [-23.5209, -46.7055], tiradentes = [-23.5985, -46.4015];

test('rota direta ou com troca, com ordem e tempo coerentes', () => {
  for (const [de, para] of [[paulista, lapa], [lapa, paulista], [[-23.5505, -46.6333], tiradentes]]) {
    const t0 = performance.now(), r = rotas(b, de, para, tarde), ms = performance.now() - t0;
    assert.ok(r.length, 'achou rota');
    assert.ok(ms < 3000, `${ms} ms`);
    for (const x of r) {
      assert.ok(x.total > 5 && x.total < 240);
      for (const t of x.trechos) assert.ok(t.minutos > 0 && t.sobe !== t.desce);
    }
  }
});
test('cautela à noite anda menos', () => {
  const noite = { dia: '2026-12-22', minutos: 21 * 60 };
  const normal = rotas(b, paulista, lapa, noite), calma = rotas(b, paulista, lapa, noite, true);
  assert.ok(calma.length);
  assert.ok(Math.max(...calma.map(x => x.aPe)) <= Math.max(...normal.map(x => x.aPe)) + 1);
});
test('de madrugada aparecem linhas noturnas', () => {
  const n = noturnas(b, paulista, { dia: '2026-12-23', minutos: 120 });
  assert.ok(n.length && n.every(x => x.linha.numero.startsWith('N')));
});
test('alternativa vai para o mesmo fim', () => {
  const l = b.porNumero.get('8000-10');
  const i = b.p.codigo.indexOf(480014613);
  const a = alternativas(b, i, l, 0);
  assert.ok(a.length > 0 && !a.includes('8000-10/0'));
});
test('custo', () => {
  assert.equal(custo(1, 40, '2026-12-22'), 5.3);
  assert.equal(custo(4, 170, '2026-12-22'), 5.3);
  assert.equal(custo(2, 200, '2026-12-22'), 10.6);
  assert.ok(gratis('2026-12-25') && gratis('2026-12-27') && gratis('2027-01-25'));
  assert.ok(!gratis('2026-11-20') && !gratis('2026-12-24'));
});
test('comboio, pressa e descida', () => {
  const o = (min, estado = 'bom') => ({ min, sinal: { estado } });
  assert.equal(comboio([o(2), o(3)]).min, 3);
  assert.equal(comboio([o(2), o(9)]), null);
  assert.equal(comboio([o(2, 'perdido'), o(3)]), null);
  assert.equal(pressa(2, 200), 'corre');
  assert.equal(pressa(5, 200), 'saia');
  assert.equal(pressa(1, 600), null, 'longe demais, nem correndo');
  assert.equal(pressa(15, 200), null);
  assert.equal(faltamPontos([0, 300, 600, 900, 1200], 350, 900), 2);
});
test('busca acha terminal', () => assert.ok(buscar(b, 'terminal lapa').paradas.length));

test('cada ônibus da viagem tem uma cor, mesmo sendo da mesma região', async () => {
  const { coresDaViagem, letraSobre, regiao } = await import('../src/regiao.js');
  const verde = { cor: '#509E2F' }, vermelho = { cor: '#DA291C' };
  assert.deepEqual(coresDaViagem([verde, vermelho]), ['#509E2F', '#DA291C']);
  const [a, b] = coresDaViagem([verde, verde]);
  assert.notEqual(a, b);
  assert.equal(regiao(verde), 'Noroeste');
  assert.equal(letraSobre('#FFD100'), '#14213a');
  assert.equal(letraSobre('#002F6C'), '#ffffff');
});

const { aberturaDosTrilhos, planejar, relogioDe } = await import('../src/transporte.js');
const { custoDaRota } = await import('../src/tarifa.js');
const { programados } = await import('../src/tempo.js');
const perus = [-23.4085, -46.7485], se = [-23.5503, -46.6331], tudo = { onibus: true, trem: true, metro: true };
const manha = { dia: '2026-12-29', minutos: 10 * 60 };

test('de Perus até a Sé, vai de trem e metrô', () => {
  const [r] = planejar(b, perus, se, manha, { usar: tudo });
  assert.deepEqual(r.trechos.map(t => t.linha.numero), ['L7', 'L3']);
  assert.equal(r.total, r.final + r.trechos.reduce((s, t) => s + t.anda + t.espera + t.minutos, 0));
  assert.equal(custoDaRota(r, manha.dia), 5.4);
});
test('usa só o que a pessoa deixou ligado', () => {
  for (const usar of [{ ...tudo, trem: false }, { onibus: false, trem: true, metro: true }, { onibus: true, trem: false, metro: false }]) {
    for (const r of planejar(b, [-23.4497, -46.7373], se, manha, { usar })) for (const t of r.trechos) assert.ok(usar[t.linha.modo], t.linha.numero);
  }
});
test('não oferece trem de madrugada', () => {
  assert.equal(planejar(b, perus, se, { dia: '2026-12-29', minutos: 120 }, { usar: { onibus: false, trem: true, metro: true } }).length, 0);
});
test('a conta rápida de espera dá o mesmo que a tabela', () => {
  const agora = { dia: '2026-12-26', minutos: 23 * 60 + 30 }, espera = relogioDe(agora);
  for (const l of b.linhas) for (const s of l.sentidos) {
    if (!s) continue;
    const certo = programados(s, s[3] * 0.37, agora, 1)[0];
    assert.equal(espera(s, s[3] * 0.37, 0), certo === undefined ? undefined : certo + 0, l.numero);
  }
});
test('de madrugada diz quando o trem abre, e de dia não', () => {
  assert.deepEqual(aberturaDosTrilhos(b, { dia: '2026-12-28', minutos: 66 }), { dia: '2026-12-28', minutos: 240 });
  assert.equal(aberturaDosTrilhos(b, manha), null);
  assert.equal(aberturaDosTrilhos(b, { dia: '2026-12-29', minutos: 20 * 60 }), null);
});
test('oferece várias opções, cada uma diferente', () => {
  const l = planejar(b, perus, [-23.5614, -46.656], manha, { usar: tudo });
  assert.ok(l.length >= 5, `${l.length} opções`);
  assert.equal(new Set(l.map(r => r.trechos.map(t => t.linha.numero).join('>'))).size, l.length);
  assert.ok(l.some(r => r.trechos.some(t => ['L4', 'L2'].includes(t.linha.numero))), 'usa a amarela ou a verde');
});
