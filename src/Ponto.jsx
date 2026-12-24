import { Fragment } from 'react';
import { parada, useBase } from './dados.js';
import { alternar, usePontos } from './guardados.js';
import { chegadas, useAgora, useAoVivo } from './aovivo.js';
import { distancia, minutosAPe } from './tempo.js';
import { useLugar } from './lugar.js';
import Chegada, { Aviso } from './Chegada.jsx';
import { Alternativa, PlanoB } from './Ajudas.jsx';
import Voltar from './Voltar.jsx';

export default function Ponto({ i }) {
  const b = useBase();
  const p = parada(b, i);
  const salvo = usePontos().find(x => x.codigo === p.codigo);
  const vivo = useAoVivo(`/ponto/${p.codigo}`);
  const { lugar } = useLugar();
  const data = useAgora();
  const lista = chegadas(b, i, vivo, data);
  const minha = c => !!salvo?.linhas.includes(c.linha.numero);
  const metros = lugar && distancia(lugar, p.lugar);
  // As linhas marcadas sobem; dentro de cada grupo continua a ordem de chegada
  const ordem = [...lista.filter(minha), ...lista.filter(c => !minha(c))];
  return (
    <div className="tela">
      <Voltar />
      <header className="ponto-topo">
        <h1>{salvo?.apelido || p.nome}</h1>
        <p>{[salvo?.apelido && p.nome, p.referencia].filter(Boolean).join(' · ')}</p>
        <div className="acoes">
          <button className={`botao${salvo ? '' : ' cheio'}`} onClick={() => alternar(p.codigo)}>{salvo ? 'Tirar dos meus pontos' : 'Salvar ponto'}</button>
          <a className="botao" href={`#/?ponto=${p.codigo}`}>Ver no mapa</a>
          {metros && metros < 4000 && <span className="ape">{minutosAPe(metros)} min a pé</span>}
        </div>
      </header>
      <Aviso vivo={vivo} />
      <ul className="cartao chegadas" aria-busy={!!vivo.carregando}>
        {ordem.map(c => <Fragment key={c.linha.numero + c.sentido}><Chegada c={c} codigo={p.codigo} vivo={vivo} minha={minha(c)} lugarDoPonto={p.lugar} comEstrela />{minha(c) && <Alternativa i={i} c={c} lista={lista} />}</Fragment>)}
      </ul>
      <PlanoB i={i} lista={lista} data={data} />
      <p className="dica">Toque na estrela das linhas que você pega. Só elas aparecem em Meus pontos.</p>
    </div>
  );
}
