import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ajustes, MAPAS, tipoDeMapa } from './ajustes.js';
import { IconeCamadas } from './Icones.jsx';

const RUAS = <path d="M-4 40 62 14M22 -4 38 62" fill="none" stroke="#fff" strokeWidth="5" />;
const AMOSTRAS = {
  padrao: <><path fill="#e8edf3" d="M0 0h58v58H0z" /><path fill="#cfe8d3" d="M0 0h20l8 30L0 40z" />{RUAS}<path d="M40 58q-2-20 18-26v26z" fill="#b5d7f3" /></>,
  satelite: <><path fill="#3d5a3a" d="M0 0h58v58H0z" /><path fill="#6f7466" d="M26 0h32v26L32 34z" /><path fill="#a8764f" d="M31 5h8v7h-8zM43 4h9v8h-9zM34 16h9v7h-9zM47 15h8v7h-8zM8 44h9v8H8zM42 36h9v8h-9z" /><path fill="#27412a" d="M4 6h12v14H4zM6 24h12v8H6zM36 48h14v8H36z" /><g opacity=".6">{RUAS}</g></>,
  relevo: <><path fill="#e2ecc6" d="M0 0h58v58H0z" /><path fill="#ecd2a0" d="M0 58 20 18l12 16 10-12 16 24v12z" /><path fill="#b98a6c" d="M20 18 32 34l-4 24H14zM42 22l16 24v12H46z" /></>
};

/** Botão de camadas: troca o tipo do mapa sem sair dele. */
export default function Camadas() {
  const atual = tipoDeMapa(ajustes.usar());
  const [aberto, abrir] = useState(false);
  const caixa = useRef(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = e => { if (e.type === 'keydown' ? e.key === 'Escape' : !caixa.current?.contains(e.target)) abrir(false); };
    document.addEventListener('pointerdown', fora, true);
    document.addEventListener('keydown', fora);
    return () => { document.removeEventListener('pointerdown', fora, true); document.removeEventListener('keydown', fora); };
  }, [aberto]);
  return (
    <div className="camadas" ref={caixa}>
      <button className="redondo" onClick={() => abrir(!aberto)} aria-expanded={aberto} aria-label="Tipo de mapa"><IconeCamadas /></button>
      <AnimatePresence>
        {aberto && (
          <motion.div className="tipos" role="radiogroup" aria-label="Tipo de mapa" initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }} transition={{ duration: 0.16 }}>
            {Object.entries(MAPAS).map(([k, nome]) => (
              <button key={k} role="radio" aria-checked={atual === k} onClick={() => { ajustes.mudar({ mapa: k }); abrir(false); }}><svg viewBox="0 0 58 58" aria-hidden="true">{AMOSTRAS[k]}</svg>{nome}</button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
