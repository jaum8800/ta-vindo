import { andando, pontosDe, rotas } from './rotas.js';
import { distancia, minutosAPe, rodaNoDia, somarDias } from './tempo.js';

// Procura o caminho que chega primeiro juntando ônibus, trem e metrô.
// Trabalha em rodadas: na primeira só dá para usar um veículo, na segunda dois, e assim por diante (método RAPTOR).

const CELA = 0.005; // uns 550 metros
const grades = new WeakMap(), vizinhanca = new WeakMap();
function grade(b) {
  if (!grades.has(b)) {
    const g = new Map();
    b.p.lat.forEach((la, i) => {
      const k = `${Math.floor(la / 1e5 / CELA)},${Math.floor(b.p.lon[i] / 1e5 / CELA)}`;
      if (!g.has(k)) g.set(k, []);
      g.get(k).push(i);
    });
    grades.set(b, g);
  }
  return grades.get(b);
}
const lugarDe = (b, i) => [b.p.lat[i] / 1e5, b.p.lon[i] / 1e5];
const ehEstacao = (b, i) => i >= b.p.trilhos;

/** Pontos e estações em volta de um lugar, cada tipo com o seu limite de distância. */
function emVolta(b, lugar, raioPonto, raioEstacao) {
  const g = grade(b), n = Math.ceil(Math.max(raioPonto, raioEstacao) / 500), y = Math.floor(lugar[0] / CELA), x = Math.floor(lugar[1] / CELA), saida = [];
  for (let j = y - n; j <= y + n; j++) for (let k = x - n; k <= x + n; k++) {
    for (const i of g.get(`${j},${k}`) ?? []) {
      const metros = distancia(lugar, lugarDe(b, i));
      if (metros <= (ehEstacao(b, i) ? raioEstacao : raioPonto)) saida.push({ i, metros });
    }
  }
  return saida;
}
function trocas(b, i, cautela) {
  if (!vizinhanca.has(b)) vizinhanca.set(b, new Map());
  const m = vizinhanca.get(b), chave = i * 2 + (cautela ? 1 : 0);
  if (!m.has(chave)) {
    const aqui = ehEstacao(b, i);
    m.set(chave, emVolta(b, lugarDe(b, i), aqui ? (cautela ? 250 : 400) : cautela ? 80 : 200, aqui ? 450 : cautela ? 250 : 400).filter(v => v.i !== i));
  }
  return m.get(chave);
}
/** Espera pela próxima passagem. Mesma conta de `programados`, sem listar as saídas uma por uma. */
export function relogioDe(agora) {
  const dias = [-1, 0, 1, 2].map(n => somarDias(agora.dia, n)), roda = new Map();
  const rodaEm = (servico, n) => {
    if (!roda.has(servico)) roda.set(servico, dias.map(d => rodaNoDia(servico, d)));
    return roda.get(servico)[n + 1];
  };
  return ([, servico, duracao, total, intervalos], metros, depois) => {
    const minuto = agora.minutos + depois, ate = total ? (metros / total) * duracao : 0;
    let menor;
    for (let h = Math.floor((minuto - ate) / 60) - 1; h <= Math.floor(minuto / 60) + 3; h++) {
      const intervalo = intervalos[((h % 24) + 24) % 24], dia = Math.floor(h / 24);
      if (!intervalo || dia < -1 || dia > 2 || !rodaEm(servico, dia)) continue;
      const inicio = h * 60 + ate - minuto;
      const k = Math.max(0, Math.ceil(((-0.5 - inicio) * 60) / intervalo - 1e-9));
      if (k * intervalo >= 3600) continue;
      menor = Math.round(inicio + (k * intervalo) / 60);
      return Math.max(0, menor);
    }
    return menor;
  };
}
const passo = metros => (metros > 20 ? minutosAPe(metros) : 0);

function procurar(b, origem, destino, agora, { serve, cautela, rodadas }) {
  const pontos = pontosDe(b), perna = cautela ? 450 : 800, estacao = cautela ? 900 : 1500;
  const chegar = new Map(emVolta(b, destino, perna, estacao).map(v => [v.i, v.metros]));
  if (!chegar.size) return [];
  const melhor = new Map(), acesso = new Map(), veio = [null], andou = [new Map()];
  let antes = new Map();
  for (const { i, metros } of emVolta(b, origem, perna, estacao)) {
    const t = minutosAPe(metros);
    antes.set(i, t); melhor.set(i, t); acesso.set(i, metros);
  }
  const espera = relogioDe(agora);
  let limite = 240;
  const finais = [];
  for (let r = 1; r <= rodadas && antes.size; r++) {
    // Linhas que passam nos lugares alcançados na rodada anterior, a partir do primeiro deles
    const fila = new Map(), passam = b.p.passam;
    for (const i of antes.keys()) for (let k = 0; k < passam[i].length; k += 2) {
      const n = passam[i][k], m = passam[i][k + 1];
      if (serve(b.linhas[n >> 1]) && !(fila.get(n) <= m)) fila.set(n, m);
    }
    const viagem = new Map(), agoraMapa = new Map();
    for (const [n, desde] of fila) {
      const s = b.linhas[n >> 1].sentidos[n & 1];
      let sobe = null;
      for (const [m, i] of pontos.get(n)) {
        if (m < desde) continue;
        const chega = sobe ? sobe.sai + andando(s, m - sobe.m) : Infinity;
        if (sobe && m > sobe.m + 200 && chega < limite && chega < (melhor.get(i) ?? Infinity) - 0.01) {
          melhor.set(i, chega); agoraMapa.set(i, chega); viagem.set(i, { n, sobe, m, chega });
        }
        const pronto = antes.has(i) ? antes.get(i) + (r > 1 ? 2 : 0) : Infinity;
        if (pronto < chega && m < s[3]) {
          const cedo = Math.ceil(pronto), falta = espera(s, m, cedo);
          if (falta !== undefined && falta <= (r > 1 ? 40 : 60) && cedo + falta < chega - 0.5) sobe = { i, m, sai: cedo + falta, pronto };
        }
      }
    }
    // Caminhadas até os lugares vizinhos, para trocar de linha
    const aPe = new Map();
    for (const [i, v] of viagem) for (const { i: j, metros } of trocas(b, i, cautela)) {
      const t = v.chega + passo(metros);
      if (t < limite && t < (melhor.get(j) ?? Infinity) - 0.01) { melhor.set(j, t); agoraMapa.set(j, t); aPe.set(j, { de: i, metros }); }
    }
    veio.push(viagem); andou.push(aPe);
    let fim = null;
    for (const [i, metros] of chegar) {
      const v = viagem.get(i);
      if (!v) continue;
      const total = v.chega + minutosAPe(metros), peso = total + minutosAPe(metros) * 0.4;
      if (!fim || peso < fim.peso) fim = { i, metros, total, peso, r };
    }
    if (fim) { finais.push(fim); limite = Math.min(limite, fim.total + 1); }
    antes = agoraMapa;
  }
  return finais.map(f => montar(b, f, { veio, andou, acesso, origem, agora }));
}

function montar(b, fim, { veio, andou, acesso, origem, agora }) {
  const trechos = [];
  let i = fim.i;
  for (let r = fim.r; r > 0; r--) {
    const v = veio[r].get(i), s = b.linhas[v.n >> 1].sentidos[v.n & 1];
    let { sobe } = v, ate = acesso.get(sobe.i);
    if (r === 1) {
      // O mesmo veículo pode passar em um ponto mais perto da pessoa
      for (const [m, j] of pontosDe(b).get(v.n)) {
        if (m >= v.m - 200 || !acesso.has(j) || acesso.get(j) >= ate) continue;
        const sai = sobe.sai + andando(s, m - sobe.m), pronto = minutosAPe(acesso.get(j));
        if (pronto <= sai) { sobe = { i: j, m, sai, pronto }; ate = acesso.get(j); }
      }
    }
    const veioDe = r > 1 ? andou[r - 1].get(sobe.i) : null, metros = r > 1 ? veioDe?.metros ?? 0 : ate;
    trechos.unshift({
      linha: b.linhas[v.n >> 1], sentido: v.n & 1, sobe: sobe.i, desce: i, metros: sobe.m,
      espera: Math.max(0, Math.round(sobe.sai - (r > 1 ? sobe.pronto - 2 : sobe.pronto))), minutos: Math.max(1, Math.round(andando(s, v.m - sobe.m))),
      anda: r > 1 ? passo(metros) : minutosAPe(metros), ate: metros > 20 ? metros : 0
    });
    i = veioDe ? veioDe.de : sobe.i;
  }
  const final = minutosAPe(fim.metros);
  return { trechos, final, aPe: final + trechos.reduce((s, t) => s + t.anda, 0), total: Math.round(fim.total) };
}

/** Calcula aos poucos: cada `yield` é uma chance de a tela respirar. */
function* calcular(b, origem, destino, agora, { usar, cautela = false, limite = 8 }) {
  const achadas = new Map(), rodadas = cautela ? 3 : 4;
  const guardar = r => {
    const chave = r.trechos.map(t => t.linha.numero).join('>');
    r.nota = r.total + (r.trechos.length - 1) * (cautela ? 12 : 5) + r.aPe * 0.4;
    if (!(achadas.get(chave)?.nota <= r.nota)) achadas.set(chave, r);
  };
  if (usar.onibus) rotas(b, origem, destino, agora, cautela, 6).forEach(guardar);
  yield;
  if (usar.trem || usar.metro) {
    // Repete sem uma linha da melhor opção, para oferecer caminhos diferentes
    const tentativas = [new Set()], feitas = new Set(['']);
    for (let vez = 0; vez < 6 && tentativas.length; vez++) {
      const fora = tentativas.shift();
      const novas = procurar(b, origem, destino, agora, { serve: l => usar[l.modo] && !fora.has(l), cautela, rodadas });
      novas.forEach(guardar);
      yield;
      if (!novas.length) continue;
      const boa = novas.reduce((x, y) => (y.total + y.trechos.length * 5 < x.total + x.trechos.length * 5 ? y : x));
      for (const { linha } of boa.trechos) {
        const novo = new Set([...fora, linha]), chave = [...novo].map(l => l.i).sort().join();
        if (!feitas.has(chave)) { feitas.add(chave); tentativas.push(novo); }
      }
    }
  }
  const todas = [...achadas.values()].sort((x, y) => x.nota - y.nota), vezes = new Map();
  if (!todas.length) return [];
  return todas.filter(r => {
    if (todas.some(q => q !== r && q.trechos.length < r.trechos.length && q.total <= r.total + 2 && q.aPe <= r.aPe + 6)) return false;
    if (r.total > todas[0].total * 2 + 15) return false;
    const inicio = r.trechos[0].linha.numero;
    vezes.set(inicio, (vezes.get(inicio) ?? 0) + 1);
    return vezes.get(inicio) <= 3;
  }).slice(0, limite);
}

/**
 * Melhores opções com os transportes que a pessoa deixou ligados.
 * `usar`: { onibus, trem, metro }
 */
export function planejar(...dados) {
  const c = calcular(...dados);
  for (;;) { const { done, value } = c.next(); if (done) return value; }
}
/** O mesmo, com pausas para o celular não travar. `parar()` verdadeiro abandona a conta. */
export async function planejarSemTravar(parar, ...dados) {
  const c = calcular(...dados);
  for (;;) {
    await new Promise(r => setTimeout(r, 0));
    if (parar()) return null;
    const { done, value } = c.next();
    if (done) return value;
  }
}

/** Se quase todo trem e metrô está fechado agora, diz quando volta: { dia, minutos }. */
export function aberturaDosTrilhos(b, agora) {
  const espera = relogioDe(agora), voltas = [];
  for (const l of b.linhas) {
    if (l.modo === 'onibus') continue;
    const s = l.sentidos[0], falta = espera(s, 0, 0);
    if (falta !== undefined && falta <= 40) continue;
    for (let h = Math.floor(agora.minutos / 60) + 1; h < 48; h++) {
      const dia = somarDias(agora.dia, Math.floor(h / 24));
      if (s[4][h % 24] && rodaNoDia(s[1], dia)) { voltas.push(h); break; }
    }
  }
  if (voltas.length < 8) return null;
  const h = Math.min(...voltas);
  return { dia: somarDias(agora.dia, Math.floor(h / 24)), minutos: (h % 24) * 60 };
}

/** O que cada opção tem de melhor, para comparar rápido. */
export function destaques(lista) {
  const menor = f => Math.min(...lista.map(f)), saida = new Map(lista.map(r => [r, []]));
  if (lista.length < 2) return saida;
  const marcar = (f, nome) => { const m = menor(f), quem = lista.filter(r => f(r) === m); if (quem.length < lista.length) saida.get(quem[0]).push(nome); };
  marcar(r => r.total, 'Mais rápida');
  marcar(r => r.trechos.length, 'Menos troca');
  marcar(r => r.aPe, 'Anda menos');
  return saida;
}
