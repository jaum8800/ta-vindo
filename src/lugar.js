import { useSyncExternalStore } from 'react';

// A localização só é pedida quando a pessoa toca no botão, e não sai do aparelho.
let estado = { lugar: null, erro: '', buscando: false };
const ouvintes = new Set();
const mudar = novo => { estado = { ...estado, ...novo }; ouvintes.forEach(f => f()); };

export function pedir() {
  if (!navigator.geolocation) return mudar({ erro: 'Este navegador não informa a localização.' });
  mudar({ buscando: true, erro: '' });
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => mudar({ lugar: [coords.latitude, coords.longitude], buscando: false }),
    e => mudar({ buscando: false, erro: e.code === 1 ? 'A localização está bloqueada. Libere nas permissões do navegador.' : 'Não consegui achar você agora. Tente de novo.' }),
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
  );
}
const assinar = f => (ouvintes.add(f), () => ouvintes.delete(f));
export const useLugar = () => ({ ...useSyncExternalStore(assinar, () => estado), pedir });
