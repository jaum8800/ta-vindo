import Fuse from 'fuse.js';
import { corrigir, normalizar } from './searchNormalizer.js';
import { distancia } from './tempo.js';

// Lugares de São Paulo que ficam dentro do aplicativo: faculdades, escolas, saúde, transporte e lazer.
// Dados do OpenStreetMap (ODbL). A busca funciona sem internet e responde na hora.
let base = null;
const VAZIAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'em', 'no', 'na', 'para', 'ir', 'sp']);
const TIPOS = { faculdade: 'Faculdade', escola: 'Escola', transporte: 'Transporte', saude: 'Saúde', lazer: 'Lazer' };

export function montar(pois) {
  const itens = pois.map(p => {
    const nome = normalizar(p.nome), sigla = normalizar(p.sigla);
    return { p, extenso: `${nome.extenso} ${sigla.extenso}`.trim(), curto: `${nome.sigla} ${sigla.sigla}`.trim(), bairro: corrigir(p.bairro ?? ''), siglas: new Set(p.sigla.split(', ').map(corrigir)) };
  });
  const fuse = new Fuse(itens, {
    keys: [{ name: 'curto', weight: 3 }, { name: 'extenso', weight: 2 }, { name: 'bairro', weight: 1 }],
    threshold: 0.3, ignoreLocation: true, includeScore: true, minMatchCharLength: 2, useExtendedSearch: true
  });
  return { itens, fuse };
}
/** Baixa a lista uma vez. Se falhar, tenta de novo na próxima pesquisa. */
export function carregarPois() {
  base ??= fetch('./dados/pois_sp.json').then(r => { if (!r.ok) throw new Error('Sem a lista de lugares'); return r.json(); }).then(montar);
  base.catch(() => { base = null; });
  return base;
}

const palavras = t => t.split(' ').filter((x, k, l) => x && (!VAZIAS.has(x) || l.length === 1));
// Palavra curta tem que bater certinho; nas maiores, aceita erro de digitação
const consulta = t => ({ $and: palavras(t).map(x => { const q = x.length <= 3 ? `'${x}` : x; return { $or: [{ curto: q }, { extenso: q }, { bairro: q }] }; }) });

// Palavras que muita gente troca entre si: "faculdade" ou "universidade", "campus" ou nada
const GENERICAS = new Set(['faculdade', 'universidade', 'campus', 'unidade', 'escola', 'colegio', 'estacao', 'metro', 'trem', 'cptm', 'hospital', 'centro', 'parque', 'terminal']);

/** Os 10 melhores lugares para o texto, com vantagem para os mais perto da pessoa. */
export function procurarPois({ fuse }, texto, perto = null, limite = 10) {
  const { sigla, extenso } = normalizar(texto), partes = palavras(sigla);
  if (sigla.length < 2 || !partes.length) return [];
  const achados = new Map();
  const juntar = t => { for (const { item, score } of fuse.search(consulta(t), { limit: 120 })) if (!(achados.get(item) <= score)) achados.set(item, score); };
  juntar(sigla);
  if (extenso !== sigla) juntar(extenso);
  const fortes = partes.filter(x => !GENERICAS.has(x));
  if (!achados.size && fortes.length && fortes.length < partes.length) juntar(fortes.join(' '));

  const notas = [...achados].map(([i, score]) => {
    const texto = ` ${i.curto} ${i.extenso} ${i.bairro}`;
    const inteiras = partes.filter(x => `${texto} `.includes(` ${x} `)).length / partes.length;
    const comeco = partes.filter(x => texto.includes(` ${x}`)).length / partes.length;
    const metros = perto ? distancia(perto, [i.p.lat, i.p.lng]) : 0;
    // Quanto menor, melhor. A distância desempata sem passar por cima do nome certo
    const valor = score - inteiras * 0.5 - comeco * 0.35 - (i.curto.startsWith(sigla) ? 0.2 : 0) - (i.siglas.has(sigla) ? 0.35 : 0) + Math.min(0.5, metros / 40000);
    return { p: i.p, valor, comeco };
  }).sort((a, b) => a.valor - b.valor);
  // Se algum lugar tem todas as palavras, os parecidos só atrapalham
  const completo = notas.some(n => n.comeco === 1);
  return notas.filter(n => !completo || n.comeco === 1).slice(0, limite).map(({ p }) => ({
    tipo: 'lugar', id: p.id, categoria: p.categoria, nome: p.nome, lugar: [p.lat, p.lng],
    detalhe: [p.sigla.split(', ').find(s => s.length > 2 && !corrigir(p.nome).includes(corrigir(s))), p.bairro || TIPOS[p.categoria]].filter(Boolean).join(', ')
  }));
}
