import { useEffect, useState } from 'react';
import { enderecoDe } from './servicos.js';
import { ajustes, partida } from './ajustes.js';
import { enquadrar, useCena } from './cena.js';
import { ligacao } from './ligacao.js';
import { useLugar } from './lugar.js';
import { distancia } from './tempo.js';
import { metrosOuKm } from './Chegada.jsx';
import { IconeFechar } from './Icones.jsx';

/** O lugar que a pessoa tocou no mapa: mostra o endereço e pergunta se ela quer ir. */
export default function Aqui({ lugar: aqui, rua }) {
  const { lugar } = useLugar(), { cor } = ajustes.usar();
  const [achado, guardar] = useState(null);
  const [recado, avisar] = useState('');
  useEffect(() => {
    const corte = new AbortController();
    enderecoDe(aqui, rua, corte.signal).then(e => guardar(e ?? {}), () => { if (!corte.signal.aborted) guardar({}); });
    return () => corte.abort();
  }, []);
  const nome = achado?.nome ?? rua ?? (achado ? 'Lugar no mapa' : 'Procurando o endereço');
  useCena({ destino: { nome, lugar: aqui } }, [cor]);
  useEffect(() => { enquadrar([aqui]); }, []);
  const curto = nome.replace(/, perto do .*/, '');
  async function mandar() {
    const url = `${location.origin}${location.pathname}${ligacao(curto, aqui)}`;
    try { if (navigator.share) await navigator.share({ text: nome, url }); else { await navigator.clipboard.writeText(url); avisar('Link copiado'); } } catch { /* fechou a janela */ }
  }
  return (
    <div className="tela">
      <header className="lugar-topo">
        <div><h1>{nome}</h1><p>{achado ? achado.detalhe || `${aqui[0].toFixed(5)}, ${aqui[1].toFixed(5)}` : 'Um instante'}{lugar && `. A ${metrosOuKm(distancia(lugar, aqui))} de você, em linha reta`}</p></div>
        <a href="#/" className="redondo" aria-label="Fechar"><IconeFechar /></a>
      </header>
      <p className="aqui-pergunta">Quer ir até aqui?</p>
      <div className="dupla">
        <a className="botao cheio" href={ligacao(curto === 'Procurando o endereço' ? 'Lugar no mapa' : curto, aqui, 'rapido')}>Sim, ver o caminho</a>
        <a className="botao" href="#/">Não</a>
      </div>
      <div className="acoes miudas"><button className="texto" onClick={() => { partida.mudar({ nome: curto === 'Procurando o endereço' ? 'Lugar no mapa' : curto, lugar: aqui }); location.hash = '/pesquisa'; }}>Sair daqui</button><button className="texto" onClick={mandar}>Compartilhar este lugar</button>{recado && <small role="status">{recado}</small>}</div>
    </div>
  );
}
