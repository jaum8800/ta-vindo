import { useEffect, useMemo } from 'react';
import { parada, perto, useBase } from './dados.js';
import { useLugar } from './lugar.js';
import { partida, SEM_PARTIDA } from './ajustes.js';
import { enquadrar, useCena } from './cena.js';
import { usePontos } from './guardados.js';
import { chegadas, useAgora, useAoVivo } from './aovivo.js';
import { minutosAPe } from './tempo.js';
import Chegada, { Aviso } from './Chegada.jsx';
import { PlanoB } from './Ajudas.jsx';

function PontoPerto({ i, metros, data }) {
  const b = useBase(), p = parada(b, i);
  const vivo = useAoVivo(`/ponto/${p.codigo}`);
  const lista = chegadas(b, i, vivo, data);
  return (
    <section className="cartao">
      <a className="cabeca" href={`#/ponto/${p.codigo}`}><h2>{p.nome}</h2>{metros !== undefined && <p>{minutosAPe(metros)} min a pé</p>}</a>
      <ul>{lista.slice(0, 3).map(c => <Chegada key={c.linha.numero + c.sentido} c={c} codigo={p.codigo} vivo={vivo} lugarDoPonto={p.lugar} />)}</ul>
      <PlanoB i={i} lista={lista} data={data} />
    </section>
  );
}
/** Tela inicial: só os dois pontos mais perto. */
export default function Perto() {
  const b = useBase(), data = useAgora(), salvos = usePontos();
  const { lugar: aqui, buscando } = useLugar(), saida = partida.usar();
  const lugar = saida.lugar ?? aqui;
  useCena({ marcas: saida.lugar ? [{ lugar: saida.lugar, partes: [{ texto: saida.nome }] }] : [] }, [saida.lugar]);
  useEffect(() => { if (saida.lugar) enquadrar([saida.lugar]); }, [saida.lugar]);
  const vivo = useAoVivo(null);
  const chave = lugar?.map(x => x.toFixed(4)).join();
  const pertinho = useMemo(() => (chave ? perto(b, chave.split(',').map(Number), 2) : []), [b, chave]);
  const mostrar = pertinho.length ? pertinho : salvos.filter(s => b.porCodigo.has(s.codigo)).slice(0, 2).map(s => ({ i: b.porCodigo.get(s.codigo) }));
  return (
    <div className="tela">
      <div className="entre"><h1>{pertinho.length || !mostrar.length ? `Perto de ${saida.nome ?? 'você'}` : 'Meus pontos'}</h1>{mostrar.length > 0 && <Aviso vivo={{ desligado: vivo.desligado }} />}</div>
      {saida.lugar && <button className="texto" onClick={() => partida.mudar(SEM_PARTIDA)}>Voltar para onde estou</button>}
      {buscando && !lugar && <p className="dica" role="status">Procurando onde você está.</p>}
      {lugar && !pertinho.length && <p className="aviso">Nenhum ponto a menos de 1,5 km. O aplicativo mostra os ônibus municipais da cidade de São Paulo.</p>}
      {!lugar && !mostrar.length && <div className="aviso"><p>Toque em um ponto no mapa, ou escreva um lugar para ver os ônibus de lá.</p><a className="botao cheio" href="#/partida">Escrever um lugar</a></div>}
      {mostrar.map(x => <PontoPerto key={x.i} i={x.i} metros={x.metros} data={data} />)}
    </div>
  );
}
