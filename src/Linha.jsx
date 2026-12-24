import { useEffect, useRef, useState } from 'react';
import { parada, useBase } from './dados.js';
import { useAgora, useAoVivo } from './aovivo.js';
import { agoraEmSP, ondeEsta, relogio, rodaNoDia, sinal } from './tempo.js';
import { Aviso, Placa, useTrajeto } from './Chegada.jsx';
import MapaBase, { L, marcaOnibus } from './MapaBase.jsx';
import Voltar from './Voltar.jsx';
import { IconeOnibus, IconeTrocar } from './Icones.jsx';

function Desenho({ linha, t, carros, foco, b }) {
  const mapa = useRef(null);
  const camada = useRef(null);
  const [pronto, avisar] = useState(false);
  useEffect(() => {
    if (!pronto) return;
    const m = mapa.current;
    const g = L.layerGroup().addTo(m);
    L.polyline(t.desenho, { color: '#fff', weight: 9, opacity: 0.9, interactive: false }).addTo(g);
    const rota = L.polyline(t.desenho, { color: linha.cor, weight: 5, interactive: false }).addTo(g);
    for (const i of t.pontos) {
      const p = parada(b, i), aqui = i === foco;
      L.circleMarker(p.lugar, { radius: aqui ? 9 : 4, weight: aqui ? 4 : 2, color: aqui ? '#e5343d' : linha.cor, fillColor: '#fff', fillOpacity: 1 })
        .bindTooltip(p.nome).on('click', () => { location.hash = `/ponto/${p.codigo}`; }).addTo(g);
    }
    if (foco !== undefined && t.pontos.includes(foco)) m.setView(parada(b, foco).lugar, 15);
    else m.fitBounds(rota.getBounds(), { padding: [18, 18] });
    return () => g.remove();
  }, [pronto, t, linha, foco, b]);
  useEffect(() => {
    if (!pronto) return;
    camada.current ??= L.layerGroup().addTo(mapa.current);
    camada.current.clearLayers();
    for (const o of carros) {
      L.marker([o.lat, o.lon], { icon: marcaOnibus(linha.cor, '', o.sinal.estado !== 'bom'), title: `Ônibus ${o.id}`, zIndexOffset: 500 })
        .bindTooltip(`Ônibus ${o.id}${o.sinal.min ? `, visto há ${o.sinal.min} min` : ''}`).addTo(camada.current);
    }
  }, [pronto, carros, linha]);
  return <MapaBase centro={t.desenho[0]} zoom={14} rotulo={`Trajeto da linha ${linha.numero}`}
    pronto={m => { mapa.current = m; avisar(true); return () => { avisar(false); camada.current = null; }; }} />;
}

function resumo(sentido, agora) {
  const [, servico, , , intervalos] = sentido;
  if (!rodaNoDia(servico, agora.dia)) return 'Não roda hoje.';
  const h = Math.floor(agora.minutos / 60), i = intervalos[h];
  if (i) return `Neste horário sai um a cada ${Math.round(i / 60)} min, pela tabela.`;
  const proxima = intervalos.findIndex((x, k) => k > h && x);
  return proxima > 0 ? `Fora de operação agora. Volta às ${relogio(proxima * 60)}.` : 'Já encerrou por hoje.';
}

export default function Linha({ linha, sentido: pedido, ponto }) {
  const b = useBase();
  const s = linha.sentidos[pedido] ? pedido : 1 - pedido;
  const t = useTrajeto(linha);
  const data = useAgora();
  const vivo = useAoVivo(`/linha/${linha.numero}/${s}`);
  const carros = (vivo.dados?.onibus ?? []).map(o => ({ ...o, sinal: sinal(o.visto, data) })).filter(o => o.sinal.estado !== 'perdido');
  const x = t?.[s];
  const foco = useRef(null);
  useEffect(() => { foco.current?.scrollIntoView({ block: 'nearest' }); }, [x]);

  // Encaixa cada ônibus entre dois pontos da lista
  const depoisDe = new Map();
  if (x) {
    for (const o of carros) {
      const onde = ondeEsta(x.desenho, [o.lat, o.lon]);
      if (!onde || onde.fora > 300) continue;
      const k = Math.max(0, x.metros.findLastIndex(m => m <= onde.metros));
      depoisDe.set(k, (depoisDe.get(k) ?? 0) + 1);
    }
  }
  return (
    <div className="tela linha-tela" style={{ '--cor': linha.cor }}>
      <Voltar />
      <header className="linha-topo">
        <Placa linha={linha} />
        <h1><small>Sentido</small>{linha.sentidos[s][0]}</h1>
        {linha.sentidos[1 - s] && <a className="botao" href={`#/linha/${linha.numero}/${1 - s}`} onClick={e => { e.preventDefault(); location.replace(e.currentTarget.href); }} aria-label={`Trocar para o sentido ${linha.sentidos[1 - s][0]}`}><IconeTrocar />Trocar</a>}
      </header>
      <div className="linha-mapa">{x ? <Desenho key={s} linha={linha} t={x} carros={carros} foco={ponto} b={b} /> : <div className="mapa" />}</div>
      <p className="resumo">
        {vivo.dados && <b>{carros.length === 0 ? 'Nenhum ônibus com GPS agora. ' : `${carros.length} ônibus na rua. `}</b>}
        {resumo(linha.sentidos[s], agoraEmSP(data))} {linha.sentidos[s][2] > 0 && `A viagem inteira leva uns ${linha.sentidos[s][2]} min.`}
      </p>
      <Aviso vivo={vivo} />
      {t === false && <p className="aviso">Não consegui baixar o trajeto. Confira a internet.</p>}
      {x && (
        <ol className="paradas">
          {x.pontos.map((i, k) => {
            const p = parada(b, i), n = depoisDe.get(k);
            return (
              <li key={k} className={i === ponto ? 'aqui' : undefined} ref={i === ponto ? foco : undefined}>
                <a href={`#/ponto/${p.codigo}`}>{p.nome}{i === ponto && <small>Seu ponto</small>}</a>
                {n && <span className="na-rota"><IconeOnibus />{n > 1 ? `${n} ônibus aqui perto` : 'Ônibus aqui perto'}</span>}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
