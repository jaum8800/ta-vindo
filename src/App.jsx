import { Component, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { useBase } from './dados.js';
import { IconeBusca, IconeMais, IconeMapa, IconeOnibus, IconePonto } from './Icones.jsx';
import MeusPontos from './MeusPontos.jsx';
import Buscar from './Buscar.jsx';
import Inicio from './Inicio.jsx';
import Ir from './Ir.jsx';
import Mais from './Mais.jsx';
import Discreto from './Discreto.jsx';
import Viagem, { Acompanhar, Embarque } from './Viagem.jsx';
import { ajustes, aplicar } from './ajustes.js';
import { usePontos } from './guardados.js';
import { guardarTrajetos } from './dados.js';
import { viagem } from './viagem.js';
import Ponto from './Ponto.jsx';
import Linha from './Linha.jsx';

const assinar = f => (addEventListener('hashchange', f), () => removeEventListener('hashchange', f));
export const useEndereco = () => useSyncExternalStore(assinar, () => location.hash.slice(1) || '/');

function Tela() {
  const b = useBase();
  const [caminho, consulta = ''] = useEndereco().split('?');
  const [, tela, a, s, d] = caminho.split('/').map(decodeURIComponent);
  const busca = new URLSearchParams(consulta);
  useEffect(() => { scrollTo(0, 0); }, [caminho]);

  const linha = b.porNumero.get(a), ponto = b.porCodigo.get(Number(busca.get('ponto')));
  const sentido = linha?.sentidos[Number(s) || 0] ? Number(s) || 0 : 1;
  const salvos = usePontos().map(p => p.codigo).join();
  useEffect(() => {
    if (!salvos || navigator.connection?.saveData) return;
    const x = setTimeout(() => guardarTrajetos(b, salvos.split(',').map(Number)), 4000);
    return () => clearTimeout(x);
  }, [b, salvos]);

  if (tela === 'ponto' && b.porCodigo.has(Number(a))) return <Ponto key={a} i={b.porCodigo.get(Number(a))} />;
  if (tela === 'linha' && b.porNumero.has(a)) return <Linha key={a} linha={b.porNumero.get(a)} sentido={Number(s) || 0} ponto={ponto} />;
  if (tela === 'embarque' && linha) return <Embarque key={caminho} linha={linha} sentido={sentido} ponto={ponto} />;
  if (tela === 'viagem') return <Viagem />;
  if (tela === 'acompanhar' && linha && b.porCodigo.has(Number(d))) return <Acompanhar linha={linha} sentido={sentido} desce={b.porCodigo.get(Number(d))} carro={busca.get('carro')?.match(/^\d{1,6}$/)?.[0]} chega={busca.get('chega')?.match(/^\d\d:\d\d$/)?.[0]} ate={busca.get('ate')} />;
  if (tela === 'ir') return <Ir key={a} fixo={['casa', 'trabalho'].includes(a) ? a : null} />;
  if (tela === 'pontos') return <MeusPontos />;
  if (tela === 'mais') return <Mais />;
  if (tela === 'discreto') return <Discreto />;
  if (tela === 'buscar') return <Buscar />;
  return <Inicio key={consulta} pedido={ponto} />;
}

class Falha extends Component {
  state = { erro: null };
  static getDerivedStateFromError(erro) { return { erro }; }
  render() {
    return this.state.erro
      ? <div className="vazio"><h1>Não abriu</h1><p>Não consegui baixar os dados das linhas. Confira a internet.</p><button className="botao cheio" onClick={() => location.reload()}>Tentar de novo</button></div>
      : this.props.children;
  }
}

const Abrindo = () => <div className="abrindo" role="status"><span>Carregando as linhas</span><i /><i /><i /></div>;

function Rodape() {
  const tela = useEndereco().split(/[/?]/)[1];
  const { linha } = viagem.usar();
  if (tela === 'discreto') return null;
  const item = (para, nome, Icone) => <a href={`#/${para}`} aria-current={tela === para ? 'page' : undefined}><Icone />{nome}</a>;
  return <nav className="rodape">{item('', 'Mapa', IconeMapa)}{item('pontos', 'Meus pontos', IconePonto)}{linha ? item('viagem', 'Viagem', IconeOnibus) : item('buscar', 'Buscar', IconeBusca)}{item('mais', 'Mais', IconeMais)}</nav>;
}

export default function App() {
  const a = ajustes.usar();
  useEffect(() => aplicar(a), [a]);
  return <><main><Falha><Suspense fallback={<Abrindo />}><Tela /></Suspense></Falha></main><Rodape /></>;
}
