import { ajustes } from './ajustes.js';

// Som, vibração, aviso fixo e o que dá para manter com a tela apagada em um aplicativo web.
let som, silencio, avisoFechado = false, ultimo = '';

/** O navegador só libera som depois de um toque. */
export function liberarSom() {
  try { som ??= new (window.AudioContext || window.webkitAudioContext)(); som.resume(); } catch { /* sem som, ainda vibra */ }
}
export function tocar() {
  navigator.vibrate?.([700, 200, 700, 200, 1000]);
  if (!som) return;
  som.resume();
  for (let k = 0; k < 4; k++) {
    const o = som.createOscillator(), v = som.createGain(), t = som.currentTime + k * 0.4;
    o.frequency.value = k % 2 ? 1175 : 880;
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(0.8, t + 0.03);
    v.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(v).connect(som.destination);
    o.start(t); o.stop(t + 0.36);
  }
}

/** 20 segundos quase mudos, em repetição: é o que impede o celular de congelar o aplicativo. */
function audioMudo() {
  const n = 8000 * 20, v = new DataView(new ArrayBuffer(44 + n));
  const escrever = (p, t) => [...t].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  escrever(0, 'RIFF'); v.setUint32(4, 36 + n, true); escrever(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); escrever(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128 + (i % 200 === 0 ? 1 : 0));
  return URL.createObjectURL(new Blob([v], { type: 'audio/wav' }));
}
export function manterLigado() {
  liberarSom();
  avisoFechado = false;
  ultimo = '';
  if (!ajustes.ler().fundo) return;
  if (!silencio) { silencio = new Audio(audioMudo()); silencio.loop = true; }
  silencio.play().catch(() => {});
}

export const podeAvisar = () => 'Notification' in window;
export async function pedirAviso() {
  ajustes.mudar({ pediuAviso: true });
  if (!podeAvisar() || Notification.permission !== 'default') return podeAvisar() && Notification.permission === 'granted';
  return (await Notification.requestPermission()) === 'granted';
}
const base = () => ({ icon: './icones/icone-192.png', badge: './icones/selo.png', lang: 'pt-BR' });
async function mostrarAviso(titulo, opcoes) {
  if (!podeAvisar() || Notification.permission !== 'granted') return;
  const r = await navigator.serviceWorker?.getRegistration();
  await r?.showNotification(titulo, { ...base(), ...opcoes });
}

/** Aviso que fica na barra do celular e troca de texto no lugar, sem apitar de novo. */
export function avisoFixo(titulo, corpo) {
  if ('mediaSession' in navigator && silencio && !silencio.paused) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: titulo, artist: corpo, album: 'Tá Vindo', artwork: [{ src: './icones/icone-512.png', sizes: '512x512', type: 'image/png' }] });
  }
  if (avisoFechado || ultimo === titulo + corpo) return;
  ultimo = titulo + corpo;
  mostrarAviso(titulo, { body: corpo, tag: 'viagem', silent: true, requireInteraction: true, data: '#/viagem' });
}
export const avisoAlarme = (titulo, corpo) => mostrarAviso(titulo, { body: corpo, tag: 'alarme', renotify: true, requireInteraction: true, vibrate: [700, 200, 700, 200, 1000, 200, 1000], data: '#/viagem' });

export async function desligar() {
  silencio?.pause();
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
  const r = await navigator.serviceWorker?.getRegistration();
  (await r?.getNotifications())?.forEach(n => n.close());
}
navigator.serviceWorker?.addEventListener('message', e => { if (e.data === 'aviso-fechado') avisoFechado = true; });
