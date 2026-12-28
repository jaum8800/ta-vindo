import { useEffect, useState } from 'react';
import { SERVIDOR } from './config.js';
import { agoraEmSP, relogio } from './tempo.js';

// Situação das linhas de trem e metrô, publicada pela CPTM e lida pelo servidor do aplicativo.
const CHAVE = 'ta-vindo:trilhos', VALE = 120_000;
let pedido = null, ultimo = null;

const guardado = () => {
  try { ultimo ??= JSON.parse(sessionStorage.getItem(CHAVE)); } catch { /* sem armazenamento */ }
  return ultimo && Date.now() - ultimo.em < VALE ? ultimo.dados : null;
};
/** Busca a situação no máximo uma vez a cada 2 minutos. Sem resposta, devolve null e o aplicativo segue normal. */
export function buscarSituacao() {
  const pronto = guardado();
  if (pronto) return Promise.resolve(pronto);
  if (!SERVIDOR) return Promise.resolve(null);
  pedido ??= fetch(`${SERVIDOR}/api/trilhos/status`, { signal: AbortSignal.timeout(8000) })
    .then(r => (r.ok ? r.json() : null))
    .then(dados => {
      if (!dados?.disponivel) return null;
      ultimo = { em: Date.now(), dados };
      try { sessionStorage.setItem(CHAVE, JSON.stringify(ultimo)); } catch { /* sem espaço */ }
      return dados;
    }, () => null)
    .finally(() => { pedido = null; });
  return pedido;
}
/** Situação para usar na tela. Só busca quando `preciso`, e confere de novo a cada 2 minutos. */
export function useSituacao(preciso = true) {
  const [dados, mudar] = useState(guardado);
  useEffect(() => {
    if (!preciso) return;
    let vivo = true;
    const ver = () => { if (!document.hidden) buscarSituacao().then(d => vivo && mudar(d)); };
    ver();
    const x = setInterval(ver, VALE + 1000);
    return () => { vivo = false; clearInterval(x); };
  }, [preciso]);
  return dados;
}

/** O que há de errado na linha, ou null se está normal, se é ônibus ou se não se sabe. */
export function situacaoDa(dados, linha) {
  if (!dados?.disponivel || !linha || linha.modo === 'onibus') return null;
  const numero = Number(String(linha.letreiro).replace(/\D/g, ''));
  const s = dados.linhas.find(l => l.numero === numero);
  return s && s.nivel !== 'normal' ? s : null;
}
/** Linhas paradas ou fechadas agora, sem repetir. Informação velha não conta. */
export const graves = (dados, linhas) => [...new Set(linhas.map(l => situacaoDa(dados, l)))].filter(s => s && !s.defasado && ['grave', 'encerrada'].includes(s.nivel));

/** "às 14:30" ou "em 26/12 às 19:45", no horário de São Paulo. */
export function quandoFoi(iso) {
  const d = agoraEmSP(new Date(iso)), hoje = agoraEmSP();
  return `${d.dia === hoje.dia ? '' : `em ${d.dia.slice(8)}/${d.dia.slice(5, 7)} `}às ${relogio(d.minutos)}`;
}
