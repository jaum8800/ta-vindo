import { useEffect, useRef } from 'react';
import { enquadrar, mostrar } from './cena.js';
import { useTrajeto } from './Chegada.jsx';
import { emViagem, instante, noTrajeto, ondeEsta } from './tempo.js';

/**
 * Põe os ônibus da linha no mapa. Com tempo real, usa o GPS deles;
 * sem tempo real, mostra onde deveriam estar pela tabela.
 */
export default function Frota({ linha, sentido, ate, ao_vivo, quantos = 12, acompanhar, cor = linha.cor }) {
  const visto = useRef(Infinity);
  const t = useTrajeto(linha)?.[sentido];
  useEffect(() => {
    if (!t) return;
    const s = linha.sentidos[sentido];
    const desenhar = () => {
      let carros;
      if (ao_vivo) {
        carros = ao_vivo.map(o => { const m = ondeEsta(t.desenho, [o.lat, o.lon])?.metros ?? 0; return { id: o.id, m, lugar: [o.lat, o.lon], rumo: noTrajeto(t.desenho, m).rumo, previsto: false }; });
      } else carros = emViagem(s, instante()).map(o => ({ id: o.id, m: o.metros, ...noTrajeto(t.desenho, o.metros), previsto: true }));
      if (ate !== undefined) carros = carros.filter(o => o.m <= ate + 30).sort((x, y) => y.m - x.m);
      // Mostra o ônibus e o ponto juntos, e aproxima conforme ele chega
      const falta = acompanhar && carros[0] ? ate - carros[0].m : Infinity;
      if (falta < visto.current / 2 && falta < 9000 && visto.current > 250) { visto.current = Math.max(falta, 1); enquadrar([noTrajeto(t.desenho, ate).lugar, carros[0].lugar, noTrajeto(t.desenho, (ate + carros[0].m) / 2).lugar]); }
      mostrar({ onibus: carros.slice(0, quantos).map(o => ({ ...o, cor, nome: o.previsto ? `${linha.numero}\nprevisto` : linha.numero })) });
    };
    desenhar();
    const x = setInterval(desenhar, ao_vivo ? 5000 : 700);
    return () => { clearInterval(x); mostrar({ onibus: [] }); };
  }, [t, linha, sentido, ate, ao_vivo, quantos, cor]);
  return null;
}
