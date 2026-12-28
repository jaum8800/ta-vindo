import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { tentar, useLugar } from './lugar.js';
import { ajustes, partida } from './ajustes.js';
import { pedirAviso, podeAvisar } from './fundo.js';
import { IconeMira, IconeSino } from './Icones.jsx';

const quem = navigator.userAgent;
const IPHONE = /iPhone|iPad|iPod/.test(quem);
// Link aberto dentro do Instagram, do Facebook e parecidos: ali a localização não funciona
const EMBUTIDO = /FBAN|FBAV|Instagram|; wv\)|Twitter|TikTok|musical_ly/i.test(quem);
const INSTALADO = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

const LIGAR = 'Confira se a Localização do celular está ligada.';
const PASSOS = EMBUTIDO
  ? ['Toque nos três pontinhos, no canto da tela.', `Escolha “Abrir no ${IPHONE ? 'Safari' : 'Chrome'}” ou “Abrir no navegador”.`, 'Lá, toque em Permitir localização.']
  : IPHONE
    ? ['Abra os Ajustes do iPhone, Privacidade e Segurança, Serviços de Localização.', 'Deixe ligado e, em Sites do Safari, escolha “Durante o uso”.', 'Volte aqui e toque em Tentar de novo.']
    : INSTALADO
      ? ['Segure o ícone do Tá Vindo e toque em Informações do app.', 'Abra Permissões, Localização, e escolha “Permitir durante o uso”.', LIGAR]
      : ['Toque no ícone à esquerda do endereço do site, em cima.', 'Abra Permissões e ligue a Localização.', LIGAR];
const NO_CELULAR = IPHONE ? PASSOS : ['Abra as Configurações do celular, Apps, e escolha o Chrome (ou o navegador que você usa).', 'Abra Permissões, Localização, e escolha “Permitir durante o uso”.', LIGAR];

const TELAS = {
  pedir: { titulo: 'Posso usar sua localização?', texto: 'Ela mostra os pontos perto de você e calcula o caminho. O aplicativo não guarda por onde você passa. Na próxima pergunta, toque em Permitir.', botao: 'Permitir localização' },
  permissao: { titulo: EMBUTIDO ? 'Abra no navegador' : 'A localização está bloqueada', texto: EMBUTIDO ? 'Este link abriu dentro de outro aplicativo, que não deixa usar a localização.' : 'O navegador não deixou o aplicativo usar. Para liberar:', passos: PASSOS, botao: 'Tentar de novo' },
  aparelho: { titulo: 'O celular não liberou a localização', texto: 'Aqui no site está permitido, mas falta liberar no celular:', passos: NO_CELULAR, botao: 'Tentar de novo' },
  demora: { titulo: 'Ainda não achei você', texto: `A permissão está certa, mas o celular não respondeu. ${LIGAR} Dentro de casa pode demorar mais.`, botao: 'Tentar de novo' }
};

/** Pede a localização com um toque, explica o que fazer se falhar e pede os avisos uma vez. */
export default function Permissoes() {
  const { falta, lugar } = useLugar(), saida = partida.usar();
  const { pediuAviso } = ajustes.usar();
  const [depois, deixar] = useState(null);
  // Se falhar de novo mais tarde, avisa de novo
  useEffect(() => { if (lugar) deixar(null); }, [!lugar]);
  const gps = falta && depois !== falta && !saida.lugar ? TELAS[EMBUTIDO && falta === 'aparelho' ? 'permissao' : falta] : null;
  const aviso = !gps && lugar && !pediuAviso && podeAvisar() && Notification.permission === 'default';
  return (
    <AnimatePresence>
      {(gps || aviso) && (
        <motion.div key={gps ? 'gps' : 'aviso'} className="pedido" role="dialog" aria-modal={!!gps} aria-labelledby="pedido-nome" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }} transition={{ type: 'spring', stiffness: 380, damping: 32 }}>
            <span className="roda">{gps ? <IconeMira /> : <IconeSino />}</span>
            {gps ? (
              <>
                <h2 id="pedido-nome">{gps.titulo}</h2>
                <p>{gps.texto}</p>
                {gps.passos && <ol>{gps.passos.map(p => <li key={p}><span>{p}</span></li>)}</ol>}
                <button className="botao cheio" onClick={() => { deixar(null); tentar(); }}>{gps.botao}</button>
                <a className="texto" href="#/partida" onClick={() => deixar(falta)}>Escrever de onde vou sair</a>
                <button className="texto" onClick={() => deixar(falta)}>Agora não</button>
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
