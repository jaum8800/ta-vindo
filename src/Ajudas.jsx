import { useEffect, useState } from 'react';
import { estacoes, parada, passamEm, useBase } from './dados.js';
import { alternativas, noturnas } from './rotas.js';
import { agoraEmSP, distancia, minutosAPe } from './tempo.js';
import { lugares } from './ajustes.js';
import { bilhete, minutosDoBilhete } from './viagem.js';
import { TARIFA } from './tarifa.js';
import { Placa } from './Chegada.jsx';

const melhor = c => (c.onibus.length && c.onibus[0].sinal.estado !== 'perdido' ? c.onibus[0].min : c.tabela[0]);

/** Outra linha do mesmo ponto que vai para o mesmo lugar, quando a sua demora. */
export function Alternativa({ i, c, lista }) {
  const b = useBase();
  const demora = melhor(c);
  if (demora !== undefined && demora <= 20) return null;
  const servem = alternativas(b, i, c.linha, c.sentido);
  const outra = lista.find(x => servem.includes(`${x.linha.numero}/${x.sentido}`) && melhor(x) !== undefined && melhor(x) + 5 < (demora ?? 999));
  if (!outra) return null;
  return <li className="alternativa">A {c.linha.numero} {demora === undefined ? 'não está rodando' : 'vai demorar'}. <a href={`#/linha/${outra.linha.numero}/${outra.sentido}`}><Placa linha={outra.linha} /></a> passa em {melhor(outra)} min e vai para o mesmo lugar.</li>;
}

export const mapaAPe = l => `https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=${l.join(',')}`;
export const uber = (l, nome) => `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[latitude]=${l[0]}&dropoff[longitude]=${l[1]}&dropoff[nickname]=${encodeURIComponent(nome)}`;

/** Aparece quando nada passa nos próximos 25 minutos. */
export function PlanoB({ i, lista, data }) {
  const b = useBase();
  const { casa } = lugares.usar();
  const [trens, mudar] = useState([]);
  const tempos = lista.map(melhor).filter(m => m !== undefined);
  const precisa = !tempos.length || Math.min(...tempos) > 25;
  useEffect(() => { if (precisa) estacoes().then(mudar, () => {}); }, [precisa]);
  if (!precisa) return null;
  const { lugar } = parada(b, i);
  const n = noturnas(b, lugar, agoraEmSP(data));
  const trem = trens.map(e => ({ nome: e[0], linhas: e[3], l: [e[1] / 1e5, e[2] / 1e5] })).map(e => ({ ...e, m: distancia(lugar, e.l) })).sort((x, y) => x.m - y.m)[0];
  return (
    <section className="plano-b">
      <h3>{tempos.length ? `O próximo só em ${Math.min(...tempos)} min` : 'Nenhum ônibus aqui agora'}</h3>
      {n.map(x => <a key={x.linha.numero + x.sentido} className="opcao" href={`#/ponto/${b.p.codigo[x.i]}`}><Placa linha={x.linha} /><span>{x.linha.sentidos[x.sentido][0]}<small>Noturno, em {x.min} min, {parada(b, x.i).nome}</small></span></a>)}
      {trem && trem.m < 4000 && <a className="opcao" href={mapaAPe(trem.l)} target="_blank" rel="noreferrer"><b>{trem.linhas[0].startsWith('Metrô') ? 'Metrô' : 'Trem'}</b><span>Estação {trem.nome}<small>{minutosAPe(trem.m)} min a pé. Confira se ainda está aberta</small></span></a>}
      <a className="opcao" href={casa ? uber(casa.lugar, casa.nome) : 'https://m.uber.com/ul/?action=setPickup&pickup=my_location'} target="_blank" rel="noreferrer"><b>Uber</b><span>{casa ? 'Ir para casa' : 'Pedir um carro'}<small>{casa ? 'Abre com o destino preenchido' : 'Salve sua casa em Ir para já abrir com o destino'}</small></span></a>
    </section>
  );
}

export function Bilhete({ data, completo }) {
  const b = bilhete.usar();
  const min = minutosDoBilhete(b, data.getTime());
  if (!min || !b.embarques) return null;
  const restam = TARIFA.embarques - b.embarques;
  return (
    <section className="bilhete">
      <b>{Math.floor(min / 60)}h{String(min % 60).padStart(2, '0')}</b>
      <span>{restam > 0 ? `Ainda dá para pegar ${restam} ônibus sem pagar de novo` : 'Os 4 ônibus já foram usados'}{completo && <small>Vale para Bilhete Único comum. No vale-transporte são 2 embarques. A contagem é do aplicativo, não do cartão.</small>}</span>
      {completo && <button className="texto" onClick={() => bilhete.mudar({ inicio: 0, embarques: 0 })}>Zerar</button>}
    </section>
  );
}
