import { useEffect, useState } from 'react';
import { SERVIDOR } from './config.js';
import { passamEm } from './dados.js';
import { agoraEmSP, faltam, programados, sinal } from './tempo.js';

const A_CADA = 15000;

/** Busca de novo a cada 15 segundos, e para quando a tela está escondida. */
export function useAoVivo(caminho) {
  const [estado, mudar] = useState({ caminho: null });
  useEffect(() => {
    if (!SERVIDOR || !caminho) return;
    let vivo = true, espera, corte;
    async function buscar() {
      clearTimeout(espera);
      if (document.hidden) return;
      corte = new AbortController();
      const limite = setTimeout(() => corte.abort(), 12000);
      try {
        const r = await fetch(SERVIDOR + caminho, { signal: corte.signal });
        if (!r.ok) throw new Error();
        const dados = await r.json();
        if (vivo) mudar({ caminho, dados, quando: Date.now() });
      } catch {
        // Mantém a última resposta por até 1 minuto; depois disso ela engana mais do que ajuda
        if (vivo) mudar(e => (e.caminho === caminho && Date.now() - e.quando < 60000 ? { ...e, erro: true } : { caminho, erro: true }));
      }
      clearTimeout(limite);
      if (vivo) { clearTimeout(espera); espera = setTimeout(buscar, A_CADA); }
    }
    const voltou = () => { if (!document.hidden) buscar(); };
    buscar();
    document.addEventListener('visibilitychange', voltou);
    return () => { vivo = false; clearTimeout(espera); corte?.abort(); document.removeEventListener('visibilitychange', voltou); };
  }, [caminho]);
  if (!SERVIDOR) return { desligado: true };
  return estado.caminho === caminho ? estado : { carregando: true };
}

/** Relógio que redesenha a tela a cada 15 segundos. */
export function useAgora() {
  const [agora, mudar] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => mudar(new Date()), A_CADA);
    return () => clearInterval(t);
  }, []);
  return agora;
}

/** Junta o tempo real com o horário programado, uma entrada por linha. */
export function chegadas(b, i, vivo, data) {
  const agora = agoraEmSP(data);
  const passam = passamEm(b, i);
  const usados = new Set();
  // Ônibus que parou de mandar GPS vai para o fim: ele pode não vir
  const some = o => (o.sinal.estado === 'perdido' ? 500 : 0) + o.min;
  const arrumar = lista => lista
    .map(o => ({ ...o, min: faltam(o.chega, vivo.dados.hora), sinal: sinal(o.visto, data) }))
    .sort((x, y) => some(x) - some(y));
  const lista = passam.map(({ linha, sentido, metros }) => {
    const irmas = passam.filter(p => p.linha === linha).length;
    // Se só um sentido passa aqui, o número da linha basta
    const achado = vivo.dados?.linhas.find(l => l.letreiro === linha.numero && (irmas === 1 || l.sentido === sentido));
    if (achado) usados.add(achado);
    const onibus = arrumar(achado?.onibus ?? []);
    return { linha, sentido, metros, destino: linha.sentidos[sentido][0], onibus, tabela: programados(linha.sentidos[sentido], metros, agora) };
  });
  // Linha nova que a SPTrans já informa ao vivo, mas que ainda não está nos nossos dados
  for (const l of vivo.dados?.linhas ?? []) {
    if (usados.has(l) || lista.some(x => x.linha.numero === l.letreiro)) continue;
    lista.push({
      linha: { numero: l.letreiro, cor: '#5b6673' }, sentido: l.sentido, destino: l.destino, tabela: [],
      onibus: arrumar(l.onibus)
    });
  }
  const peso = c => (c.onibus.length ? some(c.onibus[0]) : c.tabela.length ? 1000 + c.tabela[0] : 9999);
  return lista.sort((x, y) => peso(x) - peso(y));
}
