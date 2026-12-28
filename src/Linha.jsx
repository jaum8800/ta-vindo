import { useEffect, useMemo, useRef } from 'react';
import { parada, useBase } from './dados.js';
import { useAgora, useAoVivo } from './aovivo.js';
import { agoraEmSP, circula, emViagem, instante, ondeEsta, relogio, rodaNoDia, sinal } from './tempo.js';
import { enquadrar, useCena } from './cena.js';
import { Placa, useTrajeto } from './Chegada.jsx';
import { ligacao } from './ligacao.js';
import { veiculo } from './veiculo.js';
import Situacao from './Situacao.jsx';
import { situacaoDa, useSituacao } from './situacao.js';
import Frota from './Frota.jsx';
import { IconeOnibus, IconeTrocar } from './Icones.jsx';

function resumo(sentido, agora) {
  const [, servico, , , intervalos] = sentido;
  if (!rodaNoDia(servico, agora.dia)) return 'Não roda hoje.';
  const h = Math.floor(agora.minutos / 60), i = intervalos[h];
  if (i) return `Sai um a cada ${Math.round(i / 60)} min.`;
  const proxima = intervalos.findIndex((x, k) => k > h && x);
  return proxima > 0 ? `Fora de operação. Volta às ${relogio(proxima * 60)}.` : 'Já encerrou por hoje.';
}

export default function Linha({ linha, sentido: s, ponto }) {
  const b = useBase(), data = useAgora(), foco = useRef(null);
  const x = useTrajeto(linha)?.[s];
  const trilho = linha.modo !== 'onibus';
  const situacao = useSituacao(trilho);
  const vivo = useAoVivo(trilho ? null : `/linha/${linha.numero}/${s}`);
  const carros = useMemo(() => vivo.dados?.onibus.filter(o => sinal(o.visto).estado !== 'perdido'), [vivo.dados]);
  useCena({ ponto: ponto ?? null, linhas: x ? [{ tipo: 'onibus', forma: x.desenho, cor: linha.cor }] : [], paradas: x ? x.pontos.map(i => ({ lugar: parada(b, i).lugar, cor: linha.cor })) : [] }, [x, ponto]);
  useEffect(() => { if (x) { enquadrar(x.desenho); foco.current?.scrollIntoView({ block: 'nearest' }); } }, [x]);
  const depoisDe = new Map();
  if (x && !trilho) {
    const onde = carros ? carros.map(o => ondeEsta(x.desenho, [o.lat, o.lon])).filter(o => o && o.fora < 300).map(o => o.metros) : emViagem(linha.sentidos[s], instante(data)).map(o => o.metros);
    for (const m of onde) { const k = Math.max(0, x.metros.findLastIndex(y => y <= m)); depoisDe.set(k, (depoisDe.get(k) ?? 0) + 1); }
  }
  return (
    <div className="tela" style={{ '--cor': linha.cor }}>
      <header className="linha-topo"><Placa linha={linha} /><h1><small>{trilho && `${veiculo(linha).nome}, ${linha.nome}. `}Sentido</small>{linha.sentidos[s][0]}</h1>
        {linha.sentidos[1 - s] && <a className="redondo" href={`#/linha/${linha.numero}/${1 - s}`} onClick={e => { e.preventDefault(); location.replace(e.currentTarget.href); }} aria-label={`Trocar para o sentido ${linha.sentidos[1 - s][0]}`}><IconeTrocar /></a>}
      </header>
      <Situacao s={situacaoDa(situacao, linha)} />
      <p className="resumo">{resumo(linha.sentidos[s], agoraEmSP(data))} {circula(linha.sentidos[s])}.{linha.sentidos[s][2] > 0 && ` Viagem inteira em uns ${linha.sentidos[s][2]} min.`}</p>
      {!carros && !trilho && <p className="tabela-aviso">Ônibus na posição prevista pela tabela, não pelo GPS</p>}
      {x && <ol className="paradas">{x.pontos.map((i, k) => {
        const p = parada(b, i), n = depoisDe.get(k);
        return <li key={k} className={i === ponto ? 'aqui' : undefined} ref={i === ponto ? foco : undefined}><a href={trilho ? ligacao(p.nome, p.lugar) : `#/ponto/${p.codigo}`}>{p.nome}{i === ponto && <small>Seu ponto</small>}</a>{n && <span className="na-rota"><IconeOnibus />{carros ? 'Ônibus aqui perto' : 'Ônibus previsto aqui'}</span>}</li>;
      })}</ol>}
      {!trilho && <Frota linha={linha} sentido={s} ao_vivo={carros} />}
    </div>
  );
}
