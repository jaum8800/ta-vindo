import { useEffect } from 'react';
import { parada, perto, useBase } from './dados.js';
import { acompanhar, useLugar } from './lugar.js';
import { usePontos } from './guardados.js';
import { chegadas, useAgora, useAoVivo } from './aovivo.js';

/** Tela preta com uma linha só. Tocar em qualquer lugar sai. */
export default function Discreto() {
  const b = useBase(), data = useAgora(), salvos = usePontos();
  const { lugar } = useLugar();
  useEffect(acompanhar, []);
  // O ponto mais perto; se ele estiver salvo, só as suas linhas
  const i = (lugar && perto(b, lugar, 1)[0]?.i) ?? b.porCodigo.get(salvos[0]?.codigo);
  const vivo = useAoVivo(i === undefined ? null : `/ponto/${b.p.codigo[i]}`);
  const minhas = salvos.find(s => s.codigo === b.p.codigo[i])?.linhas ?? [];
  const lista = i === undefined ? [] : chegadas(b, i, vivo, data).filter(c => !minhas.length || minhas.includes(c.linha.numero)).slice(0, 2);
  const min = c => (c.onibus[0] ? `${c.onibus[0].min} min` : c.tabela.length ? `~${c.tabela[0]} min` : 'sem ônibus');
  return (
    <button className="discreto" onClick={() => { location.hash = '/'; }} aria-label="Sair da tela discreta">
      <span>{lista.length ? lista.map(c => `${c.linha.numero} ${min(c)}`).join('   ') : 'Procurando'}<small>{i !== undefined && parada(b, i).nome}</small></span>
    </button>
  );
}
