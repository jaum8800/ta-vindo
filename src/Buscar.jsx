import { useDeferredValue, useState } from 'react';
import { buscar, parada, passamEm, useBase } from './dados.js';
import { minutosAPe } from './tempo.js';
import { Placa } from './Chegada.jsx';
import { IconeAPe, IconeBusca } from './Icones.jsx';

export function CartaoPonto({ i, metros }) {
  const b = useBase();
  const p = parada(b, i);
  const linhas = [...new Set(passamEm(b, i).map(x => x.linha))];
  return (
    <li>
      <a className="item" href={`#/ponto/${p.codigo}`}>
        <span className="nome"><b>{p.nome}</b><small>{p.referencia}</small></span>
        {metros !== undefined && <span className="ape"><IconeAPe />{minutosAPe(metros)} min</span>}
        <span className="placas">{linhas.slice(0, 5).map(l => <Placa key={l.numero} linha={l} />)}{linhas.length > 5 && <small>mais {linhas.length - 5}</small>}</span>
      </a>
    </li>
  );
}

let ultima = '';
export default function Buscar() {
  const b = useBase();
  const [frase, mudar] = useState(ultima);
  const r = buscar(b, useDeferredValue(frase));
  return (
    <div className="tela por-baixo">
      <header className="topo"><h1>Buscar</h1></header>
      {!r && <p className="dica">Por exemplo: 8000, Paulista ou Terminal Lapa.</p>}
      {r?.total === 0 && <p className="dica">Nada com “{frase}”. Tente só o número da linha ou o nome da rua.</p>}
      {r?.linhas.length > 0 && <><h2 className="grupo">Linhas</h2><ul className="lista">{r.linhas.map(l => (
        <li key={l.numero}><a className="item linha" href={`#/linha/${l.numero}/${l.sentidos[0] ? 0 : 1}`}><Placa linha={l} /><b>{l.nome}</b></a></li>
      ))}</ul></>}
      {r?.paradas.length > 0 && <><h2 className="grupo">Pontos</h2><ul className="lista">{r.paradas.map(i => <CartaoPonto key={i} i={i} />)}</ul></>}
      <div className="barra-baixo">
        <label className="campo"><IconeBusca />
          <input type="search" value={frase} onChange={e => mudar(ultima = e.target.value)} placeholder="Número da linha, rua ou terminal" aria-label="Buscar linha ou ponto" autoComplete="off" enterKeyHint="search" />
        </label>
      </div>
    </div>
  );
}
