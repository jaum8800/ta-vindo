import { useSyncExternalStore } from 'react';

// Para onde o celular aponta, quando ele tem bússola.
let rumo = null, ligada = false;
const ouvintes = new Set();
function ler(e) {
  const g = e.webkitCompassHeading ?? (e.absolute && e.alpha !== null ? 360 - e.alpha : null);
  if (g === null || g === undefined || Number.isNaN(g)) return;
  const novo = (g + (screen.orientation?.angle ?? 0)) % 360;
  if (rumo !== null && Math.abs(((novo - rumo + 540) % 360) - 180) < 6) return;
  rumo = novo;
  ouvintes.forEach(f => f());
}
/** No iPhone precisa ser chamado depois de um toque. */
export async function ligarBussola() {
  if (ligada) return;
  try { if (window.DeviceOrientationEvent?.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') return; } catch { return; }
  ligada = true;
  addEventListener('ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', ler);
}
if (!window.DeviceOrientationEvent?.requestPermission) ligarBussola();
const assinar = f => (ouvintes.add(f), () => ouvintes.delete(f));
export const useBussola = () => useSyncExternalStore(assinar, () => rumo);
