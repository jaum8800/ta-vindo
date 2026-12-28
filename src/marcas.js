import { parada } from './dados.js';
import { distancia } from './tempo.js';

/** Tempo de cada caminhada, escrito no meio dela. `caminhos`: [{ desenho, segundos }] */
export function marcasAPe(caminhos) {
  return caminhos.filter(c => c && c.segundos > 45).map(c => ({ aPe: true, abaixo: true, lugar: c.desenho[Math.floor(c.desenho.length / 2)], partes: [{ texto: `${Math.max(1, Math.round(c.segundos / 60))} min a pé` }] }));
}

/** Etiquetas no mapa: onde subir, onde descer e onde trocar de ônibus. */
export function marcasDaViagem(b, trechos, cores) {
  const marcas = [], varios = trechos.length > 1;
  trechos.forEach((t, k) => {
    const sobe = parada(b, t.sobe), desce = parada(b, t.desce), seguinte = trechos[k + 1];
    const nome = `${varios ? `${k + 1}º ` : ''}${t.linha.letreiro ?? t.linha.numero}`;
    const antes = k > 0 ? parada(b, trechos[k - 1].desce).lugar : null;
    const mesmo = antes && distancia(antes, sobe.lugar) < 25;
    if (mesmo) marcas.push({ trecho: k, sobe: true, lugar: sobe.lugar, troca: true, partes: [{ texto: 'Desça e pegue' }, { texto: nome, cor: cores[k] }] });
    else marcas.push({ trecho: k, sobe: true, lugar: sobe.lugar, partes: [{ texto: 'Suba' }, { texto: nome, cor: cores[k] }] });
    const ficaAqui = seguinte && distancia(desce.lugar, parada(b, seguinte.sobe).lugar) < 25;
    if (!ficaAqui) marcas.push({ trecho: k, lugar: desce.lugar, abaixo: true, troca: !!seguinte, partes: [{ texto: seguinte ? 'Desça para trocar' : 'Desça' }] });
  });
  return marcas;
}
