import { distancia, lerDesenho } from './tempo.js';

// Serviços públicos feitos com dados do OpenStreetMap. São gratuitos e de uso moderado.
const LUGARES = 'https://photon.komoot.io/api/';
const AQUI = 'https://photon.komoot.io/reverse';
const MAIS = 'https://nominatim.openstreetmap.org/search';
const CEP = 'https://viacep.com.br/ws/';
const CAMINHOS = 'https://valhalla1.openstreetmap.de/route';
const REGIAO = '-47.3,-24.1,-45.8,-23.1'; // Grande São Paulo

async function pedir(url, sinal, espera = 9000) {
  const corte = AbortSignal.any ? AbortSignal.any([AbortSignal.timeout(espera), ...(sinal ? [sinal] : [])]) : sinal;
  const r = await fetch(url, { signal: corte });
  if (!r.ok) throw new Error(`Resposta ${r.status}`);
  return r.json();
}

const TIPOS = { house: 'Endereço', street: 'Rua', district: 'Bairro', locality: 'Bairro', city: 'Cidade' };
export function lerLugares({ features = [] }) {
  const vistos = new Set();
  return features.flatMap(({ properties: p, geometry }) => {
    const rua = p.street && `${p.street}${p.housenumber ? `, ${p.housenumber}` : ''}`;
    const nome = p.name || rua;
    if (!nome) return [];
    const detalhe = [p.name && rua !== nome && rua, p.district !== nome && p.district, p.city !== nome && p.city, p.state === 'São Paulo' ? 'SP' : p.state].filter(Boolean).join(', ');
    const chave = `${nome}|${detalhe}`;
    if (vistos.has(chave)) return [];
    vistos.add(chave);
    return [{ tipo: 'lugar', nome, detalhe: detalhe || TIPOS[p.type] || '', lugar: [geometry.coordinates[1], geometry.coordinates[0]] }];
  });
}

/** Endereço de um toque no mapa. `rua` é o nome que o próprio mapa mostra ali. */
export function lerEndereco({ features = [] }, rua) {
  const achados = features.map(f => f.properties), nomeDe = p => p.street || (p.type === 'street' ? p.name : '');
  const p = achados.find(x => rua && nomeDe(x) === rua) ?? achados.find(nomeDe) ?? achados[0];
  if (!p) return rua ? { nome: rua, detalhe: '' } : null;
  const mesma = !rua || nomeDe(p) === rua;
  const nome = rua || nomeDe(p) || p.name;
  const bairro = p.district || p.locality;
  return {
    nome: mesma && p.housenumber && p.street ? `${nome}, perto do ${p.housenumber}` : nome,
    detalhe: [bairro !== nome && bairro, p.city !== nome && p.city].filter(Boolean).join(', ')
  };
}
export async function enderecoDe([lat, lon], rua, sinal) {
  return lerEndereco(await pedir(`${AQUI}?${new URLSearchParams({ lat: lat.toFixed(5), lon: lon.toFixed(5), limit: '5', radius: '0.2' })}`, sinal), rua);
}
/** Aceita coordenadas coladas, como -23.418472,-46.748530. */
export function lerCoordenadas(texto) {
  const m = texto.trim().match(/^(-?\d{1,2}\.\d{3,})[\s,;]+(-?\d{1,3}\.\d{3,})$/);
  return m && Math.abs(m[1]) <= 90 && Math.abs(m[2]) <= 180 ? [Number(m[1]), Number(m[2])] : null;
}

// O mapa guarda muitos lugares pelo nome completo. "Etec Jaraguá" lá é "Escola Técnica Estadual Jaraguá"
const SIGLAS = {
  etec: 'escola técnica estadual', fatec: 'faculdade de tecnologia', ee: 'escola estadual', emef: 'escola municipal de ensino fundamental',
  emei: 'escola municipal de educação infantil', cei: 'centro de educação infantil', ceu: 'centro educacional unificado',
  ubs: 'unidade básica de saúde', upa: 'unidade de pronto atendimento', ama: 'assistência médica ambulatorial', ps: 'pronto socorro',
  hosp: 'hospital', av: 'avenida', r: 'rua', estr: 'estrada', pca: 'praça', pça: 'praça', jd: 'jardim', vl: 'vila', pq: 'parque', term: 'terminal', shop: 'shopping'
};
export function porExtenso(texto) {
  const novo = texto.split(/\s+/).map(p => SIGLAS[p.toLowerCase().replace(/\.$/, '')] ?? p).join(' ');
  return novo === texto ? null : novo;
}
async function noMapa(texto, perto, sinal) {
  const q = new URLSearchParams({ q: texto, limit: '8', bbox: REGIAO });
  if (perto) { q.set('lat', perto[0].toFixed(3)); q.set('lon', perto[1].toFixed(3)); }
  const url = `${LUGARES}?${q}`;
  // Internet de celular falha às vezes: tenta mais uma vez antes de desistir
  try { return await pedir(url, sinal, 6000); } catch (e) { if (sinal?.aborted) throw e; return pedir(url, sinal, 9000); }
}
/** Segunda busca, em outro serviço. Só quando a pessoa pede, porque ele não aceita busca a cada letra. */
export async function procurarMais(frase, sinal) {
  const [oeste, sul, leste, norte] = REGIAO.split(',');
  const r = await pedir(`${MAIS}?${new URLSearchParams({ q: porExtenso(frase.trim()) ?? frase.trim(), format: 'jsonv2', limit: '8', addressdetails: '1', countrycodes: 'br', 'accept-language': 'pt-BR', viewbox: [oeste, norte, leste, sul].join(), bounded: '1' })}`, sinal, 12000);
  return r.map(x => {
    const a = x.address ?? {}, rua = a.road && `${a.road}${a.house_number ? `, ${a.house_number}` : ''}`, nome = x.name || rua || x.display_name.split(',')[0];
    return { tipo: 'lugar', nome, detalhe: [rua !== nome && a.road !== nome && rua, a.suburb, a.city ?? a.town].filter(Boolean).join(', '), lugar: [Number(x.lat), Number(x.lon)] };
  });
}

/** Procura por nome, rua com número, bairro, comércio ou CEP. */
export async function procurar(frase, perto, sinal) {
  let texto = frase.trim(), extra = '';
  const ponto = lerCoordenadas(texto);
  if (ponto) {
    const e = await enderecoDe(ponto, null, sinal);
    return [{ tipo: 'lugar', nome: e?.nome ?? 'Lugar no mapa', detalhe: e?.detalhe || texto, lugar: ponto }];
  }
  const cep = texto.match(/^(\d{5})-?(\d{3})(?:[\s,]+(\d+))?$/);
  if (cep) {
    const e = await pedir(`${CEP}${cep[1]}${cep[2]}/json/`, sinal);
    if (e.erro) return [];
    texto = [e.logradouro && `${e.logradouro}${cep[3] ? ` ${cep[3]}` : ''}`, e.bairro, e.localidade].filter(Boolean).join(', ');
    extra = `CEP ${cep[1]}-${cep[2]}`;
  }
  // Procura pelo nome completo e também do jeito que a pessoa escreveu
  const respostas = await Promise.allSettled([porExtenso(texto), texto].filter(Boolean).map(t => noMapa(t, perto, sinal)));
  const boas = respostas.filter(r => r.status === 'fulfilled');
  if (!boas.length) throw respostas[0].reason;
  const achados = lerLugares({ features: boas.flatMap(r => r.value.features ?? []) }).slice(0, 10);
  return extra ? achados.slice(0, 3).map(x => ({ ...x, detalhe: `${extra}, ${x.detalhe}` })) : achados;
}

const COMO = { pe: 'pedestrian', carro: 'auto', moto: 'motorcycle' };
const guardados = new Map();
export function lerCaminho(r) {
  const passos = [], desenho = [];
  let metros = 0, segundos = 0;
  for (const perna of r.trip.legs) {
    desenho.push(...lerDesenho(perna.shape, 1e6));
    for (const m of perna.maneuvers) {
      passos.push({ texto: m.instruction, tipo: m.type, em: metros });
      metros += m.length * 1000;
    }
    segundos += perna.summary.time;
  }
  return { desenho, passos, metros: Math.round(metros), segundos: Math.round(segundos) };
}

/** Caminho pela rua, com as curvas em português. `modo`: pe, carro ou moto. */
export function tracar(modo, de, para) {
  const chave = [modo, ...de, ...para].map(x => (typeof x === 'number' ? x.toFixed(4) : x)).join();
  if (!guardados.has(chave)) {
    const pedido = pedir(`${CAMINHOS}?json=${encodeURIComponent(JSON.stringify({
      locations: [de, para].map(([lat, lon]) => ({ lat, lon })), costing: COMO[modo], language: 'pt-BR', units: 'kilometers'
    }))}`, null, 12000).then(lerCaminho);
    pedido.catch(() => guardados.delete(chave));
    guardados.set(chave, pedido);
  }
  return guardados.get(chave);
}

let fila = Promise.resolve();
/** Caminhada pela rua. Um pedido por vez, com folga, porque o serviço é público. */
export function caminhar(de, para) {
  const feito = fila.then(() => tracar('pe', de, para)).catch(() => emLinhaReta(de, para));
  const chave = ['pe', ...de, ...para].map(x => (typeof x === 'number' ? x.toFixed(4) : x)).join();
  if (!guardados.has(chave)) fila = feito.then(() => new Promise(r => setTimeout(r, 1050)));
  return feito;
}

/** Sem internet: linha reta e tempo aproximado, só para quem vai a pé. */
export function emLinhaReta(de, para) {
  const metros = Math.round(distancia(de, para) * 1.3);
  return { desenho: [de, para], passos: [{ texto: 'Siga na direção da linha', tipo: 0, em: 0 }], metros, segundos: Math.round((metros / 75) * 60), reta: true };
}
