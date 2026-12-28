import { use } from 'react';
import { lerDesenho, distancia } from './tempo.js';

const baixar = async caminho => {
  const r = await fetch(`./dados/${caminho}`);
  if (!r.ok) throw new Error('Não consegui baixar os dados das linhas');
  return r.json();
};

export const limpar = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const base = Promise.all([baixar('linhas.json'), baixar('paradas.json')]).then(([l, p]) => {
  const linhas = l.linhas.map(([numero, nome, cor, sentidos], i) => ({ i, numero, nome, cor: `#${cor}`, sentidos }));
  return {
    versao: l.versao, pacotes: l.pacotes, linhas, p,
    porNumero: new Map(linhas.map(x => [x.numero, x])),
    porCodigo: new Map(p.codigo.map((c, i) => [c, i]))
  };
});
export const useBase = () => use(base);

export function parada({ p }, i) {
  return i === undefined ? null : { i, codigo: p.codigo[i], nome: p.nome[i].replace(/, 0$/, ''), referencia: p.referencia[i], lugar: [p.lat[i] / 1e5, p.lon[i] / 1e5] };
}

/** Linhas que passam no ponto: [{ linha, sentido, metros }] */
export function passamEm({ p, linhas }, i) {
  const saida = [];
  for (let k = 0; k < p.passam[i].length; k += 2) {
    const n = p.passam[i][k];
    saida.push({ linha: linhas[n >> 1], sentido: n & 1, metros: p.passam[i][k + 1] });
  }
  return saida;
}

export function perto({ p }, [lat, lon], quantos, raio = 1500) {
  const la = lat * 1e5, lo = lon * 1e5, folga = raio / 0.9;
  const achados = [];
  for (let i = 0; i < p.lat.length; i++) {
    if (Math.abs(p.lat[i] - la) < folga && Math.abs(p.lon[i] - lo) < folga && p.passam[i].length) {
      const metros = distancia([lat, lon], [p.lat[i] / 1e5, p.lon[i] / 1e5]);
      if (metros <= raio) achados.push([metros, i]);
    }
  }
  return achados.sort((a, b) => a[0] - b[0]).slice(0, quantos).map(([metros, i]) => ({ metros, i }));
}

let textos;
/** Nomes parecidos, para quando a pessoa não sabe escrever o nome certinho. */
export function parecidos(b, frase, limite = 5) {
  const partes = t => { const x = `  ${limpar(t)} `, s = new Set(); for (let i = 0; i < x.length - 2; i++) s.add(x.slice(i, i + 3)); return s; };
  const q = partes(frase);
  if (q.size < 5) return [];
  const notas = [];
  b.p.nome.forEach((n, i) => {
    if (!b.p.passam[i].length) return;
    const x = partes(n.split(',')[0]);
    let iguais = 0;
    q.forEach(k => { if (x.has(k)) iguais++; });
    const nota = (2 * iguais) / (q.size + x.size);
    if (nota > 0.5) notas.push([nota, i, n.split(',')[0]]);
  });
  const vistos = new Set();
  return notas.sort((x, y) => y[0] - x[0]).filter(x => !vistos.has(x[2]) && vistos.add(x[2])).slice(0, limite).map(x => x[1]);
}

export function buscar(b, frase, limite = 25) {
  textos ??= {
    linhas: b.linhas.map(l => limpar(`${l.numero} ${l.nome} ${l.sentidos.map(s => s?.[0] ?? '').join(' ')}`)),
    paradas: b.p.nome.map((n, i) => limpar(`${n} ${b.p.referencia[i]} ${b.p.codigo[i]}`))
  };
  const palavras = limpar(frase).split(/[\s,]+/).filter(Boolean);
  if (!palavras.length || palavras.join('').length < 2) return null;
  const casa = t => palavras.every(q => t.includes(q));
  const linhas = [], paradas = [];
  textos.linhas.forEach((t, i) => casa(t) && linhas.push(b.linhas[i]));
  textos.paradas.forEach((t, i) => casa(t) && b.p.passam[i].length && paradas.push(i));
  const comeca = l => (limpar(l.numero).startsWith(palavras[0]) ? 0 : 1);
  linhas.sort((x, y) => comeca(x) - comeca(y));
  return { linhas: linhas.slice(0, limite), paradas: paradas.slice(0, limite), total: linhas.length + paradas.length };
}

export const ruas = () => baixar('ruas.json');
let trens;
export const estacoes = () => (trens ??= baixar('estacoes.json').catch(e => { trens = null; throw e; }));

/** Deixa os trajetos dos pontos salvos no aparelho, para abrir sem internet. */
export async function guardarTrajetos(b, codigos) {
  const n = new Set(codigos.flatMap(c => (b.porCodigo.has(c) ? passamEm(b, b.porCodigo.get(c)).map(x => x.linha.i % b.pacotes) : [])));
  for (const k of n) await fetch(`./dados/trajetos/${k}.json`).catch(() => {});
}

const pacotes = new Map(), trajetos = new Map();
/** Desenho da rua e pontos da linha, nos dois sentidos. */
export function trajeto(b, linha) {
  if (!trajetos.has(linha.numero)) {
    const n = linha.i % b.pacotes;
    if (!pacotes.has(n)) {
      const pedido = baixar(`trajetos/${n}.json`);
      pedido.catch(() => pacotes.delete(n));
      pacotes.set(n, pedido);
    }
    const pedido = pacotes.get(n).then(pac => pac[linha.numero].map(s => s && { desenho: lerDesenho(s[0]), pontos: s[1], metros: s[2] }));
    pedido.catch(() => trajetos.delete(linha.numero));
    trajetos.set(linha.numero, pedido);
  }
  return trajetos.get(linha.numero);
}
