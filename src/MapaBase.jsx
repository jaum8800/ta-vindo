import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { ajustes } from './ajustes.js';
import { CamadaLeve } from './CamadaLeve.js';

/** Mapa. `pronto` recebe o mapa uma vez. */
export default function MapaBase({ centro, zoom, pronto, rotulo }) {
  const caixa = useRef(null), mapa = useRef(null);
  const [inicio] = useState({ centro, zoom, pronto });
  const { mapa: tipo, tema, sol } = ajustes.usar();

  useEffect(() => {
    const m = mapa.current = L.map(caixa.current, { center: inicio.centro, zoom: inicio.zoom, zoomControl: false, preferCanvas: true, minZoom: 10, maxZoom: 18 });
    m.attributionControl.setPrefix(false);
    const olho = new ResizeObserver(() => m.invalidateSize());
    olho.observe(caixa.current);
    const fim = inicio.pronto(m);
    return () => {
      olho.disconnect();
      fim?.();
      m.off();
      setTimeout(() => m.remove(), 400); // o Leaflet dá erro se o mapa some no meio do zoom
    };
  }, [inicio]);

  useEffect(() => {
    let camada;
    const trocar = () => {
      camada?.remove();
      camada = tipo === 'leve'
        ? new CamadaLeve({ attribution: 'Ruas: SPTrans' })
        : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: tipo, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
      camada.addTo(mapa.current);
    };
    trocar();
    // O mapa leve é desenhado com as cores do tema
    const escuro = matchMedia('(prefers-color-scheme: dark)');
    escuro.addEventListener('change', trocar);
    return () => { escuro.removeEventListener('change', trocar); camada.remove(); };
  }, [tipo, tema, sol]);

  return <div className="mapa" ref={caixa} role="region" aria-label={rotulo} />;
}

export const marcaOnibus = (cor, velho, texto = '') => L.divIcon({ className: `marca-onibus${velho ? ' velho' : ''}`, html: `<i style="--cor:${cor}"></i>${texto && `<b>${texto}</b>`}`, iconSize: [30, 30] });
export const marcaVoce = L.divIcon({ className: 'marca-voce', iconSize: [18, 18] });
export { L };
