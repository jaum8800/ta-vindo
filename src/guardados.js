import { useSyncExternalStore } from 'react';

// Pontos salvos, na ordem que a pessoa escolheu. Ficam só no aparelho.
const CHAVE = 'ta-vindo:pontos';
const ouvintes = new Set();
let lista = ler();

function ler() {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE));
    return Array.isArray(v) ? v.filter(p => Number.isInteger(p?.codigo)).map(p => ({ codigo: p.codigo, apelido: String(p.apelido ?? ''), linhas: Array.isArray(p.linhas) ? p.linhas : [] })) : [];
  } catch { return []; }
}

function mudar(nova) {
  lista = nova;
  try { localStorage.setItem(CHAVE, JSON.stringify(lista)); } catch { /* aba anônima sem espaço: vale até fechar */ }
  ouvintes.forEach(f => f());
}
window.addEventListener('storage', e => { if (e.key === CHAVE) { lista = ler(); ouvintes.forEach(f => f()); } });

const assinar = f => (ouvintes.add(f), () => ouvintes.delete(f));
export const usePontos = () => useSyncExternalStore(assinar, () => lista);

export const ordenar = mudar;
export function alternar(codigo) {
  mudar(lista.some(p => p.codigo === codigo) ? lista.filter(p => p.codigo !== codigo) : [...lista, { codigo, apelido: '', linhas: [] }]);
}
export const apelidar = (codigo, apelido) => mudar(lista.map(p => (p.codigo === codigo ? { ...p, apelido } : p)));
export function mover(codigo, passo) {
  const de = lista.findIndex(p => p.codigo === codigo), para = de + passo;
  if (para < 0 || para >= lista.length) return;
  const nova = [...lista];
  nova.splice(para, 0, nova.splice(de, 1)[0]);
  mudar(nova);
}
/** Marca uma linha como "minha" no ponto. Salva o ponto junto, se ainda não estiver salvo. */
export function marcarLinha(codigo, numero) {
  const atual = lista.find(p => p.codigo === codigo) ?? { codigo, apelido: '', linhas: [] };
  const linhas = atual.linhas.includes(numero) ? atual.linhas.filter(n => n !== numero) : [...atual.linhas, numero];
  mudar(lista.includes(atual) ? lista.map(p => (p === atual ? { ...p, linhas } : p)) : [...lista, { ...atual, linhas }]);
}
