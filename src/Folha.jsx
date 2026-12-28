import { useEffect, useRef, useState } from 'react';
import { animate, motion, useDragControls, useMotionValue } from 'motion/react';
import { mostrar } from './cena.js';

const mola = { type: 'spring', stiffness: 420, damping: 40, mass: 0.9 };

/** Camada por cima do mapa. Arrasta pela alça: baixo, meio ou até o topo. */
export default function Folha({ altura, mudar, chave, children }) {
  const caixa = useRef(null), dentro = useRef(null);
  const y = useMotionValue(typeof innerHeight === 'number' ? innerHeight : 800);
  const pegar = useDragControls();
  const [h, medir] = useState(0);
  const [parado, parar] = useState(altura);
  useEffect(() => {
    const o = new ResizeObserver(([e]) => medir(e.contentRect.height));
    o.observe(caixa.current);
    return () => o.disconnect();
  }, []);
  const alvos = { cheio: 0, meio: Math.round(h * 0.52), baixo: Math.max(0, h - 118) };
  useEffect(() => {
    if (!h) return;
    if (altura === 'cheio') parar(altura);
    const a = animate(y, alvos[altura], { ...mola, onComplete: () => parar(altura) });
    mostrar({ base: Math.min(h * 0.6, h - alvos[altura]) });
    return () => a.stop();
  }, [altura, h]);
  useEffect(() => { dentro.current?.scrollTo(0, 0); }, [chave]);

  const ordem = ['cheio', 'meio', 'baixo'];
  function soltar(_, i) {
    const fim = y.get() + i.velocity.y * 0.18;
    const novo = ordem.reduce((x, k) => (Math.abs(alvos[k] - fim) < Math.abs(alvos[x] - fim) ? k : x));
    if (novo === altura) animate(y, alvos[novo], mola); else mudar(novo);
  }
  return (
    <div className="palco" ref={caixa}>
      <motion.section className={`folha ${altura}`} style={{ y }} drag="y" dragControls={pegar} dragListener={false} dragConstraints={{ top: 0, bottom: alvos.baixo }} dragElastic={0.04} dragMomentum={false}
        onDragStart={() => parar('cheio')} onDragEnd={soltar}>
        <button className="alca-folha" aria-label={altura === 'cheio' ? 'Diminuir' : 'Aumentar'} onPointerDown={e => pegar.start(e)}
          onClick={() => { if (Math.abs(y.get() - alvos[altura]) < 4) mudar(altura === 'baixo' ? 'meio' : altura === 'meio' ? 'cheio' : 'meio'); }}><i /></button>
        <div className="miolo" ref={dentro} style={{ height: h ? h - alvos[parado] - 30 : '100%' }}>
          <motion.div key={chave} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>{children}</motion.div>
        </div>
      </motion.section>
    </div>
  );
}
