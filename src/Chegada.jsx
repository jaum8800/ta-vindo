import { useEffect, useState } from 'react';
import { trajeto, useBase } from './dados.js';
import { agoraEmSP, comboio, distancia, minutosAPe, ondeEsta, pressa, relogio, transito } from './tempo.js';
import { useLugar } from './lugar.js';
import { marcarLinha } from './guardados.js';
import { letraSobre } from './regiao.js';
import { IconeCadeira, IconeEstrela } from './Icones.jsx';

/** Placa da linha. `ordem` numera os ônibus quando a viagem tem mais de um. */
export const Placa = ({ linha, cor = linha.cor, ordem }) => <b className="placa" style={{ '--cor': cor, '--letra': letraSobre(cor) }}>{ordem && <i>{ordem}º</i>}{linha.letreiro ?? linha.numero}</b>;

export function useTrajeto(linha, preciso = true) {
  const b = useBase();
  const [{ de, t }, mudar] = useState({});
  const existe = linha.i !== undefined;
  useEffect(() => {
    if (!preciso || !existe) return;
    let vivo = true;
    trajeto(b, linha).then(x => vivo && mudar({ de: linha, t: x }), () => vivo && mudar({ de: linha, t: false }));
    return () => { vivo = false; };
  }, [b, linha, preciso, existe]);
  return de === linha && existe ? t : null;
}

const NIVEL = { livre: 'Andando bem', lento: 'Mais lento que o normal', pesado: 'Trânsito pesado' };
export const metrosOuKm = m => (m < 950 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);

/** Onde o ônibus está em relação ao ponto e como está o caminho. */
export function caminho(sentido, traj, o, metros) {
  if (!traj || o.sinal.estado === 'perdido') return null;
  const onde = ondeEsta(traj.desenho, [o.lat, o.lon], metros);
  if (!onde) return null;
  if (onde.fora > 300) return { fora: true };
  const falta = Math.max(0, metros - onde.metros);
  return { falta, transito: transito(falta, o.min, sentido) };
}

function Situacao({ c, o }) {
  const t = useTrajeto(c.linha);
  if (o.sinal.estado === 'perdido') return <span className="nivel antigo">Sinal perdido há {o.sinal.min} min, pode não vir</span>;
  const antigo = o.sinal.estado === 'antigo' && <span className="nivel antigo">Sinal de {o.sinal.min} min atrás</span>;
  const x = c.linha.sentidos && caminho(c.linha.sentidos[c.sentido], t?.[c.sentido], o, c.metros);
  return (
    <>
      {antigo || <span className="vivo">{o.sinal.seg < 5 ? 'Ao vivo' : o.sinal.seg < 60 ? `Há ${o.sinal.seg} s` : `Há ${o.sinal.min} min`}</span>}
      {x?.fora && <span>Fora do trajeto normal</span>}
      {x && !x.fora && <span>a {metrosOuKm(x.falta)}</span>}
      {x?.transito && <span className={`nivel ${x.transito.nivel}`}>{NIVEL[x.transito.nivel]}, {x.transito.kmh} km/h</span>}
      {o.acessivel && <span className="acessivel" role="img" aria-label="Ônibus acessível"><IconeCadeira /></span>}
    </>
  );
}

function Tempo({ min, tabela }) {
  if (min === undefined) return <span className="tempo nada">Sem ônibus agora</span>;
  const longe = min >= 60;
  return (
    <span className={`tempo${tabela ? ' tabela' : ''}`}>
      {min < 1 ? <strong className="chegando">{tabela ? 'agora' : 'chegando'}</strong>
        : longe ? <strong>{relogio(agoraEmSP().minutos + min)}</strong> : <><strong>{min}</strong> min</>}
    </span>
  );
}

const AVISO = { corre: 'Dá tempo se você correr', saia: 'Saia agora que dá tempo' };

export default function Chegada({ c, codigo, vivo, minha, comEstrela, lugarDoPonto, escolher, escolhida, children }) {
  const { lugar } = useLugar();
  const [o, ...outros] = c.onibus;
  const depois = (o ? outros.map(x => x.min) : c.tabela.slice(1)).slice(0, 2);
  const primeiro = o ? o.min : c.tabela[0];
  const metros = lugar && lugarDoPonto ? distancia(lugar, lugarDoPonto) : null;
  const urgente = o && o.sinal.estado !== 'perdido' ? pressa(o.min, metros) : null;
  const atras = comboio(c.onibus);
  const conteudo = (
    <>
      <Placa linha={c.linha} />
      <span className="destino">{c.destino}</span>
      <Tempo min={primeiro} tabela={!o || o.sinal.estado === 'perdido'} />
      <span className="detalhe">
        {o ? <Situacao c={c} o={o} /> : c.tabela.length > 0 && vivo.dados && <span>Pela tabela, nenhum GPS a caminho</span>}
        {depois.length > 0 && primeiro < 60 && <span className="depois">depois {depois.map(m => (m >= 60 ? relogio(agoraEmSP().minutos + m) : m)).join(' e ')}{depois.at(-1) < 60 && ' min'}</span>}
      </span>
      {urgente && <span className={`pressa ${urgente}`}>{AVISO[urgente]}, são {minutosAPe(metros)} min a pé</span>}
      {atras && <span className="colado">Tem outro {atras.min - o.min < 1 ? 'colado' : `${atras.min - o.min} min atrás`}. O segundo costuma vir mais vazio</span>}
    </>
  );
  return (
    <li className={`chegada${escolhida ? ' escolhida' : ''}`}>
      {escolher && c.linha.i !== undefined ? <button className="abre" aria-pressed={!!escolhida} onClick={() => escolher(c)}>{conteudo}</button> : c.linha.i !== undefined ? <a href={`#/linha/${c.linha.numero}/${c.sentido}?ponto=${codigo}`}>{conteudo}</a> : <div>{conteudo}</div>}
      {comEstrela && (
        <button className={`estrela${minha ? ' sim' : ''}`} aria-pressed={minha} aria-label={`Minha linha: ${c.linha.numero}`} onClick={() => marcarLinha(codigo, c.linha.numero)}>
          <IconeEstrela cheia={minha} />
        </button>
      )}
      {children}
    </li>
  );
}

export function Aviso({ vivo }) {
  if (vivo.desligado) return <p className="tabela-aviso">Horários da tabela da SPTrans</p>;
  if (vivo.erro) return <p className="aviso">{vivo.dados ? 'A SPTrans demorou para responder. Tentando de novo.' : 'Sem resposta da SPTrans agora. Mostrando os horários da tabela.'}</p>;
  return null;
}
