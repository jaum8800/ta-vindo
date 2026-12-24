import { Component, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { useBase } from './dados.js';
import { IconeBusca, IconeMapa, IconePonto } from './Icones.jsx';
import MeusPontos from './MeusPontos.jsx';
import Buscar from './Buscar.jsx';
import Mapa from './Mapa.jsx';
import Ponto from './Ponto.jsx';
import Linha from './Linha.jsx';

const assinar = f => (addEventListener('hashchange', f), () => removeEventListener('hashchange', f));
export const useEndereco = () => useSyncExternalStore(assinar, () => location.hash.slice(1) || '/');

function Tela() {
  const b = useBase();
  const [caminho, consulta = ''] = useEndereco().split('?');
  const [, tela, a, s] = caminho.split('/').map(decodeURIComponent);
  const busca = new URLSearchParams(consulta);
  useEffect(() => { scrollTo(0, 0); }, [caminho]);

  if (tela === 'ponto' && b.porCodigo.has(Number(a))) return <Ponto key={a} i={b.porCodigo.get(Number(a))} />;
  if (tela === 'linha' && b.porNumero.has(a)) return <Linha key={a} linha={b.porNumero.get(a)} sentido={Number(s) || 0} ponto={b.porCodigo.get(Number(busca.get('ponto')))} />;
  if (tela === 'mapa') return <Mapa key={consulta} />;
  if (tela === 'buscar') return <Buscar />;
  return <MeusPontos />;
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
  const item = (para, nome, Icone) => <a href={`#/${para}`} aria-current={tela === para ? 'page' : undefined}><Icone />{nome}</a>;
  return <nav className="rodape">{item('', 'Meus pontos', IconePonto)}{item('mapa', 'Mapa', IconeMapa)}{item('buscar', 'Buscar', IconeBusca)}</nav>;
}

export default function App() {
  return <><main><Falha><Suspense fallback={<Abrindo />}><Tela /></Suspense></Falha></main><Rodape /></>;
}
