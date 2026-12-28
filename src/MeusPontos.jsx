import { Fragment, useState } from 'react';
import { Reorder, useDragControls } from 'motion/react';
import { parada, useBase } from './dados.js';
import { alternar, apelidar, mover, ordenar, usePontos } from './guardados.js';
import { chegadas, useAgora, useAoVivo } from './aovivo.js';
import Chegada, { Aviso } from './Chegada.jsx';
import { Alternativa } from './Ajudas.jsx';
import { IconeBaixo, IconeCima, IconeLixo, IconePegar } from './Icones.jsx';

function Salvo({ salvo, agora }) {
  const b = useBase();
  const i = b.porCodigo.get(salvo.codigo);
  const p = parada(b, i);
  const vivo = useAoVivo(`/ponto/${salvo.codigo}`);
  const todas = chegadas(b, i, vivo, agora);
  const minhas = salvo.linhas.length ? todas.filter(c => salvo.linhas.includes(c.linha.numero)) : todas;
  const mostrar = minhas.slice(0, salvo.linhas.length ? 6 : 3);
  return (
    <section className="cartao">
      <a className="cabeca" href={`#/ponto/${salvo.codigo}`}>
        <h2>{salvo.apelido || p.nome}</h2>
        <p>{salvo.apelido ? p.nome : p.referencia}</p>
      </a>
      <ul aria-busy={!!vivo.carregando}>{mostrar.map(c => <Fragment key={c.linha.numero + c.sentido}><Chegada c={c} codigo={salvo.codigo} vivo={vivo} lugarDoPonto={p.lugar} />{salvo.linhas.length > 0 && <Alternativa i={i} c={c} lista={todas} />}</Fragment>)}</ul>
      {todas.length > mostrar.length && <a className="mais" href={`#/ponto/${salvo.codigo}`}>Ver as {todas.length} linhas</a>}
      {vivo.erro && <Aviso vivo={vivo} />}
    </section>
  );
}

function Arrumar({ salvo, n, total }) {
  const b = useBase();
  const p = parada(b, b.porCodigo.get(salvo.codigo));
  const pegar = useDragControls();
  const nome = salvo.apelido || p.nome;
  return (
    <Reorder.Item value={salvo} className="arrumar" dragListener={false} dragControls={pegar} whileDrag={{ scale: 1.03, zIndex: 2 }}>
      <span className="alca" onPointerDown={e => pegar.start(e)}><IconePegar /></span>
      <label><input value={salvo.apelido} placeholder="Dar apelido" maxLength={30} onChange={e => apelidar(salvo.codigo, e.target.value)} aria-label={`Apelido de ${p.nome}`} /><small>{p.nome}</small></label>
      <button aria-label={`Subir ${nome}`} disabled={n === 0} onClick={() => mover(salvo.codigo, -1)}><IconeCima /></button>
      <button aria-label={`Descer ${nome}`} disabled={n === total - 1} onClick={() => mover(salvo.codigo, 1)}><IconeBaixo /></button>
      <button aria-label={`Tirar ${nome}`} onClick={() => alternar(salvo.codigo)}><IconeLixo /></button>
    </Reorder.Item>
  );
}

export default function MeusPontos() {
  const b = useBase();
  const pontos = usePontos();
  const agora = useAgora();
  const [arrumando, arrumar] = useState(false);
  const validos = pontos.filter(p => b.porCodigo.has(p.codigo));
  const vivo = useAoVivo(null);
  return (
    <div className="tela">
      <header className="topo">
        <h1>Meus pontos</h1>
        {validos.length > 0 && <button className="texto" onClick={() => arrumar(!arrumando)}>{arrumando ? 'Pronto' : 'Organizar'}</button>}
      </header>
      {validos.length === 0 && (
        <div className="boas-vindas">
          <p>Salve os pontos que você usa. Eles ficam aqui, na ordem que você quiser, e abrem até sem internet.</p>
          <a className="botao cheio" href="#/">Escolher no mapa</a>
          <a className="botao" href="#/pesquisa">Pesquisar</a>
        </div>
      )}
      {validos.length > 0 && !arrumando && <Aviso vivo={{ desligado: vivo.desligado }} />}
      {arrumando && validos.length > 0
        ? <Reorder.Group axis="y" values={pontos} onReorder={ordenar} className="lista">{pontos.map((p, n) => b.porCodigo.has(p.codigo) && <Arrumar key={p.codigo} salvo={p} n={n} total={pontos.length} />)}</Reorder.Group>
        : validos.map(p => <Salvo key={p.codigo} salvo={p} agora={agora} />)}
    </div>
  );
}
