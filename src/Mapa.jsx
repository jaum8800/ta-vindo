import { useEffect, useRef, useState } from 'react';
import { LngLatBounds, Map as MapaGL, Marker, setWorkerUrl } from 'maplibre-gl';
import trabalhador from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import './fotos.js';
import { ajustes, aoMudarSistema, corAtual, estaEscuro, tipoDeMapa } from './ajustes.js';
import { assinar, cena } from './cena.js';
import { ruas, useBase } from './dados.js';
import { bolinha, colecao, montar, traco } from './estilo-mapa.js';
import { useLugar } from './lugar.js';
import { distancia, fatiar, lerDesenho, medir } from './tempo.js';
import { useBussola } from './bussola.js';
import { letraSobre, misturar, rgb } from './regiao.js';
import Camadas from './Camadas.jsx';
import { IconeLua, IconeMira, IconeSol } from './Icones.jsx';

setWorkerUrl(trabalhador);
const INICIO = [-23.5505, -46.6333], CINZA = '#94a0ad', ll = ([a, o]) => [o, a];
let vista = null;

let folha = null;
/** O ônibus 3D é pintado com a cor da linha: a faixa fica na cor cheia e o teto, mais claro. */
function pintarOnibus(k, cor) {
  const p = folha.getImageData((k % 6) * 128, Math.floor(k / 6) * 128, 128, 128), d = p.data, c = rgb(cor), teto = rgb(misturar(cor, '#ffffff', 0.45));
  for (let n = 0; n < d.length; n += 4) {
    if (!d[n + 3]) continue;
    const [r, g, b] = [d[n], d[n + 1], d[n + 2]], alvo = b - r > 90 && g < 160 ? c : r > 185 && g > 185 && b > 185 ? teto : null;
    if (alvo) { const f = Math.min(1.08, b / (alvo === c ? 232 : 250)); for (let q = 0; q < 3; q++) d[n + q] = Math.min(255, alvo[q] * f); }
  }
  return p;
}
async function carregarOnibus() {
  if (folha) return;
  const img = new Image();
  img.src = './icones/onibus.png';
  await img.decode();
  const c = document.createElement('canvas');
  c.width = 768; c.height = 512;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0);
  folha = x;
}

/** A rua com nome mais perto do toque, medida em pixels na tela. */
function ruaPerto(m, p) {
  let melhor = null;
  if (!m.getSource('ofm') || m.getZoom() < 12) return null;
  for (const f of m.querySourceFeatures('ofm', { sourceLayer: 'transportation_name' })) {
    const nome = f.properties['name:pt'] || f.properties.name, { type, coordinates: c } = f.geometry;
    if (!nome || !['LineString', 'MultiLineString'].includes(type)) continue;
    for (const linha of type === 'LineString' ? [c] : c) {
      let a = m.project(linha[0]);
      for (let k = 1; k < linha.length; k++) {
        const b = m.project(linha[k]), x = b.x - a.x, y = b.y - a.y;
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1)));
        const px = Math.hypot(p.x - a.x - t * x, p.y - a.y - t * y);
        if (px < 40 && (!melhor || px < melhor.px)) melhor = { nome, px };
        a = b;
      }
    }
  }
  return melhor;
}

/** Linhas e estações de trem e metrô. Estações com o mesmo nome viram uma só. */
function redeDeTrilhos(b) {
  const tracos = [], vistas = new Map();
  for (const l of b.linhas) {
    if (!l.trajeto) continue;
    const s = l.trajeto[0] ?? l.trajeto[1];
    tracos.push(traco(lerDesenho(s[0]), { cor: l.cor }));
    for (const k of s[1]) { const i = k + b.p.trilhos, nome = b.p.nome[i].replace('Estação ', ''); if (!vistas.has(nome)) vistas.set(nome, bolinha([b.p.lat[i] / 1e5, b.p.lon[i] / 1e5], { i, nome, cor: l.cor })); }
  }
  return { trilhos: colecao(tracos), estacoes: colecao([...vistas.values()]) };
}

export default function Mapa({ tocarPonto, tocarVazio, tocarRua, tocarEstacao }) {
  const b = useBase();
  const caixa = useRef(null), mapa = useRef(null), voce = useRef(null), alfinete = useRef(null);
  const toques = useRef({});
  const reservas = useRef({}), marcas = useRef([]);
  const seguindo = useRef(true), jaFoi = useRef(false);
  const [solto, soltar] = useState(false);
  const [falhou, falhar] = useState(false);
  const { lugar, rumo, velocidade } = useLugar();
  const bussola = useBussola();
  const { cor, tema, sol, ...outros } = ajustes.usar(), tipo = tipoDeMapa(outros);
  const [escuro, mudarEscuro] = useState(estaEscuro);
  useEffect(() => { toques.current = { tocarPonto, tocarVazio, tocarRua, tocarEstacao }; });
  useEffect(() => { const ver = () => mudarEscuro(estaEscuro()); ver(); return aoMudarSistema(ver); }, [tema, sol]);

  // Cria uma vez só: o mapa fica embaixo de todas as telas
  useEffect(() => {
    reservas.current.pontos = colecao(b.p.codigo.flatMap((_, i) => (i < b.p.trilhos && b.p.passam[i].length ? [bolinha([b.p.lat[i] / 1e5, b.p.lon[i] / 1e5], { i })] : [])));
    Object.assign(reservas.current, redeDeTrilhos(b));
    let m;
    try {
      m = mapa.current = new MapaGL({
        container: caixa.current, style: estilo(), center: ll(vista?.centro ?? INICIO), zoom: vista?.zoom ?? 14,
        minZoom: 8, maxZoom: 19, maxPitch: 65, attributionControl: { compact: true }, dragRotate: true, fadeDuration: 150
      });
    } catch { falhar(true); return; }
    m.touchZoomRotate.enable();
    const tudo = () => { carregarOnibus().then(() => pintar(['onibus']), () => {}); pintar(Object.keys(cena)); };
    m.once('load', () => caixa.current?.querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show'));
    m.on('style.load', tudo);
    // Tocar numa rua ou segurar em qualquer lugar: mostra o endereço
    let segurou = 0, espera, onde;
    const escolher = (p, l) => { if (!cena.nav) toques.current.tocarRua?.([l.lat, l.lng], ruaPerto(m, p)?.nome); };
    const largar = () => clearTimeout(espera);
    m.on('touchstart', e => {
      largar();
      if (e.points.length > 1) return;
      onde = e.point;
      const l = e.lngLat;
      espera = setTimeout(() => { segurou = Date.now(); navigator.vibrate?.(15); escolher(onde, l); }, 550);
    });
    m.on('touchmove', e => { if (onde && Math.hypot(e.point.x - onde.x, e.point.y - onde.y) > 10) largar(); });
    for (const x of ['touchend', 'touchcancel', 'dragstart', 'zoomstart']) m.on(x, largar);
    m.on('contextmenu', e => { e.originalEvent.preventDefault(); largar(); if (Date.now() - segurou > 1500) { segurou = Date.now(); escolher(e.point, e.lngLat); } });
    m.on('click', e => {
      if (Date.now() - segurou < 900) return;
      const p = e.point, perto = [[p.x - 14, p.y - 14], [p.x + 14, p.y + 14]];
      const estacao = !cena.nav && m.getLayer('estacoes') && m.queryRenderedFeatures(perto, { layers: ['estacoes'] })[0];
      if (estacao) return toques.current.tocarEstacao?.(estacao.properties.i);
      const f = m.queryRenderedFeatures([[p.x - 14, p.y - 14], [p.x + 14, p.y + 14]], { layers: ['pontos'] });
      if (!f.length && !cena.nav && m.getZoom() >= 13.5 && ruaPerto(m, p)?.px < 14) return escolher(p, e.lngLat);
      if (!f.length || cena.nav) return toques.current.tocarVazio?.();
      const d = x => { const q = m.project(x.geometry.coordinates); return Math.hypot(q.x - p.x, q.y - p.y); };
      toques.current.tocarPonto(f.sort((x, y) => d(x) - d(y))[0].properties.i);
    });
    for (const t of ['dragstart', 'wheel']) m.on(t, () => { seguindo.current = false; soltar(true); });
    m.on('moveend', () => { const c = m.getCenter(); vista = { centro: [c.lat, c.lng], zoom: m.getZoom() }; });
    m.on('rotate', () => pintar(['onibus']));
    // Sem internet, usa as ruas por onde passa ônibus, que já estão no aparelho
    const usarReserva = () => {
      if (reservas.current.ruas) return;
      reservas.current.ruas = 'pedindo';
      ruas().then(r => {
        reservas.current.ruas = colecao([...r.fracas.map(t => traco(lerDesenho(t), { f: 0.6 })), ...r.fortes.map(t => traco(lerDesenho(t), { f: 1 }))]);
        mapa.current?.getSource('reserva')?.setData(reservas.current.ruas);
      }, () => { reservas.current.ruas = null; });
    };
    m.on('error', e => { if (e.sourceId === 'ofm' || !navigator.onLine) usarReserva(); });
    if (!navigator.onLine) usarReserva();
    const parar = assinar(novo => pintar(Object.keys(novo)));
    return () => { parar(); mapa.current = null; voce.current = alfinete.current = null; m.remove(); };
  }, [b]);

  function estilo() {
    const a = ajustes.ler();
    const tom = !estaEscuro(a) ? 'claro' : a.tema === 'preto' ? 'preto' : 'escuro';
    const r = reservas.current;
    return montar({ tom, tipo: tipoDeMapa(a), cor: corAtual(a), pontos: r.pontos, ruas: typeof r.ruas === 'object' ? r.ruas : null, tresD: !!cena.nav, ...(a.trilhos && { trilhos: r.trilhos, estacoes: r.estacoes }) });
  }
  const primeira = useRef(true);
  function refazer() { mapa.current?.setStyle(estilo(), { diff: false }); }
  useEffect(() => { if (primeira.current) primeira.current = false; else refazer(); }, [tipo, cor, tema, sol, escuro, outros.trilhos]);

  function pintar(chaves) {
    const m = mapa.current, tem = k => chaves.includes(k);
    if (!m) return;
    const dado = (id, f) => m.getSource(id)?.setData(colecao(f));
    const c = corAtual();
    if (tem('nav')) mudarNav();
    if (tem('linhas')) {
      // Com uma rota na tela, a rede de trilhos fica mais apagada
      const forca = cena.linhas.length ? 0.3 : 0.85;
      if (m.getLayer('trilhos')) { m.setPaintProperty('trilhos', 'line-opacity', forca); m.setPaintProperty('trilhos-fundo', 'line-opacity', forca * 0.8); }
      dado('linhas', cena.linhas.filter(l => l.forma.length > 1).flatMap(l => {
        const cor = l.cor ?? c.forte;
        if (l.feito === undefined) return [traco(l.forma, { cor, tipo: l.tipo })];
        // O que falta fica meio cinza, puxando para a cor da linha; o que já andou fica na cor cheia
        const total = medir(l.forma).at(-1), f = Math.min(total, Math.max(0, l.feito));
        return [...(f < total - 1 ? [traco(fatiar(l.forma, f, total), { cor: misturar(CINZA, cor, 0.3), tipo: l.tipo })] : []), ...(f > 1 ? [traco(fatiar(l.forma, 0, f), { cor, tipo: l.tipo })] : [])];
      }));
    }
    if (tem('paradas')) dado('paradas', cena.paradas.map(p => bolinha(p.lugar, { cor: p.cor ?? c.forte })));
    if (tem('ponto')) dado('escolhido', cena.ponto === null ? [] : [bolinha([b.p.lat[cena.ponto] / 1e5, b.p.lon[cena.ponto] / 1e5])]);
    if (tem('onibus')) {
      const giro = m.getBearing();
      const desenho = o => {
        const k = Math.round((((o.rumo - giro) % 360) + 360) / 15) % 24, cor = o.cor ?? c.forte, id = `bus${k}${cor}`;
        if (folha && !m.hasImage(id)) m.addImage(id, pintarOnibus(k, cor), { pixelRatio: 2 });
        return id;
      };
      if (folha) dado('onibus', cena.onibus.map(o => bolinha(o.lugar, { img: desenho(o), nome: o.nome, cor: o.cor ?? c.forte, letra: letraSobre(o.cor ?? c.forte), forca: o.previsto ? 0.85 : 1 })));
    }
    if (tem('marcas')) {
      marcas.current.forEach(x => x.remove());
      marcas.current = cena.marcas.map(x => {
        const e = document.createElement('div');
        e.className = `marca${x.troca ? ' outra' : x.aPe ? ' a-pe' : ''}`;
        const ficha = document.createElement('span');
        for (const parte of x.partes) {
          const f = document.createElement(parte.cor ? 'b' : 'em');
          f.textContent = parte.texto;
          if (parte.cor) { f.style.background = parte.cor; f.style.color = letraSobre(parte.cor); }
          ficha.append(f);
        }
        e.append(ficha);
        return new Marker({ element: e, anchor: x.abaixo ? 'top' : 'bottom', offset: [0, x.abaixo ? 9 : -9] }).setLngLat(ll(x.lugar)).addTo(m);
      });
    }
    if (tem('destino')) {
      alfinete.current?.remove();
      alfinete.current = null;
      if (cena.destino) {
        const e = document.createElement('div');
        e.className = 'alfinete';
        alfinete.current = new Marker({ element: e, anchor: 'bottom' }).setLngLat(ll(cena.destino.lugar)).addTo(m);
      }
    }
    if (tem('enquadrar') && cena.enquadrar) {
      seguindo.current = false;
      const { pontos, zoom } = cena.enquadrar;
      cena.enquadrar = null;
      const padding = { top: cena.base === 230 ? 250 : 110, bottom: cena.base + 40, left: cena.marcas.length ? 84 : 40, right: cena.marcas.length ? 84 : 40 };
      if (pontos.length === 1) m.easeTo({ center: ll(pontos[0]), zoom: zoom ?? Math.max(16, m.getZoom()), pitch: 0, offset: meio(), duration: 600 });
      else {
        const l = pontos.reduce((x, p) => x.extend(ll(p)), new LngLatBounds(ll(pontos[0]), ll(pontos[0])));
        m.fitBounds(l, { padding, maxZoom: 16, pitch: 0, bearing: 0, duration: 700 });
      }
    }
  }

  // O mapa fica atrás das camadas: centraliza na parte que dá para ver
  function meio() {
    const h = caixa.current?.clientHeight ?? 0, ve = h - cena.base;
    return [0, (cena.nav ? ve * 0.7 : (70 + ve) / 2) - h / 2];
  }
  const emNav = useRef(false);
  function mudarNav() {
    if (!!cena.nav === emNav.current) return;
    emNav.current = !!cena.nav;
    seguindo.current = true;
    soltar(false);
    if (!cena.nav) mapa.current.easeTo({ pitch: 0, bearing: 0, zoom: 16, duration: 800 });
    voce.current?.getElement().classList.toggle('andando', !!cena.nav);
    refazer();
  }

  // Sua posição: bolinha com cone no mapa, seta deitada na viagem
  const direcao = velocidade > 1.2 && rumo !== null ? rumo : bussola ?? rumo ?? cena.nav?.rumo ?? null;
  const antes = useRef(null);
  function seguir(rapido) {
    const m = mapa.current;
    if (!m || !(lugar ?? cena.nav?.lugar)) return;
    if (cena.nav) {
      m.easeTo({ center: ll(cena.nav.lugar ?? lugar), bearing: direcao ?? m.getBearing(), pitch: 60, zoom: cena.nav.zoom ?? 17.3, offset: meio(), duration: rapido ? 700 : 1000, easing: t => t });
    } else m.easeTo({ center: ll(lugar), zoom: Math.max(16, m.getZoom()), bearing: 0, pitch: 0, offset: meio(), duration: 600 });
  }
  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    const onde = cena.nav?.lugar ?? lugar;
    if (!onde) {
      // Localização desligada: tira a bolinha e, quando ligar de novo, volta a centralizar
      voce.current?.remove();
      voce.current = antes.current = null;
      jaFoi.current = false;
      seguindo.current = true;
      soltar(false);
      return;
    }
    if (!voce.current) {
      const e = document.createElement('div');
      e.innerHTML = '<i class="cone"></i><i class="bola"></i><svg class="seta" viewBox="0 0 48 48"><path class="s1" d="M24 3 43 43 24 34 5 43Z"/><path class="s2" d="M24 3 24 34 5 43Z"/></svg>';
      voce.current = new Marker({ element: e, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(ll(onde)).addTo(m);
    }
    const e = voce.current.getElement();
    e.classList.add('voce');
    e.classList.toggle('andando', !!cena.nav);
    e.classList.toggle('sem-rumo', direcao === null);
    if (direcao !== null) voce.current.setRotation(direcao);
    // Desliza até a posição nova em vez de pular
    const de = antes.current ?? onde, inicio = performance.now();
    let quadro;
    const passo = agora => {
      const t = Math.min(1, (agora - inicio) / 900);
      antes.current = [de[0] + (onde[0] - de[0]) * t, de[1] + (onde[1] - de[1]) * t];
      voce.current?.setLngLat(ll(antes.current));
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    if (distancia(de, onde) > 400) antes.current = onde;
    quadro = requestAnimationFrame(passo);
    if (seguindo.current && (cena.nav || (!jaFoi.current && cena.ponto === null && !cena.destino && !cena.linhas.length))) seguir();
    jaFoi.current = true;
    return () => cancelAnimationFrame(quadro);
  }, [lugar, direcao]);
  useEffect(() => assinar(n => { if ('nav' in n && n.nav && seguindo.current) seguir(true); }));

  return (
    <div className="fundo">
      <div className="mapa" ref={caixa} role="region" aria-label="Mapa" />
      {falhou && <p className="sem-gl">Este aparelho não conseguiu abrir o mapa. As listas continuam funcionando.</p>}
      <Camadas />
      <button className="redondo tema" onClick={() => ajustes.mudar({ tema: escuro ? 'claro' : 'escuro', sol: false })} aria-label={escuro ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'}>{escuro ? <IconeSol /> : <IconeLua />}</button>
      <button className={`redondo mira${solto ? ' solto' : ''}`} onClick={() => { seguindo.current = true; soltar(false); seguir(true); toques.current.tocarMira?.(); }} aria-label="Ir para onde eu estou"><IconeMira /></button>
    </div>
  );
}
