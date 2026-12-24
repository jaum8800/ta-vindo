import { parada, useBase } from './dados.js';
import { alternar, usePontos } from './guardados.js';
import { chegadas, useAgora, useAoVivo } from './aovivo.js';
import { distancia, minutosAPe } from './tempo.js';
import { useLugar } from './lugar.js';
import Chegada, { Aviso } from './Chegada.jsx';
import Voltar from './Voltar.jsx';

export default function Ponto({ i }) {
  const b = useBase();
  const p = parada(b, i);
  const salvo = usePontos().find(x => x.codigo === p.codigo);
  const vivo = useAoVivo(`/ponto/${p.codigo}`);
  const { lugar } = useLugar();
  const lista = chegadas(b, i, vivo, useAgora());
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
          <a className="botao" href={`#/mapa?ponto=${p.codigo}`}>Ver no mapa</a>
          {metros && metros < 4000 && <span className="ape">{minutosAPe(metros)} min a pé</span>}
        </div>
      </header>
      <Aviso vivo={vivo} />
      <ul className="cartao chegadas" aria-busy={!!vivo.carregando}>
        {ordem.map(c => <Chegada key={c.linha.numero + c.sentido} c={c} codigo={p.codigo} vivo={vivo} minha={minha(c)} comEstrela />)}
      </ul>
      <p className="dica">Toque na estrela das linhas que você pega. Só elas aparecem na tela inicial.</p>
    </div>
  );
}
