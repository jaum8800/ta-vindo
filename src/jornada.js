import { useEffect, useRef, useState } from 'react';
import { caixa } from './guardar.js';
import { TARIFA } from './tarifa.js';
import { faltamPontos, ondeEsta } from './tempo.js';
import { desligar, manterLigado, pedirAviso } from './fundo.js';
import { ligarBussola } from './bussola.js';
import { emViagemAgora } from './lugar.js';

// Uma jornada tem pernas: { tipo: 'pe' | 'carro' | 'moto', de, para, caminho } ou
// { tipo: 'onibus', linha, sentido, sobe, desce }. `atual` é a perna de agora.
const NADA = { modo: null, destino: null, pernas: [], atual: 0, dentro: false, desde: 0, avisado: false, chegou: false };
export const jornada = caixa('ta-vindo:jornada', NADA);
export const bilhete = caixa('ta-vindo:bilhete', { inicio: 0, embarques: 0 });
export const minutosDoBilhete = (b, agora = Date.now()) => Math.max(0, Math.ceil(TARIFA.horas * 60 - (agora - b.inicio) / 60000));

/** Conta o embarque: começa um período novo ou usa o que já está valendo. */
export function embarcar(agora = Date.now()) {
  const b = bilhete.ler();
  if (minutosDoBilhete(b, agora) > 0 && b.embarques < TARIFA.embarques) bilhete.mudar({ embarques: b.embarques + 1 });
  else bilhete.mudar({ inicio: agora, embarques: 1 });
}

/** Chamar dentro de um toque: é ele que libera som, bússola e avisos. */
export function iniciar(modo, destino, pernas, dentro = false) {
  manterLigado();
  ligarBussola();
  pedirAviso();
  emViagemAgora(true);
  if (dentro) embarcar();
  jornada.mudar({ ...NADA, modo, destino, pernas, dentro, desde: Date.now() });
  location.hash = '/viagem';
}
export function encerrar() {
  emViagemAgora(false);
  desligar();
  jornada.mudar(NADA);
}
if (jornada.ler().modo) emViagemAgora(true);

export const entrou = (cobra = true) => { if (cobra) embarcar(); jornada.mudar({ dentro: true, desde: Date.now(), avisado: false }); };
export function proxima() {
  const j = jornada.ler();
  if (j.atual + 1 >= j.pernas.length) jornada.mudar({ chegou: true });
  else jornada.mudar({ atual: j.atual + 1, dentro: false, avisado: false, desde: Date.now() });
}

/**
 * Quanto falta na perna. `geo`: { desenho, inicio, fim, segundos, metros[] dos pontos }.
 * Sem GPS recente, calcula pelo tempo, para o alarme funcionar com a tela apagada.
 */
export function medirPerna(geo, lugar, quando, ultimo, agora) {
  const total = geo.fim - geo.inicio, media = Math.max(0.3, total / Math.max(1, geo.segundos));
  let andou = null, fora = 0, estimado = false;
  if (lugar && agora - quando < 45000) {
    const o = ondeEsta(geo.desenho, lugar, geo.fim + 400);
    if (o) { fora = o.fora; andou = o.metros; }
  }
  if (andou === null && ultimo) { andou = Math.min(geo.fim, ultimo.andou + ((agora - ultimo.em) / 1000) * media); estimado = true; }
  if (andou === null) return null;
  const falta = Math.max(0, geo.fim - andou);
  return { andou, falta, fora, estimado, segundos: falta / media, pontos: geo.metros ? faltamPontos(geo.metros, andou, geo.fim) : null };
}

/** Relógio próprio da viagem, mais rápido que o do resto do aplicativo. */
export function useBatida(ms = 1000) {
  const [agora, mudar] = useState(Date.now);
  useEffect(() => { const t = setInterval(() => mudar(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return agora;
}

/** Tela acesa durante a viagem. */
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
