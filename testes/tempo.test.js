import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { agoraEmSP, distancia, ehFeriado, faltam, lerDesenho, ondeEsta, programados, relogio, sinal, tipoDoDia, transito } from '../src/tempo.js';

test('feriado vira domingo', () => {
  assert.equal(tipoDoDia('2026-12-24'), 'util');
  assert.equal(tipoDoDia('2026-12-25'), 'domingo');
  assert.equal(tipoDoDia('2026-12-26'), 'sabado');
  assert.ok(ehFeriado('2026-04-03'), 'Sexta-feira Santa de 2026');
  assert.ok(ehFeriado('2026-06-04'), 'Corpus Christi de 2026');
  assert.ok(ehFeriado('2027-03-26'), 'Sexta-feira Santa de 2027');
});

test('usa o horário de São Paulo', () => {
  assert.deepEqual(agoraEmSP(new Date('2026-12-25T02:30:00Z')), { dia: '2026-12-24', minutos: 23 * 60 + 30 });
});

const intervalos = Array(24).fill(0).map((_, h) => (h >= 5 ? 1200 : 0));
const linha = ['Centro', 'U__', 60, 12000, intervalos]; // 12 km/h, um a cada 20 min

test('horário programado soma o tempo até o ponto', () => {
  // 14:05, ponto na metade (30 min): saídas 13:40, 14:00 e 14:20 passam 14:10, 14:30 e 14:50
  assert.deepEqual(programados(linha, 6000, { dia: '2026-12-24', minutos: 845 }), [5, 25, 45]);
});
test('não mostra linha que não roda no dia, nem fora do horário', () => {
  assert.deepEqual(programados(linha, 6000, { dia: '2026-12-25', minutos: 845 }), []);
  assert.deepEqual(programados(linha, 0, { dia: '2026-12-24', minutos: 60 }), [], '01:00, primeira saída só às 05:00');
});
test('véspera de feriado não puxa viagens do dia seguinte', () => {
  assert.deepEqual(programados(linha, 0, { dia: '2026-12-24', minutos: 23 * 60 + 50 }), []);
});
test('previsão passando da meia-noite', () => {
  assert.equal(faltam('00:05', '23:58'), 7);
  assert.equal(faltam('14:00', '14:01'), 0);
  assert.equal(relogio(1445), '00:05');
});
test('trânsito compara com a velocidade normal da linha', () => {
  assert.equal(transito(2000, 10, linha).nivel, 'livre');
  assert.deepEqual(transito(1400, 10, linha), { kmh: 8, nivel: 'lento' });
  assert.equal(transito(1000, 10, linha).nivel, 'pesado');
  assert.equal(transito(300, 5, linha), null, 'perto demais para dizer');
});
test('ônibus sem GPS recente', () => {
  const agora = Date.parse('2026-12-24T17:20:00Z');
  assert.equal(sinal('2026-12-24T17:19:20Z', agora).estado, 'bom');
  assert.equal(sinal('2026-12-24T17:15:00Z', agora).estado, 'antigo');
  assert.equal(sinal('2026-12-24T17:05:00Z', agora).estado, 'perdido');
});

test('os dados gerados fazem sentido', () => {
  const ler = c => JSON.parse(readFileSync(new URL(`../public/dados/${c}`, import.meta.url)));
  const { linhas, pacotes } = ler('linhas.json'), p = ler('paradas.json');
  let longe = 0, pontos = 0, voltas = 0;
  for (let n = 0; n < pacotes; n++) {
    for (const [numero, sentidos] of Object.entries(ler(`trajetos/${n}.json`))) {
      const l = linhas.find(x => x[0] === numero);
      sentidos.forEach((s, d) => {
        assert.equal(!!s, !!l[3][d], numero);
        if (!s) return;
        const desenho = lerDesenho(s[0]);
        let total = 0;
        for (let i = 1; i < desenho.length; i++) total += distancia(desenho[i - 1], desenho[i]);
        assert.ok(Math.abs(total - l[3][d][3]) < 60, `${numero}: ${total} e ${l[3][d][3]}`);
        s[1].forEach((i, k) => {
          pontos++;
          if (k && s[2][k] < s[2][k - 1]) voltas++;
          const lugar = [p.lat[i] / 1e5, p.lon[i] / 1e5];
          if (ondeEsta(desenho, lugar).fora > 100) longe++;
        });
      });
    }
  }
  assert.equal(voltas, 0);
  assert.ok(longe / pontos < 0.01, `${longe} de ${pontos} pontos longe do trajeto`);
});

test('horário em que a linha circula', async () => {
  const { circula } = await import('../src/tempo.js');
  const horas = (...h) => Array.from({ length: 24 }, (_, k) => (h.includes(k) ? 600 : 0));
  assert.equal(circula(['', 'USD', 60, 1000, horas(...Array.from({ length: 20 }, (_, k) => k + 4))]), 'Circula das 04:00 às 00:00, todos os dias');
  assert.equal(circula(['', 'U__', 60, 1000, horas(0, 1, 2, 3, 23)]), 'Circula das 23:00 às 04:00, em dias úteis');
  assert.equal(circula(['', 'USD', 60, 1000, horas(5, 6, 7, 17, 18)]), 'Circula das 05:00 às 19:00, todos os dias, com pausas');
});
