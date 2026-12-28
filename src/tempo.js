// Contas de horário, distância e trânsito. Nada aqui mexe na tela.

const FUSO = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
});

/** Data e minutos do dia em São Paulo, mesmo que o celular esteja em outro fuso. */
export function agoraEmSP(data = new Date()) {
  const p = Object.fromEntries(FUSO.formatToParts(data).map(({ type, value }) => [type, value]));
  return { dia: `${p.year}-${p.month}-${p.day}`, minutos: Number(p.hour) * 60 + Number(p.minute) };
}

export function somarDias(dia, n) {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return `${ano}-${String(Math.floor(n / 31)).padStart(2, '0')}-${String((n % 31) + 1).padStart(2, '0')}`;
}

const FERIADOS = ['01-01', '01-25', '04-21', '05-01', '07-09', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25'];

export function ehFeriado(dia) {
  if (FERIADOS.includes(dia.slice(5))) return true;
  const p = pascoa(Number(dia.slice(0, 4)));
  return dia === somarDias(p, -2) || dia === somarDias(p, 60); // Sexta-feira Santa e Corpus Christi
}

/** 'util', 'sabado' ou 'domingo'. Feriado conta como domingo. */
const tipos = new Map(); // a mesma data é consultada milhares de vezes ao montar uma rota
export function tipoDoDia(dia) {
  if (!tipos.has(dia)) tipos.set(dia, calcularTipo(dia));
  return tipos.get(dia);
}
function calcularTipo(dia) {
  const semana = new Date(`${dia}T12:00:00Z`).getUTCDay();
  if (semana === 0 || ehFeriado(dia)) return 'domingo';
  return semana === 6 ? 'sabado' : 'util';
}

// Códigos da SPTrans: U = dia útil, S = sábado, D = domingo
const LETRA = { util: 'U', sabado: 'S', domingo: 'D' };
export const rodaNoDia = (servico, dia) => servico.includes(LETRA[tipoDoDia(dia)]);

/**
 * Próximas passagens pela tabela da SPTrans.
 * A tabela só dá o intervalo entre as saídas; a hora no ponto é uma conta em cima disso.
 */
export function programados(trajeto, metros, agora, quantos = 3) {
  const [, servico, duracao, total, intervalos] = trajeto;
  const ate = total ? (metros / total) * duracao : 0;
  const achados = [];
  for (let h = Math.floor((agora.minutos - ate) / 60) - 1; h <= Math.floor(agora.minutos / 60) + 3; h++) {
    const dia = somarDias(agora.dia, Math.floor(h / 24));
    const intervalo = intervalos[((h % 24) + 24) % 24];
    if (!intervalo || !rodaNoDia(servico, dia)) continue;
    for (let s = 0; s < 3600; s += intervalo) {
      const faltam = Math.round(h * 60 + s / 60 + ate - agora.minutos);
      if (faltam >= 0) achados.push(faltam);
      if (achados.length === quantos) return achados;
    }
  }
  return achados;
}

export function relogio(minutos) {
  const m = ((Math.round(minutos) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Diferença entre dois "HH:MM", passando da meia-noite se precisar. */
export function faltam(hora, agora) {
  const min = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const d = (min(hora) - min(agora) + 1440) % 1440;
  return d > 1380 ? 0 : d; // passou há pouco
}

const M_LAT = 110900, M_LON = 102050;
export const distancia = (a, b) => Math.hypot((a[0] - b[0]) * M_LAT, (a[1] - b[1]) * M_LON);
/** A pé, com 30% a mais que a linha reta por causa dos quarteirões. */
export const minutosAPe = metros => Math.max(1, Math.round((metros * 1.3) / 75));

export function lerDesenho(texto, escala = 1e5) {
  const pontos = [];
  let i = 0, lat = 0, lon = 0;
  const numero = () => {
    let r = 0, desloca = 0, b;
    do { b = texto.charCodeAt(i++) - 63; r |= (b & 31) << desloca; desloca += 5; } while (b >= 32);
    return r & 1 ? ~(r >> 1) : r >> 1;
  };
  while (i < texto.length) {
    lat += numero(); lon += numero();
    pontos.push([lat / escala, lon / escala]);
  }
  return pontos;
}

/** Quantos metros do trajeto o ônibus já andou. `limite` evita pegar um trecho depois do ponto. */
export function ondeEsta(desenho, posicao, limite = Infinity) {
  let andou = 0, melhor = null;
  for (let i = 1; i < desenho.length && andou <= limite; i++) {
    const a = desenho[i - 1], b = desenho[i];
    const dx = (b[1] - a[1]) * M_LON, dy = (b[0] - a[0]) * M_LAT;
    const px = (posicao[1] - a[1]) * M_LON, py = (posicao[0] - a[0]) * M_LAT;
    const tam = Math.hypot(dx, dy);
    const t = tam ? Math.min(1, Math.max(0, (px * dx + py * dy) / (tam * tam))) : 0;
    const fora = Math.hypot(px - t * dx, py - t * dy);
    // Empate (mesma rua duas vezes): fica com o trecho mais perto do ponto
    if (andou + t * tam <= limite + 50 && (!melhor || fora < melhor.fora + 15)) {
      melhor = { metros: andou + t * tam, fora: melhor ? Math.min(fora, melhor.fora) : fora };
    }
    andou += tam;
  }
  return melhor;
}

/**
 * Compara a velocidade que o ônibus precisa ter para cumprir a previsão
 * com a velocidade média programada da linha.
 */
export function transito(metros, minutos, trajeto) {
  const [, , duracao, total] = trajeto;
  if (!duracao || metros < 500 || minutos < 2) return null;
  const kmh = (metros / minutos) * 0.06;
  const razao = kmh / ((total / duracao) * 0.06);
  return { kmh: Math.round(kmh), nivel: razao < 0.55 ? 'pesado' : razao < 0.8 ? 'lento' : 'livre' };
}

/** Ônibus que parou de mandar o GPS é o famoso "ônibus fantasma". */
export function sinal(visto, agora = Date.now()) {
  const seg = Math.max(0, Math.round((agora - Date.parse(visto)) / 1000)) || 0;
  const min = Math.floor(seg / 60);
  return { seg, min, estado: min >= 10 ? 'perdido' : min >= 3 ? 'antigo' : 'bom' };
}

/** Dois ônibus colados: o de trás costuma vir com menos gente. */
export function comboio(onibus) {
  const [a, b] = onibus.filter(o => o.sinal.estado !== 'perdido');
  return a && b && b.min - a.min <= 2 ? b : null;
}

/** 'corre' se só dá tempo indo rápido, 'saia' se dá tempo saindo já. */
export function pressa(min, metros) {
  if (metros == null || metros < 60 || metros > 900) return null;
  const andando = (metros * 1.3) / 75, rapido = (metros * 1.3) / 140;
  if (min + 0.5 < rapido) return null;
  if (min < andando) return 'corre';
  return min - andando <= 2 ? 'saia' : null;
}

/** Pontos que faltam até a descida, contando ela. */
export function faltamPontos(metrosDosPontos, andou, descida) {
  return metrosDosPontos.filter(m => m > andou + 40 && m <= descida + 1).length;
}

const medidas = new WeakMap();
/** Metros acumulados em cada vértice do desenho. */
export function medir(desenho) {
  if (!medidas.has(desenho)) {
    const m = [0];
    for (let i = 1; i < desenho.length; i++) m.push(m[i - 1] + distancia(desenho[i - 1], desenho[i]));
    medidas.set(desenho, m);
  }
  return medidas.get(desenho);
}

/** Direção de a para b, em graus, com 0 no norte. */
export const rumo = (a, b) => ((Math.atan2((b[1] - a[1]) * M_LON, (b[0] - a[0]) * M_LAT) * 180) / Math.PI + 360) % 360;

/** Lugar e direção de quem andou tantos metros do desenho. */
export function noTrajeto(desenho, metros) {
  const m = medir(desenho);
  const alvo = Math.min(m.at(-1), Math.max(0, metros));
  let a = 0, z = m.length - 1;
  while (a + 1 < z) { const k = (a + z) >> 1; if (m[k] <= alvo) a = k; else z = k; }
  const p = desenho[a], q = desenho[z], t = m[z] > m[a] ? (alvo - m[a]) / (m[z] - m[a]) : 0;
  return { lugar: [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], rumo: rumo(p, q) };
}

/** Pedaço do desenho entre duas distâncias. */
export function fatiar(desenho, de, ate) {
  const m = medir(desenho);
  return [noTrajeto(desenho, de).lugar, ...desenho.filter((_, i) => m[i] > de && m[i] < ate), noTrajeto(desenho, ate).lugar];
}

/** Data, minutos do dia com fração de segundo, em São Paulo. */
export const instante = (data = new Date()) => { const a = agoraEmSP(data); return { dia: a.dia, minutos: a.minutos + (data.getTime() % 60000) / 60000 }; };

/**
 * Onde os ônibus deveriam estar agora, em metros, se tudo saísse na hora da tabela.
 * É uma previsão: serve para dar uma ideia, não é o GPS do ônibus.
 */
export function emViagem(trajeto, agora) {
  const [, servico, duracao, total, intervalos] = trajeto;
  if (!duracao) return [];
  const saida = [];
  for (let h = Math.floor((agora.minutos - duracao) / 60); h <= Math.floor(agora.minutos / 60); h++) {
    const intervalo = intervalos[((h % 24) + 24) % 24];
    if (!intervalo || !rodaNoDia(servico, somarDias(agora.dia, Math.floor(h / 24)))) continue;
    for (let s = 0; s < 3600; s += intervalo) {
      const foi = agora.minutos - h * 60 - s / 60;
      if (foi >= 0 && foi <= duracao) saida.push({ id: `${h}:${s}`, metros: (foi / duracao) * total });
    }
  }
  return saida.sort((x, y) => y.metros - x.metros);
}

const DIAS = { USD: 'todos os dias', U__: 'em dias úteis', US_: 'de segunda a sábado', U_D: 'dias úteis e domingos', _S_: 'aos sábados', __D: 'domingos e feriados', _SD: 'sábados, domingos e feriados' };
/** Horário em que a linha circula, pelas horas em que há saídas na tabela. */
export function circula([, servico, , , intervalos]) {
  const dias = DIAS[servico] ?? '', tem = h => !!intervalos[((h % 24) + 24) % 24];
  if (!intervalos.some(Boolean)) return '';
  if (intervalos.every(Boolean)) return `Circula 24 horas, ${dias}`;
  // O dia da linha começa depois da maior pausa: uma linha noturna vai de um dia para o outro
  let maior = -1, inicio = 0;
  for (let h = 0; h < 24; h++) if (tem(h) && !tem(h - 1)) { let p = 1; while (!tem(h - 1 - p)) p++; if (p > maior) { maior = p; inicio = h; } }
  let fim = inicio; for (let k = 0; k < 24; k++) if (tem(inicio + k)) fim = inicio + k;
  const furos = Array.from({ length: fim - inicio + 1 }, (_, k) => tem(inicio + k)).includes(false);
  return `Circula das ${relogio(inicio * 60)} às ${relogio((fim + 1) * 60)}, ${dias}${furos ? ', com pausas' : ''}`;
}
