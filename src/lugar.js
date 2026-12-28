import { useSyncExternalStore } from 'react';
import { distancia, rumo as direcao } from './tempo.js';

// A localização acompanha a pessoa enquanto o aplicativo está aberto.
// `falta`: 'permissao' (bloqueada no navegador), 'gps' (desligado no aparelho) ou null.
let estado = { lugar: null, precisao: null, velocidade: 0, rumo: null, quando: 0, falta: null, buscando: false };
let vigia = null, viajando = false, ouvido = Date.now();
const ouvintes = new Set();
const mudar = novo => { estado = { ...estado, ...novo }; ouvintes.forEach(f => f()); };

function recebeu({ coords: c, timestamp }) {
  ouvido = Date.now();
  const novo = [c.latitude, c.longitude], { lugar: velho, quando } = estado;
  const s = velho ? (timestamp - quando) / 1000 : 0, m = velho ? distancia(velho, novo) : 0;
  // Pulo grande demais é erro do GPS, não velocidade
  const conta = s > 0 && s < 20 && m > 4 ? m / s : 0, calculada = conta > 40 ? 0 : conta;
  const velocidade = Math.min(60, c.speed ?? calculada);
  const rumo = c.heading !== null && !Number.isNaN(c.heading) && velocidade > 1 ? c.heading : m > 8 ? direcao(velho, novo) : estado.rumo;
  mudar({ lugar: novo, precisao: Math.round(c.accuracy), velocidade, rumo, quando: timestamp || Date.now(), falta: null, buscando: false });
}
// Sem posição confiável, a bolinha sai do mapa em vez de ficar parada no lugar antigo
const perder = falta => mudar({ lugar: null, precisao: null, velocidade: 0, rumo: null, falta, buscando: false });

async function falhou(e) {
  parar();
  if (e.code === 1) {
    // Permissão dada, mas o aparelho nega: a localização do celular está desligada
    const p = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
    perder(p?.state === 'granted' ? 'gps' : 'permissao');
  } else if (Date.now() - ouvido > SUMIU) perder('gps');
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

// O navegador nem sempre avisa quando a pessoa liga ou desliga a localização do celular.
// Por isso o aplicativo confere sozinho: pergunta de novo se ficou sem notícia.
const SUMIU = 25000;
let conferindo = false;
function conferir() {
  if (document.hidden || conferindo || !navigator.geolocation || estado.falta === 'permissao') return;
  if (vigia !== null && Date.now() - ouvido < 10000) return;
  conferindo = true;
  const fim = f => x => { conferindo = false; f(x); };
  navigator.geolocation.getCurrentPosition(fim(p => { recebeu(p); parar(); acompanhar(); }), fim(falhou), { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 });
}
setInterval(conferir, 5000);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (!viajando) parar(); } else { parar(); if (estado.falta !== 'permissao') acompanhar(); conferir(); }
});
navigator.permissions?.query({ name: 'geolocation' }).then(p => {
  p.onchange = () => { parar(); if (p.state === 'denied') perder('permissao'); else { mudar({ falta: null }); acompanhar(); } };
}, () => {});

const assinar = f => (ouvintes.add(f), () => ouvintes.delete(f));
export const useLugar = () => useSyncExternalStore(assinar, () => estado);
export const lugarAtual = () => estado.lugar;
