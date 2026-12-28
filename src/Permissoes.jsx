import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { acompanhar, useLugar } from './lugar.js';
import { ajustes } from './ajustes.js';
import { pedirAviso, podeAvisar } from './fundo.js';
import { IconeMira, IconeSino } from './Icones.jsx';

/** Avisa quando a localização está desligada e pede os avisos uma vez. */
export default function Permissoes() {
  const { falta, lugar } = useLugar();
  const { pediuAviso } = ajustes.usar();
  const [depois, deixar] = useState(null);
  // Se desligar de novo mais tarde, avisa de novo
  useEffect(() => { if (lugar) deixar(null); }, [!lugar]);
  const gps = falta && depois !== falta;
  const aviso = !gps && lugar && !pediuAviso && podeAvisar() && Notification.permission === 'default';
  return (
    <AnimatePresence>
      {(gps || aviso) && (
        <motion.div key={gps ? 'gps' : 'aviso'} className="pedido" role="dialog" aria-modal={!!gps} aria-labelledby="pedido-nome" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }} transition={{ type: 'spring', stiffness: 380, damping: 32 }}>
            <span className="roda">{gps ? <IconeMira /> : <IconeSino />}</span>
            {gps ? (
              <>
                <h2 id="pedido-nome">{falta === 'gps' ? 'Ligue a localização' : 'Libere a localização'}</h2>
                <p>{falta === 'gps' ? 'O GPS do celular parece desligado. Puxe a barra de cima e toque em Localização.' : 'Ela está bloqueada para este site. Toque no ícone ao lado do endereço, abra Permissões e permita a Localização.'}</p>
                <button className="botao cheio" onClick={() => { acompanhar(); deixar(null); if (falta === 'permissao') location.reload(); }}>Já liguei</button>
                <button className="texto" onClick={() => deixar(falta)}>Usar sem localização</button>
              </>
            ) : (
              <>
                <h2 id="pedido-nome">Quer receber avisos?</h2>
                <p>Durante a viagem, a barra do celular mostra quantos pontos faltam e avisa a hora de descer.</p>
                <button className="botao cheio" onClick={pedirAviso}>Permitir avisos</button>
                <button className="texto" onClick={() => ajustes.mudar({ pediuAviso: true })}>Agora não</button>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
