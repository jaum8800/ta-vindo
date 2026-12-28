import { Component, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence } from 'motion/react';
import { guardarTrajetos, useBase } from './dados.js';
import { ajustes, aplicar, lugares, redeFraca } from './ajustes.js';
import { mostrar } from './cena.js';
import { usePontos } from './guardados.js';
import { abrirLocalizacao } from './lugar.js';
import { jornada } from './jornada.js';
import { ligacao, previa } from './ligacao.js';
import { marcarPresenca } from './presenca.js';
import { temVoz } from './voz.js';
import Folha from './Folha.jsx';
import Mapa from './Mapa.jsx';
import Perto from './Perto.jsx';
import MeusPontos from './MeusPontos.jsx';
import Ponto from './Ponto.jsx';
import Linha from './Linha.jsx';
import Lugar from './Lugar.jsx';
import Aqui from './Aqui.jsx';
import Pesquisa from './Pesquisa.jsx';
import Viagem, { Acompanhar, Embarque } from './Viagem.jsx';
import Ajustes, { Feedback, Privacidade } from './Ajustes.jsx';
import Discreto from './Discreto.jsx';
import Atualizar from './Atualizar.jsx';
import Permissoes from './Permissoes.jsx';
import { IconeAjustes, IconeBusca, IconeCasa, IconeMapa, IconeMicrofone, IconeOnibus, IconePonto, IconeTrabalho } from './Icones.jsx';

const assinar = f => (addEventListener('hashchange', f), () => removeEventListener('hashchange', f));
const useEndereco = () => useSyncExternalStore(assinar, () => location.hash.slice(1) || '/');
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.ir) location.hash = e.data.ir.replace(/^#/, ''); });

function Aplicativo() {
  const b = useBase();
  const endereco = useEndereco();
  const [caminho, consulta = ''] = endereco.split('?');
  const [, tela, a, s, d] = caminho.split('/').map(decodeURIComponent);
  const busca = new URLSearchParams(consulta);
  const { texto } = ajustes.usar(), { modo } = jornada.usar(), salvos = lugares.usar();
  const [altura, mudar] = useState('meio');
  const [fraca] = useState(redeFraca);

  useEffect(() => { abrirLocalizacao(); return marcarPresenca(); }, []);
  const codigos = usePontos().map(p => p.codigo).join();
  useEffect(() => {
    if (!codigos || navigator.connection?.saveData) return;
    const x = setTimeout(() => guardarTrajetos(b, codigos.split(',').map(Number)), 4000);
    return () => clearTimeout(x);
  }, [b, codigos]);
  // Atalhos do ícone e viagem que já acabou
  useEffect(() => {
    if (tela === 'ir') { const x = salvos[a]; location.replace(x ? ligacao(x.nome, x.lugar) : `#/salvar/${a === 'trabalho' ? 'trabalho' : 'casa'}`); }
    if (tela === 'viagem' && !modo) location.replace('#/');
  }, [tela, a, modo]);
  useEffect(() => { if (tela !== 'viagem') mudar('meio'); if (!tela) mostrar({ base: innerHeight * 0.42 }); }, [caminho]);

  // Cada abertura da pesquisa começa vazia, mesmo se a anterior ainda estiver saindo
  const vez = useRef(0), eraPesquisa = useRef(false), pesquisando = tela === 'pesquisa' || tela === 'salvar' || tela === 'partida';
  if (pesquisando && !eraPesquisa.current) vez.current++;
  eraPesquisa.current = pesquisando;

  const linha = b.porNumero.get(a), ponto = b.porCodigo.get(Number(busca.get('ponto'))), sentido = linha?.sentidos[Number(s) || 0] ? Number(s) || 0 : 1;
  const ll = busca.get('ll')?.split(',').map(Number);
  let dentro;
  if (tela === 'ponto' && b.porCodigo.has(Number(a))) dentro = <Ponto key={a} i={b.porCodigo.get(Number(a))} />;
  else if (tela === 'linha' && linha) dentro = <Linha key={a + sentido} linha={linha} sentido={sentido} ponto={ponto} />;
  else if (tela === 'embarque' && linha) dentro = <Embarque key={caminho} linha={linha} sentido={sentido} ponto={ponto} />;
  else if (tela === 'lugar' && ll?.length === 2 && ll.every(Number.isFinite)) dentro = <Lugar key={consulta} nome={busca.get('n')?.slice(0, 120) || 'Lugar no mapa'} lugar={ll} modo={busca.get('modo')} />;
  else if (tela === 'aqui' && ll?.length === 2 && ll.every(Number.isFinite)) dentro = <Aqui key={consulta} lugar={ll} rua={busca.get('rua')?.slice(0, 120)} dado={busca.get('n') ? { nome: busca.get('n').slice(0, 120), detalhe: busca.get('d')?.slice(0, 160) ?? '' } : null} />;
  else if (tela === 'acompanhar' && linha && b.porCodigo.has(Number(d))) dentro = <Acompanhar linha={linha} sentido={sentido} desce={b.porCodigo.get(Number(d))} carro={busca.get('carro')?.match(/^\d{1,6}$/)?.[0]} chega={busca.get('chega')?.match(/^\d\d:\d\d$/)?.[0]} ate={busca.get('ate')} />;
  else if (tela === 'pontos') dentro = <MeusPontos />;
  else dentro = <Perto />;

  const guiando = tela === 'viagem' && modo, semMapa = texto || (fraca && !guiando);
  if (tela === 'discreto') return <Discreto />;
  return (
    <div className={`app${semMapa ? ' sem-mapa' : ''}${guiando ? ' guiando' : ''}`}>
      {!semMapa && <Mapa tocarPonto={i => { location.hash = `/ponto/${b.p.codigo[i]}`; }} tocarRua={([lat, lon], rua) => { if (!guiando) location.hash = `/aqui?${new URLSearchParams({ ll: `${lat.toFixed(5)},${lon.toFixed(5)}`, ...(rua && { rua }) })}`; }} tocarEstacao={i => { location.hash = previa(b.p.nome[i], [b.p.lat[i] / 1e5, b.p.lon[i] / 1e5]); }} tocarVazio={() => { if (guiando) return; if (tela) location.hash = '/'; mudar('baixo'); }} />}
      {!guiando && (
        <>
          <div className="busca-topo">
            <div className="barra"><a href="#/pesquisa"><IconeBusca /><span>Para onde você vai?</span></a>{temVoz && <a className="falar" href="#/pesquisa?voz=1" aria-label="Pesquisar com voz"><IconeMicrofone /></a>}</div>
            {!tela && (salvos.casa || salvos.trabalho) && <div className="atalhos">{salvos.casa && <a href="#/ir/casa"><IconeCasa />Casa</a>}{salvos.trabalho && <a href="#/ir/trabalho"><IconeTrabalho />Trabalho</a>}</div>}
          </div>
          <Folha altura={semMapa ? 'cheio' : altura} mudar={mudar} chave={`${tela}${a ?? ''}${consulta}`}>{dentro}</Folha>
        </>
      )}
      <AnimatePresence>{guiando && <Viagem key="viagem" />}</AnimatePresence>
      <AnimatePresence>
        {pesquisando && <Pesquisa key={`${tela}${vez.current}`} falar={busca.get('voz') === '1'} salvar={tela === 'partida' ? 'partida' : tela === 'salvar' ? (a === 'trabalho' ? 'trabalho' : 'casa') : null} />}
        {tela === 'ajustes' && <Ajustes key="ajustes" />}
        {tela === 'privacidade' && <Privacidade key="privacidade" />}
        {tela === 'feedback' && <Feedback key="feedback" />}
      </AnimatePresence>
      {!guiando && !pesquisando && <Rodape tela={tela} modo={modo} />}
      {!guiando && <Atualizar />}
      {!pesquisando && <Permissoes />}
    </div>
  );
}

function Rodape({ tela, modo }) {
  const item = (para, nome, Icone, sim = tela === para) => <a href={`#/${para}`} aria-current={sim ? 'page' : undefined}><span><Icone /></span>{nome}</a>;
  return <nav className="rodape">{item('', 'Mapa', IconeMapa, !['pontos', 'ajustes', 'feedback', 'privacidade'].includes(tela))}{item('pontos', 'Meus pontos', IconePonto)}{modo && item('viagem', 'Viagem', IconeOnibus)}{item('ajustes', 'Ajustes', IconeAjustes, ['ajustes', 'feedback', 'privacidade'].includes(tela))}</nav>;
}

class Falha extends Component {
  state = { erro: null };
  static getDerivedStateFromError(erro) { return { erro }; }
  componentDidCatch(e) { console.error(e); }
  render() {
    return this.state.erro
      ? <div className="vazio"><h1>Não abriu</h1><p>Algo falhou ao carregar. Confira a internet e tente de novo.</p><button className="botao cheio" onClick={() => { location.hash = '/'; location.reload(); }}>Tentar de novo</button></div>
      : this.props.children;
  }
}
const Abrindo = () => <div className="abrindo" role="status"><img src="./icones/icone.svg" alt="" width="84" height="84" /><span>Carregando as linhas</span></div>;

export default function App() {
  const a = ajustes.usar();
  useEffect(() => aplicar(a), [a]);
  return <Falha><Suspense fallback={<Abrindo />}><Aplicativo /></Suspense></Falha>;
}
