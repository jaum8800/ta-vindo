import { useEffect, useRef, useState } from 'react';
import { parada, useBase } from './dados.js';
import { useLugar } from './lugar.js';
import { useEndereco } from './App.jsx';
import MapaBase, { L, marcaVoce } from './MapaBase.jsx';
import { CartaoPonto } from './Buscar.jsx';
import { IconeMira } from './Icones.jsx';

let guardado = { centro: [-23.5614, -46.656], zoom: 16 };

export default function Mapa() {
  const b = useBase();
  const pedido = b.porCodigo.get(Number(new URLSearchParams(useEndereco().split('?')[1]).get('ponto')));
  const [escolhido, escolher] = useState(pedido);
  const [longe, avisarLonge] = useState(false);
  const { lugar, erro, buscando, pedir } = useLugar();
  const mapa = useRef(null);
  const voce = useRef(null);
  const tocou = useRef(false);
  const inicio = pedido === undefined ? guardado : { centro: parada(b, pedido).lugar, zoom: 17 };

  function pronto(m) {
    mapa.current = m;
    const camada = L.layerGroup().addTo(m);
    const cor = getComputedStyle(document.documentElement).getPropertyValue('--ponto').trim();
    function desenhar() {
      guardado = { centro: m.getCenter(), zoom: m.getZoom() };
      camada.clearLayers();
      const perto = m.getZoom() >= 15;
      avisarLonge(!perto);
      if (!perto) return;
      const v = m.getBounds().pad(0.1);
      const [s, n, o, l] = [v.getSouth(), v.getNorth(), v.getWest(), v.getEast()].map(x => x * 1e5);
      for (let i = 0; i < b.p.lat.length; i++) {
        if (b.p.lat[i] > s && b.p.lat[i] < n && b.p.lon[i] > o && b.p.lon[i] < l && b.p.passam[i].length) {
          L.circleMarker(parada(b, i).lugar, { radius: m.getZoom() >= 17 ? 9 : 7, weight: 3, color: '#fff', fillColor: cor, fillOpacity: 1 })
            .on('click', () => escolher(i)).addTo(camada);
        }
      }
    }
    m.on('moveend', desenhar);
    desenhar();
    return () => { mapa.current = voce.current = null; };
  }

  useEffect(() => {
    if (!lugar || !mapa.current) return;
    voce.current ??= L.marker(lugar, { icon: marcaVoce, interactive: false, keyboard: false }).addTo(mapa.current);
    voce.current.setLatLng(lugar);
    if (tocou.current) mapa.current.setView(lugar, 17);
    tocou.current = false;
  }, [lugar]);
  useEffect(() => {
    if (escolhido === undefined || !mapa.current) return;
    const alvo = L.circleMarker(parada(b, escolhido).lugar, { radius: 15, weight: 4, color: '#e5343d', fill: false, interactive: false }).addTo(mapa.current);
    return () => alvo.remove();
  }, [b, escolhido]);

  return (
    <div className="tela-mapa">
      <MapaBase centro={inicio.centro} zoom={inicio.zoom} pronto={pronto} rotulo="Mapa dos pontos de ônibus" />
      {longe && <p className="sobre-mapa">Aproxime para ver os pontos</p>}
      {erro && <p className="sobre-mapa">{erro}</p>}
      <button className="mira" onClick={() => { tocou.current = true; pedir(); }} disabled={buscando} aria-label="Ir para onde eu estou"><IconeMira /></button>
      {escolhido !== undefined && <ul className="lista gaveta"><CartaoPonto i={escolhido} /></ul>}
    </div>
  );
}
