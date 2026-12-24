import { useEffect, useRef } from 'react';
import { caixa } from './guardar.js';
import { TARIFA } from './tarifa.js';

export const viagem = caixa('ta-vindo:viagem', { linha: null, sentido: 0, sobe: null, desce: null, inicio: 0, avisado: false });
export const bilhete = caixa('ta-vindo:bilhete', { inicio: 0, embarques: 0 });

export const minutosDoBilhete = (b, agora = Date.now()) => Math.max(0, Math.ceil(TARIFA.horas * 60 - (agora - b.inicio) / 60000));

/** Conta o embarque: começa um período novo ou usa o que já está valendo. */
export function embarcar(agora = Date.now()) {
  const b = bilhete.ler();
  if (minutosDoBilhete(b, agora) > 0 && b.embarques < TARIFA.embarques) bilhete.mudar({ embarques: b.embarques + 1 });
  else bilhete.mudar({ inicio: agora, embarques: 1 });
}
export function comecar(linha, sentido, sobe, desce) {
  liberarSom();
  embarcar();
  viagem.mudar({ linha, sentido, sobe, desce, inicio: Date.now(), avisado: false });
  location.hash = '/viagem';
}
export const terminar = () => viagem.mudar({ linha: null, avisado: false });

let som;
/** O navegador só deixa tocar som depois de um toque na tela. */
export function liberarSom() {
  try { som ??= new (window.AudioContext || window.webkitAudioContext)(); som.resume(); } catch { /* sem som, ainda vibra */ }
}
export function tocar() {
  navigator.vibrate?.([600, 200, 600, 200, 900]);
  if (!som) return;
  for (let k = 0; k < 4; k++) {
    const o = som.createOscillator(), v = som.createGain(), t = som.currentTime + k * 0.4;
    o.frequency.value = k % 2 ? 1175 : 880;
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(0.7, t + 0.03);
    v.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(v).connect(som.destination);
    o.start(t); o.stop(t + 0.36);
  }
}

/** Mantém a tela acesa: com ela apagada o navegador para o GPS e o alarme. */
export function useTelaAcesa(ligada) {
  const trava = useRef(null);
  useEffect(() => {
    if (!ligada || !navigator.wakeLock) return;
    const pedir = () => { if (!document.hidden) navigator.wakeLock.request('screen').then(t => { trava.current = t; }, () => {}); };
    pedir();
    document.addEventListener('visibilitychange', pedir);
    return () => { document.removeEventListener('visibilitychange', pedir); trava.current?.release(); };
  }, [ligada]);
}
