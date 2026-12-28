import { useEffect, useState } from 'react';
import { enderecoDe } from './servicos.js';
import { ajustes, partida } from './ajustes.js';
import { enquadrar, useCena } from './cena.js';
import { ligacao } from './ligacao.js';
import { useLugar } from './lugar.js';
import Situacao from './Situacao.jsx';
import { situacaoDa, useSituacao } from './situacao.js';
import { useAgora } from './aovivo.js';
import { parada, passamEm, useBase } from './dados.js';
import { agoraEmSP, circula, distancia, programados, relogio } from './tempo.js';
import { metrosOuKm, Placa } from './Chegada.jsx';
import { IconeFechar } from './Icones.jsx';

/** O lugar que a pessoa tocou no mapa: mostra o endereço e pergunta se ela quer ir. */
/** Trem e metrô que passam na estação, com o próximo de cada sentido. */
function Partidas({ aqui }) {
  const situacao = useSituacao();
  const b = useBase(), agora = agoraEmSP(useAgora());
  const lista = [];
  for (let i = b.p.trilhos; i < b.p.codigo.length; i++) {
    if (distancia(aqui, parada(b, i).lugar) > 250) continue;
    for (const { linha, sentido, metros } of passamEm(b, i)) lista.push({ linha, sentido, min: programados(linha.sentidos[sentido], metros, agora, 1)[0] });
  }
  if (!lista.length) return null;
  const avisos = [...new Set(lista.map(x => situacaoDa(situacao, x.linha)))].filter(Boolean);
  return (
    <>{avisos.map(s => <Situacao key={s.numero} s={{ ...s, status: `Linha ${s.numero}: ${s.status}` }} />)}<ul className="partidas">{lista.map(({ linha, sentido, min }) => (
      <li key={linha.numero + sentido}><a href={`#/linha/${linha.numero}/${sentido}`}><Placa linha={linha} /><span>{linha.sentidos[sentido][0]}<small>{linha.nome}. {circula(linha.sentidos[sentido])}</small></span><b>{min === undefined ? 'Fechada' : min < 60 ? `${Math.max(1, min)} min` : relogio(agora.minutos + min)}</b></a></li>
    ))}<li className="credito">Pelo intervalo da tabela, sem tempo real.</li></ul></>
  );
}

export default function Aqui({ lugar: aqui, rua, dado }) {
  const { lugar } = useLugar(), { cor } = ajustes.usar();
  const [achado, guardar] = useState(dado);
  const [recado, avisar] = useState('');
  useEffect(() => {
    if (dado) return;
    const corte = new AbortController();
    enderecoDe(aqui, rua, corte.signal).then(e => guardar(e ?? {}), () => { if (!corte.signal.aborted) guardar({}); });
    return () => corte.abort();
  }, []);
  const nome = achado?.nome ?? rua ?? (achado ? 'Lugar no mapa' : 'Procurando o endereço');
  useCena({ destino: { nome, lugar: aqui } }, [cor]);
  useEffect(() => { enquadrar([aqui], dado ? 16.5 : undefined); }, []);
  const curto = nome.replace(/, perto do .*/, '');
  async function mandar() {
    const url = `${location.origin}${location.pathname}${ligacao(curto, aqui)}`;
    try { if (navigator.share) await navigator.share({ text: nome, url }); else { await navigator.clipboard.writeText(url); avisar('Link copiado'); } } catch { /* fechou a janela */ }
  }
  return (
    <div className="tela">
      <header className="lugar-topo">
        <div><h1>{nome}</h1><p>{achado ? achado.detalhe || (dado ? '' : `${aqui[0].toFixed(5)}, ${aqui[1].toFixed(5)}`) : 'Um instante'}{lugar && `${achado && !achado.detalhe && dado ? '' : '. '}A ${metrosOuKm(distancia(lugar, aqui))} de você, em linha reta`}</p></div>
        <a href="#/" className="redondo" aria-label="Fechar"><IconeFechar /></a>
      </header>
      {nome.startsWith('Estação ') && <Partidas aqui={aqui} />}
      <p className="aqui-pergunta">Quer ir até aqui?</p>
      <div className="dupla">
        <a className="botao cheio" href={ligacao(curto === 'Procurando o endereço' ? 'Lugar no mapa' : curto, aqui, dado ? undefined : 'rapido')}>Sim, ver o caminho</a>
        <a className="botao" href="#/">Não</a>
      </div>
      <div className="acoes miudas"><button className="texto" onClick={() => { partida.mudar({ nome: curto === 'Procurando o endereço' ? 'Lugar no mapa' : curto, lugar: aqui }); location.hash = '/pesquisa'; }}>Sair daqui</button><button className="texto" onClick={mandar}>Compartilhar este lugar</button>{recado && <small role="status">{recado}</small>}</div>
    </div>
  );
}
