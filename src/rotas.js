import { passamEm, parada, perto } from './dados.js';
import { agoraEmSP, distancia, minutosAPe, programados } from './tempo.js';

const guardado = new WeakMap();
/** Para cada linha e sentido, os pontos em ordem, com o ponto final incluído. */
export function pontosDe(b) {
  if (!guardado.has(b)) {
    const m = new Map();
    b.p.passam.forEach((lista, i) => {
      for (let k = 0; k < lista.length; k += 2) {
        if (!m.has(lista[k])) m.set(lista[k], []);
        m.get(lista[k]).push([lista[k + 1], i]);
      }
    });
    b.linhas.forEach((l, n) => l.sentidos.forEach((s, d) => s && m.get(n * 2 + d)?.push([s[3], s[5]])));
    m.forEach(v => v.sort((x, y) => x[0] - y[0]));
    guardado.set(b, m);
  }
  return guardado.get(b);
}

const sentido = (b, n) => b.linhas[n >> 1].sentidos[n & 1];
export const andando = (s, metros) => (s[3] ? (metros / s[3]) * s[2] : 0);
export const somar = (agora, min) => {
  const total = agora.minutos + Math.round(min);
  if (total < 1440) return { dia: agora.dia, minutos: total };
  const d = new Date(`${agora.dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return { dia: d.toISOString().slice(0, 10), minutos: total - 1440 };
};

export const ehNoite = agora => agora.minutos >= 20 * 60 || agora.minutos < 5 * 60;

/** Quantos ônibus passam no ponto na próxima meia hora, pela tabela. */
export function movimento(b, i, agora) {
  return passamEm(b, i).reduce((n, x) => n + programados(x.linha.sentidos[x.sentido], x.metros, agora, 6).filter(m => m <= 30).length, 0);
}

/**
 * Opções de viagem com um ou dois ônibus, pela tabela.
 * `cautela`: anda menos, evita baldeação e só troca em ponto com bastante ônibus.
 */
export function rotas(b, origem, destino, agora = agoraEmSP(), cautela = false, limite = 5) {
  const pontos = pontosDe(b);
  const raio = cautela ? 450 : 800;
  const chegar = new Map(), sair = new Map();
  for (const { i, metros } of perto({ p: { ...b.p, passam: b.p.nome } }, destino, 80, raio)) {
    chegar.set(i, metros);
  }
  if (!chegar.size) return [];
  // Melhor ponto de descida de cada linha
  const desce = new Map();
  pontos.forEach((lista, n) => {
    for (const [m, i] of lista) {
      const a = chegar.get(i);
      if (a !== undefined && (!desce.has(n) || a < desce.get(n).a)) desce.set(n, { m, i, a });
    }
  });
  for (const { i, metros } of perto(b, origem, 60, raio)) {
    for (const { linha, sentido: d, metros: m } of passamEm(b, i)) {
      const n = linha.i * 2 + d;
      if (!sair.has(n) || metros < sair.get(n).a) sair.set(n, { m, i, a: metros });
    }
  }
  const achadas = new Map();
  const guardar = r => {
    const chave = r.trechos.map(t => t.linha.numero).join('>');
    r.nota = r.total + (r.trechos.length - 1) * (cautela ? 15 : 6) + r.aPe * 0.4;
    if (!achadas.has(chave) || achadas.get(chave).nota > r.nota) achadas.set(chave, r);
  };
  const trecho = (n, de, ate, espera) => ({
    linha: b.linhas[n >> 1], sentido: n & 1, sobe: de.i, desce: ate.i, metros: de.m, espera,
    minutos: Math.max(1, Math.round(andando(sentido(b, n), ate.m - de.m)))
  });

  for (const [n, s] of sair) {
    const andar = minutosAPe(s.a);
    const [espera] = programados(sentido(b, n), s.m, somar(agora, andar), 1);
    if (espera === undefined || espera > 60) continue;
    const fim = desce.get(n);
    if (fim && fim.m > s.m + 200) {
      const t = trecho(n, s, fim, espera);
      const final = minutosAPe(fim.a);
      Object.assign(t, { anda: andar, ate: s.a });
      guardar({ trechos: [t], final, aPe: andar + final, total: andar + espera + t.minutos + final });
      continue; // quem já vai direto não precisa de baldeação
    }
    for (const [m, i] of pontos.get(n)) {
      if (m <= s.m + 200) continue;
      const vai = andar + espera + andando(sentido(b, n), m - s.m);
      if (vai > 150) break;
      for (const { i: j, metros: troca } of vizinhos(b, i, cautela ? 80 : 200)) {
        for (let k = 0; k < b.p.passam[j].length; k += 2) {
          const n2 = b.p.passam[j][k], m2 = b.p.passam[j][k + 1], f2 = desce.get(n2);
          if (n2 >> 1 === n >> 1 || !f2 || f2.m <= m2 + 200) continue;
          const anda = troca > 20 ? minutosAPe(troca) : 0;
          const minimo = vai + anda + andando(sentido(b, n2), f2.m - m2) + minutosAPe(f2.a);
          const chave = `${b.linhas[n >> 1].numero}>${b.linhas[n2 >> 1].numero}`;
          if (achadas.has(chave) && achadas.get(chave).total <= minimo) continue;
          const [e2] = programados(sentido(b, n2), m2, somar(agora, vai + anda + 2), 1);
          if (e2 === undefined || e2 > 40) continue;
          if (cautela && movimento(b, j, somar(agora, vai)) < 8) continue;
          const t1 = trecho(n, s, { m, i }, espera), t2 = trecho(n2, { m: m2, i: j }, f2, e2 + 2);
          const final = minutosAPe(f2.a);
          Object.assign(t1, { anda: andar, ate: s.a });
          Object.assign(t2, { anda, ate: troca > 20 ? troca : 0 });
          guardar({ trechos: [t1, t2], final, aPe: andar + anda + final, total: Math.round(vai + anda + 2 + e2 + t2.minutos + final) });
        }
      }
    }
  }
  // Tira troca que não ganha tempo e não repete muito a mesma linha
  const todas = [...achadas.values()].sort((x, y) => x.nota - y.nota);
  const diretas = new Map(todas.filter(r => r.trechos.length === 1).map(r => [r.trechos[0].linha, r.total]));
  const vezes = new Map();
  return todas.filter(r => {
    if (r.trechos.length > 1 && r.trechos.some(t => diretas.has(t.linha) && diretas.get(t.linha) <= r.total + 8)) return false;
    const chaves = r.trechos.map((t, k) => `${k} ${t.linha.numero}`);
    if (chaves.some(c => (vezes.get(c) ?? 0) >= 2)) return false;
    chaves.forEach(c => vezes.set(c, (vezes.get(c) ?? 0) + 1));
    return true;
  }).slice(0, limite);
}

const perto200 = new WeakMap();
function vizinhos(b, i, raio) {
  if (!perto200.has(b)) perto200.set(b, new Map());
  const m = perto200.get(b), chave = i * 1000 + raio;
  if (!m.has(chave)) m.set(chave, perto(b, parada(b, i).lugar, 8, raio));
  return m.get(chave);
}

/** Outras linhas do mesmo ponto que também passam perto do ponto final da linha pedida. */
export function alternativas(b, i, linha, d, quantas = 2) {
  const s = linha.sentidos?.[d];
  if (!s) return [];
  const fim = parada(b, s[5]).lugar, saida = new Set();
  for (const x of passamEm(b, i)) {
    if (x.linha === linha) continue;
    const vai = pontosDe(b).get(x.linha.i * 2 + x.sentido).some(([m, j]) => m > x.metros && distancia(parada(b, j).lugar, fim) < 350);
    if (vai) saida.add(`${x.linha.numero}/${x.sentido}`);
    if (saida.size === quantas * 3) break;
  }
  return [...saida];
}

/** Linhas noturnas (começam com N) que ainda passam perto, a partir de agora. */
export function noturnas(b, lugar, agora, raio = 1200) {
  const achadas = new Map();
  for (const { i, metros } of perto(b, lugar, 80, raio)) {
    for (const { linha, sentido: d, metros: m } of passamEm(b, i)) {
      if (!linha.numero.startsWith('N') || achadas.has(linha.i * 2 + d)) continue;
      const [min] = programados(linha.sentidos[d], m, agora, 1);
      if (min !== undefined && min <= 60) achadas.set(linha.i * 2 + d, { linha, sentido: d, i, metros, min });
    }
  }
  return [...achadas.values()].sort((x, y) => x.metros - y.metros).slice(0, 3);
}
