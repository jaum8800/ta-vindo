import { caixa } from './guardar.js';
import { CORES } from './cores.js';

export const ajustes = caixa('ta-vindo:ajustes', {
  tema: 'auto', cor: 'azul', sol: false, mapa: 'padrao', texto: false, cautelosa: false, trilhos: true, modo: 'onibus', fundo: true, pediuAviso: false, usarOnibus: true, usarTrem: true, usarMetro: true
});
export const lugares = caixa('ta-vindo:lugares', { casa: null, trabalho: null }); // { nome, lugar: [lat, lon] }
/** De onde a pessoa quer sair. Sem lugar escolhido, vale a localização do celular. Não fica para a próxima vez. */
export const SEM_PARTIDA = { nome: null, lugar: null };
export const partida = caixa('ta-vindo:partida', SEM_PARTIDA);
partida.mudar(SEM_PARTIDA);
export const recentes = caixa('ta-vindo:recentes', { lista: [] });

export const MAPAS = { padrao: 'Padrão', satelite: 'Satélite', relevo: 'Relevo' };
export const tipoDeMapa = ({ mapa } = ajustes.ler()) => (mapa in MAPAS ? mapa : 'padrao');
export const TEMAS = { auto: 'Automático', claro: 'Claro', escuro: 'Escuro', preto: 'Preto' };

const igual = (a, b) => a.tipo === b.tipo && a.nome === b.nome && a.detalhe === b.detalhe;
/** O último pesquisado fica em primeiro. */
export const lembrar = x => recentes.mudar({ lista: [x, ...recentes.ler().lista.filter(y => !igual(x, y))].slice(0, 12) });

export const corAtual = ({ cor } = ajustes.ler()) => CORES[cor] ?? CORES.azul;
export function aplicar(a = ajustes.ler()) {
  const r = document.documentElement, c = corAtual(a);
  r.dataset.tema = a.sol ? 'claro' : a.tema;
  r.classList.toggle('sol', a.sol);
  r.style.setProperty('--pastel', c.pastel);
  r.style.setProperty('--forte', c.forte);
  r.style.setProperty('--voce', c.voce);
}
const escuroDoSistema = matchMedia('(prefers-color-scheme: dark)');
export const estaEscuro = ({ tema, sol } = ajustes.ler()) => !sol && (tema === 'escuro' || tema === 'preto' || (tema === 'auto' && escuroDoSistema.matches));
export const aoMudarSistema = f => { escuroDoSistema.addEventListener('change', f); return () => escuroDoSistema.removeEventListener('change', f); };

/** Internet ruim ou economia de dados ligada. O iPhone não informa isso. */
export const redeFraca = () => {
  const c = navigator.connection;
  return !!c && (c.saveData || ['slow-2g', '2g'].includes(c.effectiveType));
};
