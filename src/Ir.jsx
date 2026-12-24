import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { buscar, estacoes, parada, useBase } from './dados.js';
import { acompanhar, useLugar } from './lugar.js';
import { ajustes, lugares } from './ajustes.js';
import { ehNoite, rotas } from './rotas.js';
import { custo, gratis, reais, TARIFA } from './tarifa.js';
import { agoraEmSP, relogio } from './tempo.js';
import { useAgora } from './aovivo.js';
import { comecar } from './viagem.js';
import { uber } from './Ajudas.jsx';
import { Placa } from './Chegada.jsx';
import { IconeBusca, IconeIr } from './Icones.jsx';

const limpar = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const FIXOS = { casa: 'Casa', trabalho: 'Trabalho' };

function Opcao({ r, agora }) {
  const b = useBase();
  const preco = custo(r.trechos.length, r.total, agora.dia);
  const [t1] = r.trechos;
  return (
    <li className="cartao rota">
      <div className="rota-topo"><strong>{r.total} min</strong><span>chega às {relogio(agora.minutos + r.total)}</span><b className={preco ? '' : 'nivel livre'}>{reais(preco)}</b></div>
      <ol>{r.trechos.map((t, k) => (
        <li key={k}>
          <a href={`#/linha/${t.linha.numero}/${t.sentido}?ponto=${b.p.codigo[t.sobe]}`}><Placa linha={t.linha} /></a>
          <span>{t.linha.sentidos[t.sentido][0]}<small>Suba em {parada(b, t.sobe).nome}{t.espera > 0 ? `, espera de ${t.espera} min` : ''}</small><small>Desça em {parada(b, t.desce).nome}, {t.minutos} min depois</small></span>
        </li>
      ))}</ol>
      <div className="rota-pe"><span>{r.aPe} min a pé{r.trechos.length > 1 && preco > 0 && preco === TARIFA.onibus ? '. A troca não paga de novo' : ''}</span>
        <button className="botao cheio" onClick={() => comecar(t1.linha.numero, t1.sentido, b.p.codigo[t1.sobe], b.p.codigo[t1.desce])}>Embarquei</button></div>
    </li>
  );
}

export default function Ir({ fixo }) {
  const b = useBase();
  const { lugar, erro } = useLugar();
  const salvos = lugares.usar();
  const { cautela } = ajustes.usar();
  const data = useAgora();
  const [frase, mudar] = useState('');
  const [destino, escolher] = useState(null);
  const [salvando, salvar] = useState(fixo && !salvos[fixo] ? fixo : null);
  const [trens, guardarTrens] = useState([]);
  useEffect(acompanhar, []);
  useEffect(() => { estacoes().then(guardarTrens, () => {}); }, []);
  const alvo = destino ?? (fixo && salvos[fixo]);
  const agora = agoraEmSP(data);
  const noite = ehNoite(agora);
  // Refaz a conta só quando muda o minuto ou se a pessoa andou uns 100 metros
  const de = lugar?.map(x => x.toFixed(3)).join();
  const minuto = Math.floor(agora.minutos / 2) * 2;
  const opcoes = useMemo(() => (alvo && de ? rotas(b, de.split(',').map(Number), alvo.lugar, { dia: agora.dia, minutos: minuto }, noite && cautela) : null), [b, de, alvo, minuto, agora.dia, noite, cautela]);

  const q = useDeferredValue(frase);
  const achados = useMemo(() => {
    const r = buscar(b, q, 15);
    if (!r) return null;
    const trem = trens.filter(e => limpar(q).split(/\s+/).every(p => limpar(e[0]).includes(p))).slice(0, 5)
      .map(e => ({ nome: `Estação ${e[0]}`, detalhe: e[3].join(', '), lugar: [e[1] / 1e5, e[2] / 1e5] }));
    return [...trem, ...r.paradas.map(i => { const p = parada(b, i); return { nome: p.nome, detalhe: p.referencia, lugar: p.lugar }; })];
  }, [b, q, trens]);

  function pegar(x) {
    mudar('');
    const { nome, lugar: l } = x;
    if (salvando) { lugares.mudar({ [salvando]: { nome: `${FIXOS[salvando]}, ${nome}`, lugar: l } }); salvar(null); }
    escolher({ nome, lugar: l });
  }
  return (
    <div className="tela por-baixo">
      <header className="topo"><h1>{salvando ? `Onde é ${salvando === 'casa' ? 'sua casa' : 'seu trabalho ou faculdade'}?` : alvo ? `Para ${alvo.nome}` : 'Para onde?'}</h1></header>
      {alvo && !salvando && (
        <>
          {!lugar && <p className="aviso">{erro || 'Procurando onde você está para montar a rota.'}</p>}
          {noite && <label className="chave"><input type="checkbox" checked={cautela} onChange={e => ajustes.mudar({ cautela: e.target.checked })} /><span>Rota mais cautelosa à noite<small>Anda menos, evita troca e prefere ponto onde passa mais ônibus. Não garante segurança.</small></span></label>}
          {gratis(agora.dia) && <p className="aviso">Hoje os ônibus municipais são de graça.</p>}
          {opcoes?.length > 0 && <ul>{opcoes.map((r, k) => <Opcao key={k} r={r} agora={agora} />)}</ul>}
          {opcoes?.length === 0 && <p className="aviso">Não achei caminho com até dois ônibus neste horário.{noite && cautela && ' Tente desligar a rota cautelosa.'}</p>}
          {opcoes && <p className="dica">Tempo pela tabela, sem contar o trânsito. Tarifa de {reais(TARIFA.onibus)} com Bilhete Único comum, conferida em {TARIFA.conferida}. Se trocar por Metrô ou trem, a integração custa {reais(TARIFA.integracao)}. Ônibus intermunicipal cobra à parte.</p>}
          <a className="botao" href={uber(alvo.lugar, alvo.nome)} target="_blank" rel="noreferrer">Abrir no Uber</a>
        </>
      )}
      {achados && <ul className="lista">{achados.map((x, k) => <li key={k}><button className="item" onClick={() => pegar(x)}><span className="nome"><b>{x.nome}</b><small>{x.detalhe}</small></span></button></li>)}</ul>}
      {achados?.length === 0 && <p className="dica">Nada com “{frase}”. Tente uma avenida, um terminal ou uma estação perto de lá.</p>}
      {!achados && !alvo && !salvando && <p className="dica">Escolha um ponto, terminal ou estação perto do seu destino.</p>}
      <div className="barra-baixo">
        <div className="fixos">{Object.entries(FIXOS).map(([k, n]) => (
          <span key={k}><button className="botao" onClick={() => { mudar(''); if (salvos[k]) { salvar(null); escolher(salvos[k]); } else salvar(k); }}><IconeIr />{salvos[k] ? n : `Salvar ${n.toLowerCase()}`}</button>
            {salvos[k] && <button className="texto" onClick={() => { escolher(null); salvar(k); }} aria-label={`Mudar ${n}`}>Mudar</button>}</span>
        ))}{salvando && lugar && <button className="botao" onClick={() => pegar({ nome: 'onde salvei', lugar })}>É aqui</button>}</div>
        <label className="campo"><IconeBusca /><input type="search" value={frase} onChange={e => mudar(e.target.value)} placeholder="Avenida, terminal ou estação" aria-label="Destino" autoComplete="off" enterKeyHint="search" /></label>
      </div>
    </div>
  );
}
