import { useEffect, useMemo, useRef, useState } from 'react';
import { parada, perto, useBase } from './dados.js';
import { acompanhar, useLugar } from './lugar.js';
import { ajustes, MAPAS, redeFraca } from './ajustes.js';
import { usePontos } from './guardados.js';
import { chegadas, useAgora, useAoVivo } from './aovivo.js';
import { minutosAPe, sinal } from './tempo.js';
import MapaBase, { L, marcaOnibus, marcaVoce } from './MapaBase.jsx';
import Chegada, { Aviso, Placa, useTrajeto } from './Chegada.jsx';
import { Bilhete, PlanoB } from './Ajudas.jsx';
import Instalar from './Instalar.jsx';
import { IconeBusca, IconeCamadas, IconeFechar, IconeMira, IconeSol } from './Icones.jsx';

const NADA = {};
const CENTRO = [-23.5614, -46.656];
let vista = null;

/** Mapa com os pontos, a rota escolhida e os ônibus que vão passar. */
function MapaVivo({ b, lugar, ponto, rota, carros, tocar, folga }) {
  const mapa = useRef(null), voce = useRef(null), jaFoi = useRef(false);
  const [pronto, avisar] = useState(false);
  const [longe, avisarLonge] = useState(false);
  const t = useTrajeto(rota?.linha ?? NADA, !!rota)?.[rota?.sentido];
  const cor = rota?.linha.cor;
  const toque = useRef(tocar);
  const espaco = useRef(folga);
  useEffect(() => { toque.current = tocar; espaco.current = folga; });

  // O painel cobre a parte de baixo, então o centro sobe um pouco
  function centrar(l, zoom) {
    const m = mapa.current;
    m.setView(m.unproject(m.project(l, zoom).add([0, espaco.current() / 2]), zoom), zoom);
  }
  function comecar(m) {
    mapa.current = m;
    const camada = L.layerGroup().addTo(m);
    const tinta = getComputedStyle(document.documentElement).getPropertyValue('--ponto').trim();
    const desenhar = () => {
      vista = { centro: m.getCenter(), zoom: m.getZoom() };
      camada.clearLayers();
      avisarLonge(m.getZoom() < 15);
      if (m.getZoom() < 15) return;
      const v = m.getBounds().pad(0.1), z = m.getZoom();
      const [s, n, o, l] = [v.getSouth(), v.getNorth(), v.getWest(), v.getEast()].map(x => x * 1e5);
      for (let i = 0; i < b.p.lat.length; i++) {
        if (b.p.lat[i] > s && b.p.lat[i] < n && b.p.lon[i] > o && b.p.lon[i] < l && b.p.passam[i].length) {
          L.circleMarker(parada(b, i).lugar, { radius: z >= 17 ? 10 : z >= 16 ? 8 : 6, weight: 3, color: '#fff', fillColor: tinta, fillOpacity: 1 }).on('click', () => toque.current(i)).addTo(camada);
        }
      }
    };
    m.on('moveend', desenhar);
    desenhar();
    avisar(true);
    return () => { avisar(false); voce.current = null; };
  }

  useEffect(() => {
    if (!pronto || !lugar) return;
    voce.current ??= L.marker(lugar, { icon: marcaVoce, interactive: false, keyboard: false, zIndexOffset: 400 }).addTo(mapa.current);
    voce.current.setLatLng(lugar);
    if (!jaFoi.current && ponto === undefined) centrar(lugar, 16);
    jaFoi.current = true;
  }, [pronto, lugar, ponto]);
  useEffect(() => {
    if (!pronto || ponto === undefined) return;
    const l = parada(b, ponto).lugar;
    centrar(l, Math.max(16, mapa.current.getZoom()));
    const alvo = L.circleMarker(l, { radius: 16, weight: 4, color: '#e5343d', fill: false, interactive: false }).addTo(mapa.current);
    return () => alvo.remove();
  }, [pronto, b, ponto]);
  useEffect(() => {
    if (!pronto || !t) return;
    const g = L.layerGroup().addTo(mapa.current);
    L.polyline(t.desenho, { color: '#fff', weight: 9, opacity: 0.9, interactive: false }).addTo(g);
    L.polyline(t.desenho, { color: cor, weight: 5, interactive: false }).addTo(g);
    return () => g.remove();
  }, [pronto, t, cor]);
  useEffect(() => {
    if (!pronto) return;
    const g = L.layerGroup().addTo(mapa.current);
    for (const o of carros) L.marker([o.lat, o.lon], { icon: marcaOnibus(o.cor, o.sinal.estado !== 'bom', o.numero), interactive: false, zIndexOffset: 500 }).addTo(g);
    return () => g.remove();
  }, [pronto, carros]);

  const inicio = vista ?? { centro: lugar ?? CENTRO, zoom: 16 };
  return (
    <>
      <MapaBase centro={inicio.centro} zoom={inicio.zoom} pronto={comecar} rotulo="Mapa dos pontos de ônibus" />
      {longe && <p className="sobre-mapa">Aproxime para ver os pontos</p>}
      <button className="redondo mira" onClick={() => (lugar ? centrar(lugar, 17) : acompanhar())} aria-label="Ir para onde eu estou"><IconeMira /></button>
    </>
  );
}

function PontoPerto({ i, metros, abrir, data }) {
  const b = useBase(), p = parada(b, i);
  const vivo = useAoVivo(`/ponto/${p.codigo}`);
  const lista = chegadas(b, i, vivo, data);
  return (
    <section className="cartao">
      <button className="cabeca" onClick={() => abrir(i)}>
        <h2>{p.nome}</h2>
        <p>{metros !== undefined && `${minutosAPe(metros)} min a pé · `}{p.referencia}</p>
      </button>
      <ul>{lista.slice(0, 3).map(c => <Chegada key={c.linha.numero + c.sentido} c={c} codigo={p.codigo} vivo={vivo} lugarDoPonto={p.lugar} escolher={x => abrir(i, x)} />)}</ul>
      <PlanoB i={i} lista={lista} data={data} />
      {vivo.erro && <Aviso vivo={vivo} />}
    </section>
  );
}

function PontoAberto({ i, vivo, lista, rota, escolher, fechar, data }) {
  const b = useBase(), p = parada(b, i);
  return (
    <section>
      <header className="aberto">
        <a href={`#/ponto/${p.codigo}`}><h2>{p.nome}</h2><p>{p.referencia || 'Ver o ponto'}</p></a>
        <button className="redondo" onClick={fechar} aria-label="Fechar o ponto"><IconeFechar /></button>
      </header>
      <Aviso vivo={vivo} />
      {rota && (
        <div className="rota-escolhida">
          <span><Placa linha={rota.linha} /> {rota.linha.sentidos[rota.sentido][0]}</span>
          <a className="botao cheio" href={`#/embarque/${rota.linha.numero}/${rota.sentido}?ponto=${p.codigo}`}>Entrei neste</a>
          <a className="botao" href={`#/linha/${rota.linha.numero}/${rota.sentido}?ponto=${p.codigo}`}>Todos os pontos</a>
        </div>
      )}
      <ul className="cartao chegadas">
        {lista.map(c => <Chegada key={c.linha.numero + c.sentido} c={c} codigo={p.codigo} vivo={vivo} lugarDoPonto={p.lugar} escolher={escolher} escolhida={rota?.linha === c.linha && rota.sentido === c.sentido} />)}
      </ul>
      <PlanoB i={i} lista={lista} data={data} />
    </section>
  );
}

const VAZIO = [];
export default function Inicio({ pedido }) {
  const b = useBase();
  const data = useAgora();
  const { lugar, erro, buscando } = useLugar();
  const salvos = usePontos();
  const { mapa, texto, sol } = ajustes.usar();
  const [ponto, abrirPonto] = useState(pedido);
  const [escolha, escolher] = useState(null);
  const [altura, mudarAltura] = useState('meio');
  const [camadas, verCamadas] = useState(false);
  const [mesmoAssim, forcar] = useState(false);
  const painel = useRef(null), arrasto = useRef(null);
  const leve = texto || (redeFraca() && !mesmoAssim);
  useEffect(acompanhar, []);

  // Os dois pontos mais perto; sem GPS, os dois primeiros salvos
  const chave = lugar?.map(x => x.toFixed(4)).join();
  const pertinho = useMemo(() => (chave ? perto(b, chave.split(',').map(Number), 2) : VAZIO), [b, chave]);
  const mostrar = pertinho.length ? pertinho : salvos.filter(s => b.porCodigo.has(s.codigo)).slice(0, 2).map(s => ({ i: b.porCodigo.get(s.codigo) }));

  const vivo = useAoVivo(ponto === undefined ? null : `/ponto/${b.p.codigo[ponto]}`);
  const lista = useMemo(() => (ponto === undefined ? VAZIO : chegadas(b, ponto, vivo, data)), [b, ponto, vivo.dados, vivo.erro, data]);
  const rota = escolha ?? lista.find(c => c.linha.i !== undefined && (c.onibus.length || c.tabela.length)) ?? null;
  const daLinha = useAoVivo(escolha ? `/linha/${escolha.linha.numero}/${escolha.sentido}` : null);
  const carros = useMemo(() => {
    if (escolha && daLinha.dados) return daLinha.dados.onibus.map(o => ({ ...o, sinal: sinal(o.visto, data), cor: escolha.linha.cor, numero: '' })).filter(o => o.sinal.estado !== 'perdido');
    return lista.flatMap(c => c.onibus.filter(o => o.sinal.estado !== 'perdido').slice(0, 2).map(o => ({ ...o, cor: c.linha.cor, numero: c.linha.numero })));
  }, [lista, escolha, daLinha.dados, data]);

  function abrir(i, c = null) {
    abrirPonto(i);
    escolher(c && { linha: c.linha, sentido: c.sentido });
    if (altura === 'baixo') mudarAltura('meio');
    painel.current?.scrollTo(0, 0);
  }
  const passo = d => mudarAltura(a => { const v = ['baixo', 'meio', 'cheio']; return v[Math.min(2, Math.max(0, v.indexOf(a) + d))]; });

  return (
    <div className={`inicio ${leve ? 'sem-mapa' : altura}`}>
      {!leve && (
        <div className="fundo">
          <MapaVivo b={b} lugar={lugar} ponto={ponto} rota={rota} carros={carros} tocar={abrir} folga={() => painel.current?.offsetHeight ?? 0} />
          <button className="redondo camadas" onClick={() => verCamadas(!camadas)} aria-expanded={camadas} aria-label="Escolher o mapa"><IconeCamadas /></button>
          <button className="redondo luz" onClick={() => ajustes.mudar({ sol: !sol })} aria-pressed={sol} aria-label="Modo sol forte"><IconeSol /></button>
          {camadas && <div className="escolha-mapa">{Object.entries(MAPAS).map(([k, n]) => <button key={k} aria-pressed={mapa === k} onClick={() => { ajustes.mudar({ mapa: k }); verCamadas(false); }}>{n}</button>)}</div>}
        </div>
      )}
      <div className="painel" ref={painel}>
        {!leve && (
          <button className="puxador" aria-label={altura === 'cheio' ? 'Diminuir a lista' : 'Aumentar a lista'} onClick={() => { if (!arrasto.current?.moveu) mudarAltura(altura === 'cheio' ? 'meio' : altura === 'meio' ? 'cheio' : 'meio'); }}
            onPointerDown={e => { arrasto.current = { y: e.clientY, moveu: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerUp={e => { const d = e.clientY - arrasto.current.y; if (Math.abs(d) > 25) { arrasto.current.moveu = true; passo(d < 0 ? 1 : -1); } }}><i /></button>
        )}
        <div className="conteudo">
          {leve && <p className="aviso">{texto ? 'Modo só texto ligado.' : 'Sua internet está fraca, então deixei só o texto.'} <button className="texto" onClick={() => (texto ? ajustes.mudar({ texto: false }) : forcar(true))}>Ver o mapa</button></p>}
          <Bilhete data={data} />
          {ponto !== undefined
            ? <PontoAberto i={ponto} vivo={vivo} lista={lista} rota={rota} data={data} escolher={c => escolher({ linha: c.linha, sentido: c.sentido })} fechar={() => { abrirPonto(undefined); escolher(null); }} />
            : (
              <>
                {buscando && !lugar && <p className="aviso" role="status">Procurando onde você está.</p>}
                {erro && !lugar && <p className="aviso">{erro} {erro.startsWith('Ainda') ? '' : 'Você também pode tocar em um ponto no mapa.'}</p>}
                {lugar && !pertinho.length && <p className="aviso">Nenhum ponto a menos de 1,5 km de você. O aplicativo cobre só os ônibus municipais da cidade de São Paulo.</p>}
                {mostrar.length > 0 && <Aviso vivo={{ desligado: vivo.desligado }} />}
                {mostrar.map(x => <PontoPerto key={x.i} i={x.i} metros={x.metros} abrir={abrir} data={data} />)}
                <Instalar />
              </>
            )}
        </div>
        <a className="para-onde" href="#/ir"><IconeBusca />Para onde você vai?</a>
      </div>
    </div>
  );
}
