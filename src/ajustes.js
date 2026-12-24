import { caixa } from './guardar.js';

export const ajustes = caixa('ta-vindo:ajustes', { tema: 'auto', sol: false, mapa: 'leve', texto: false, cautela: true });
export const lugares = caixa('ta-vindo:lugares', { casa: null, trabalho: null }); // { nome, lugar: [lat, lon] }

export const MAPAS = { leve: 'Leve', ruas: 'Ruas', cinza: 'Cinza' };
export const TEMAS = { auto: 'Automático', claro: 'Claro', escuro: 'Escuro', preto: 'Preto total' };

export function aplicar({ tema, sol } = ajustes.ler()) {
  const r = document.documentElement;
  r.dataset.tema = sol ? 'claro' : tema;
  r.classList.toggle('sol', sol);
}

/** Internet ruim ou economia de dados ligada. O iPhone não informa isso. */
export const redeFraca = () => {
  const c = navigator.connection;
  return !!c && (c.saveData || ['slow-2g', '2g'].includes(c.effectiveType));
};
