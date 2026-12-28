import { useSyncExternalStore } from 'react';
import { distancia, rumo as direcao } from './tempo.js';

// A localização acompanha a pessoa enquanto o aplicativo está aberto.
// `falta`: 'permissao' (bloqueada no navegador), 'gps' (desligado no aparelho) ou null.
let estado = { lugar: null, precisao: null, velocidade: 0, rumo: null, quando: 0, falta: null, buscando: false };
let vigia = null, viajando = false;
const ouvintes = new Set();
const mudar = novo => { estado = { ...estado, ...novo }; ouvintes.forEach(f => f()); };

function recebeu({ coords: c, timestamp }) {
  const novo = [c.latitude, c.longitude], { lugar: velho, quando } = estado;
  const s = velho ? (timestamp - quando) / 1000 : 0, m = velho ? distancia(velho, novo) : 0;
  // Pulo grande demais é erro do GPS, não velocidade
  const conta = s > 0 && s < 20 && m > 4 ? m / s : 0, calculada = conta > 40 ? 0 : conta;
  const velocidade = Math.min(60, c.speed ?? calculada);
  const rumo = c.heading !== null && !Number.isNaN(c.heading) && velocidade > 1 ? c.heading : m > 8 ? direcao(velho, novo) : estado.rumo;
  mudar({ lugar: novo, precisao: Math.round(c.accuracy), velocidade, rumo, quando: timestamp || Date.now(), falta: null, buscando: false });
}
async function falhou(e) {
  parar();
  let falta = 'gps';
  if (e.code === 1) {
    // Permissão dada, mas o aparelho nega: a localização do celular está desligada
    const p = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
    falta = p?.state === 'granted' ? 'gps' : 'permissao';
  } else if (estado.lugar && Date.now() - estado.quando < 120000) falta = null;
  mudar({ falta, buscando: false });
  if (e.code !== 1) setTimeout(acompanhar, 4000);
}
function parar() { if (vigia !== null) navigator.geolocation.clearWatch(vigia); vigia = null; }

export function acompanhar() {
  if (vigia !== null) return;
  if (!navigator.geolocation) return mudar({ falta: 'gps' });
  if (!estado.lugar && !estado.falta) mudar({ buscando: true });
  vigia = navigator.geolocation.watchPosition(recebeu, falhou, { enableHighAccuracy: true, timeout: 20000, maximumAge: 1000 });
}
/** Na viagem o GPS continua ligado mesmo com a tela apagada, se o navegador deixar. */
export function emViagemAgora(sim) { viajando = sim; }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (!viajando) parar(); } else { parar(); acompanhar(); }
});
navigator.permissions?.query({ name: 'geolocation' }).then(p => { p.onchange = () => { parar(); if (p.state !== 'denied') acompanhar(); }; }, () => {});

const assinar = f => (ouvintes.add(f), () => ouvintes.delete(f));
export const useLugar = () => useSyncExternalStore(assinar, () => estado);
export const lugarAtual = () => estado.lugar;
