import { useSyncExternalStore } from 'react';

/** Um valor guardado no aparelho e compartilhado entre as telas. */
export function caixa(chave, inicial) {
  const ouvintes = new Set();
  const ler = () => {
    try { const v = JSON.parse(localStorage.getItem(chave)); return v && typeof v === 'object' ? { ...inicial, ...v } : inicial; } catch { return inicial; }
  };
  let valor = ler();
  const avisar = () => ouvintes.forEach(f => f());
  addEventListener('storage', e => { if (e.key === chave) { valor = ler(); avisar(); } });
  const assinar = f => (ouvintes.add(f), () => ouvintes.delete(f));
  return {
    ler: () => valor,
    mudar(novo) {
      valor = { ...valor, ...novo };
      try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* sem espaço: vale até fechar */ }
      avisar();
    },
    usar: () => useSyncExternalStore(assinar, () => valor)
  };
}
