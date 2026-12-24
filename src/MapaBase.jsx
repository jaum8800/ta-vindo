import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';

/** Mapa do OpenStreetMap. `pronto` recebe o mapa uma vez. */
export default function MapaBase({ centro, zoom, pronto, rotulo }) {
  const caixa = useRef(null);
  const [inicio] = useState({ centro, zoom, pronto });
  useEffect(() => {
    const mapa = L.map(caixa.current, { center: inicio.centro, zoom: inicio.zoom, zoomControl: false, preferCanvas: true, minZoom: 10, maxZoom: 18 });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'ruas', attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(mapa);
    mapa.attributionControl.setPrefix(false);
    const olho = new ResizeObserver(() => mapa.invalidateSize());
    olho.observe(caixa.current);
    const fim = inicio.pronto(mapa);
    return () => {
      olho.disconnect();
      fim?.();
      mapa.off();
      setTimeout(() => mapa.remove(), 400); // o Leaflet dá erro se o mapa some no meio do zoom
    };
  }, [inicio]);
  return <div className="mapa" ref={caixa} role="region" aria-label={rotulo} />;
}

export const marcaOnibus = (cor, texto, velho) => L.divIcon({ className: `marca-onibus${velho ? ' velho' : ''}`, html: `<i style="--cor:${cor}">${texto}</i>`, iconSize: [30, 30] });
export const marcaVoce = L.divIcon({ className: 'marca-voce', iconSize: [18, 18] });
export { L };
