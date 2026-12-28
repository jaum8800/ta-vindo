import { useEffect, useSyncExternalStore } from 'react';
import { SERVIDOR } from './config.js';
import { caixa } from './guardar.js';

// Conta quantos aparelhos estão usando. O número é sorteado e muda todo dia.
const meu = caixa('ta-vindo:presenca', { dia: '', id: '' });
let gente = null;
const ouvintes = new Set();

function sorteio() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const h = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
async function avisar() {
  if (document.hidden) return;
  const dia = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  if (meu.ler().dia !== dia) meu.mudar({ dia, id: sorteio() });
  try {
    const r = await fetch(`${SERVIDOR}/presenca`, { method: 'POST', body: meu.ler().id });
    if (!r.ok) return;
    gente = await r.json();
    ouvintes.forEach(f => f());
  } catch { /* sem internet: conta na próxima */ }
}
export function marcarPresenca() {
  if (!SERVIDOR) return;
  avisar();
  const x = setInterval(avisar, 90000);
  const voltou = () => { if (!document.hidden) avisar(); };
  document.addEventListener('visibilitychange', voltou);
  return () => { clearInterval(x); document.removeEventListener('visibilitychange', voltou); };
}
const assinar = f => (ouvintes.add(f), () => ouvintes.delete(f));
export function usePresenca() {
  useEffect(() => { if (SERVIDOR) avisar(); }, []);
  return useSyncExternalStore(assinar, () => gente);
}
