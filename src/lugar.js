import { useSyncExternalStore } from 'react';

// A localização fica só no aparelho. Ela acompanha a pessoa enquanto o aplicativo está aberto.
let estado = { lugar: null, erro: '', buscando: false, precisao: null };
let vigia = null;
const ouvintes = new Set();
const mudar = novo => { estado = { ...estado, ...novo }; ouvintes.forEach(f => f()); };

export function acompanhar() {
  if (vigia !== null) return;
  if (!navigator.geolocation) return mudar({ erro: 'Este navegador não informa a localização.' });
  mudar({ buscando: !estado.lugar, erro: '' });
  vigia = navigator.geolocation.watchPosition(
    ({ coords }) => mudar({ lugar: [coords.latitude, coords.longitude], precisao: Math.round(coords.accuracy), buscando: false, erro: '' }),
    e => {
      if (e.code === 1) { navigator.geolocation.clearWatch(vigia); vigia = null; }
      mudar({ buscando: false, erro: e.code === 1 ? 'A localização está bloqueada. Libere nas permissões do navegador.' : estado.lugar ? '' : 'Ainda não consegui achar você.' });
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
  );
}
// Com a tela apagada o GPS para, para não gastar bateria
document.addEventListener('visibilitychange', () => {
  if (document.hidden && vigia !== null) { navigator.geolocation.clearWatch(vigia); vigia = null; } else if (!document.hidden && (estado.lugar || estado.buscando)) acompanhar();
});
const assinar = f => (ouvintes.add(f), () => ouvintes.delete(f));
export const useLugar = () => useSyncExternalStore(assinar, () => estado);
export const lugarAtual = () => estado.lugar;
