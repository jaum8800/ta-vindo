import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

const PARTES = ['./', './index.html', './arquivos/index.js', './arquivos/index.css', './arquivos/maplibre-gl-worker.mjs'];
const partes = v => v.split('.').map(Number);
export const maisNova = (a, b) => { const x = partes(a), y = partes(b); const k = x.findIndex((n, i) => n !== y[i]); return k >= 0 && x[k] > y[k]; };

/** Avisa quando existe versão nova. Confere ao abrir, ao voltar para o aplicativo e a cada 30 minutos. */
export default function Atualizar() {
  const [nova, achar] = useState(null);
  const [fase, mudar] = useState('');
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    let ultima = 0;
    const ver = async () => {
      if (document.hidden || Date.now() - ultima < 60000) return;
      ultima = Date.now();
      try {
        const r = await (await fetch('./versao.json', { cache: 'no-store' })).json();
        if (maisNova(r.versao, __VERSAO__) || (r.versao === __VERSAO__ && r.edicao > __EDICAO__)) achar(r);
      } catch { /* sem internet */ }
    };
    ver();
    const x = setInterval(ver, 30 * 60000);
    document.addEventListener('visibilitychange', ver);
    return () => { clearInterval(x); document.removeEventListener('visibilitychange', ver); };
  }, []);
  async function trocar() {
    mudar('baixando');
    try {
      // Busca tudo de novo na internet, sem usar a cópia antiga do navegador
      for (const r of await Promise.all(PARTES.map(u => fetch(u, { cache: 'reload' })))) if (!r.ok) throw new Error();
      location.reload();
    } catch { mudar('falhou'); }
  }
  return (
    <AnimatePresence>
      {nova && (
        <motion.section className="atualizar" role="status" initial={{ y: 160, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 160, opacity: 0 }} transition={{ type: 'spring', stiffness: 340, damping: 32 }}>
          <h2>{nova.versao === __VERSAO__ ? `Saíram correções da ${nova.versao}` : `Saiu a versão ${nova.versao}`}</h2>
          <ul>{nova.novidades?.map(n => <li key={n}>{n}</li>)}</ul>
          {fase === 'falhou' && <p className="aviso">Não consegui baixar. Confira a internet e tente de novo.</p>}
          <div className="dupla">
            <button className="botao cheio" disabled={fase === 'baixando'} onClick={trocar}>{fase === 'baixando' ? 'Atualizando' : 'Atualizar agora'}</button>
            <button className="botao" onClick={() => achar(null)}>Depois</button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
