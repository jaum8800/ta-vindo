import { useEffect, useMemo, useRef, useState } from 'react';
import { parada, trajeto, useBase } from './dados.js';
import { useLugar } from './lugar.js';
import { ajustes, corAtual, lugares } from './ajustes.js';
import { enquadrar, useCena } from './cena.js';
import { ehNoite, rotas } from './rotas.js';
import { emLinhaReta, tracar } from './servicos.js';
import { custo, gratis, reais, TARIFA } from './tarifa.js';
import { agoraEmSP, fatiar, relogio } from './tempo.js';
import { useAgora } from './aovivo.js';
import { iniciar } from './jornada.js';
import { uber } from './Ajudas.jsx';
import { metrosOuKm, Placa } from './Chegada.jsx';
import { IconeCarro, IconeFechar, IconeMoto, IconeOnibus, IconePe } from './Icones.jsx';

const MODOS = { onibus: ['Ônibus', IconeOnibus], pe: ['A pé', IconePe], carro: ['Carro', IconeCarro], moto: ['Moto', IconeMoto] };
export const duracao = min => (min < 60 ? `${Math.max(1, Math.round(min))} min` : `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}`);

/** Desenho de cada trecho de uma rota de ônibus, com as caminhadas em linha reta. */
async function desenharRota(b, r, de, para) {
  const linhas = [];
  let aqui = de;
  for (const t of r.trechos) {
    const x = (await trajeto(b, t.linha))[t.sentido], k = x.pontos.lastIndexOf(t.desce);
    linhas.push({ tipo: 'pe', forma: [aqui, parada(b, t.sobe).lugar] }, { tipo: 'onibus', cor: t.linha.cor, forma: fatiar(x.desenho, t.metros, k < 0 ? x.metros.at(-1) : x.metros[k]) });
    aqui = parada(b, t.desce).lugar;
  }
  return [...linhas, { tipo: 'pe', forma: [aqui, para] }];
}

function Opcao({ r, agora, aberta, abrir, comecar }) {
  const b = useBase();
  const preco = custo(r.trechos.length, r.total, agora.dia);
  return (
    <li className={`opcao-rota${aberta ? ' aberta' : ''}`}>
      <button onClick={abrir} aria-expanded={aberta}>
        <strong>{duracao(r.total)}</strong>
        <span className="placas">{r.trechos.map((t, k) => <Placa key={k} linha={t.linha} />)}</span>
        <span className="lado">{relogio(agora.minutos + r.total)}<small>{reais(preco)}</small></span>
      </button>
      {aberta && <button className="botao cheio iniciar" onClick={comecar}>Iniciar</button>}
      {aberta && <ol>{r.trechos.map((t, k) => (
        <li key={k}><Placa linha={t.linha} /><span>{t.linha.sentidos[t.sentido][0]}<small>Suba em {parada(b, t.sobe).nome}{t.espera > 0 ? `, em ${t.espera} min` : ''}</small><small>Desça em {parada(b, t.desce).nome}, {t.minutos} min depois</small></span></li>
      ))}<li className="fraco">{r.aPe} min a pé no total</li></ol>}
    </li>
  );
}

export default function Lugar({ nome, lugar: para, modo: pedido }) {
  const b = useBase();
  const { lugar, falta } = useLugar();
  const { cautela } = ajustes.usar();
  const agora = agoraEmSP(useAgora());
  const rapido = pedido === 'rapido';
  const [modo, trocar] = useState(pedido in MODOS ? pedido : 'onibus');
  const [tempos, anotar] = useState({});
  const escolheu = useRef(false);
  const [aberta, abrir] = useState(0);
  const [caminho, guardar] = useState({});
  const [formas, desenhar] = useState([]);
  const noite = ehNoite(agora);
  const de = lugar?.map(x => x.toFixed(3)).join(), minuto = Math.floor(agora.minutos / 2) * 2;
  const opcoes = useMemo(() => (de ? rotas(b, de.split(',').map(Number), para, { dia: agora.dia, minutos: minuto }, noite && cautela, 4) : null), [b, de, minuto, agora.dia, noite, cautela, para[0], para[1]]);
  const rota = opcoes?.[aberta];
  const feito = caminho.modo === modo ? caminho : null;

  useEffect(() => {
    if (modo === 'onibus' || !de) return;
    let vivo = true;
    tracar(modo, lugar, para).then(c => vivo && guardar({ modo, c }), () => vivo && guardar({ modo, erro: true, c: modo === 'pe' ? emLinhaReta(lugar, para) : null }));
    return () => { vivo = false; };
  }, [modo, de, para[0], para[1]]);
  useEffect(() => {
    let vivo = true;
    if (modo !== 'onibus') desenhar(feito?.c ? [{ tipo: modo === 'pe' ? 'pe' : 'via', forma: feito.c.desenho }] : []);
    else if (rota && lugar) desenharRota(b, rota, lugar, para).then(x => vivo && desenhar(x), () => {});
    else desenhar([]);
    return () => { vivo = false; };
  }, [modo, rota, feito?.c, de]);
  // Pedido de "mais rápido": compara os quatro jeitos de ir, um de cada vez para não pesar no serviço
  useEffect(() => {
    if (!rapido || !de) return;
    let vivo = true;
    (async () => {
      const achados = opcoes?.[0] ? { onibus: opcoes[0].total * 60 } : {};
      const mostrarMelhor = () => {
        anotar({ ...achados });
        const [melhor] = Object.entries(achados).sort((x, y) => x[1] - y[1]);
        if (melhor && !escolheu.current) trocar(melhor[0]);
      };
      for (const m of ['carro', 'moto', 'pe']) {
        try { achados[m] = (await tracar(m, lugar, para)).segundos; } catch { if (m === 'pe') achados.pe = emLinhaReta(lugar, para).segundos; }
        if (!vivo) return;
        mostrarMelhor();
        await new Promise(r => setTimeout(r, 1100));
      }
    })();
    return () => { vivo = false; };
  }, [rapido, !de, para[0], para[1]]);
  const tempoDe = k => (k === 'onibus' ? opcoes?.[0] && opcoes[0].total * 60 : caminho.modo === k && caminho.c ? caminho.c.segundos : tempos[k]);
  const maisRapido = rapido && tempos.pe && Object.keys(MODOS).filter(tempoDe).sort((x, y) => tempoDe(x) - tempoDe(y))[0];
  useCena({ linhas: formas }, [formas]);
  const { cor } = ajustes.usar();
  useCena({ destino: { nome, lugar: para } }, [nome, para[0], para[1], cor]);
  useEffect(() => { enquadrar(formas.length ? formas.flatMap(f => f.forma) : lugar ? [lugar, para] : [para], 16); }, [formas, para[0], para[1]]);

  const segundos = modo === 'onibus' ? rota && rota.total * 60 : feito?.c?.segundos;
  function comecar() {
    const destino = { nome, lugar: para };
    if (modo !== 'onibus') return iniciar(modo, destino, [{ tipo: modo, de: lugar, para, caminho: feito.c }]);
    const pernas = [];
    let aqui = lugar;
    for (const t of rota.trechos) {
      pernas.push({ tipo: 'pe', de: aqui, para: parada(b, t.sobe).lugar, nome: parada(b, t.sobe).nome }, { tipo: 'onibus', linha: t.linha.numero, sentido: t.sentido, sobe: b.p.codigo[t.sobe], desce: b.p.codigo[t.desce], minutos: t.minutos });
      aqui = parada(b, t.desce).lugar;
    }
    iniciar('onibus', destino, [...pernas, { tipo: 'pe', de: aqui, para, nome }]);
  }
  const salvos = lugares.usar();
  return (
    <div className="tela">
      <header className="lugar-topo"><h1>{nome}</h1><a href="#/" className="redondo" aria-label="Fechar"><IconeFechar /></a></header>
      <div className="modos" role="group" aria-label="Como você vai">{Object.entries(MODOS).map(([k, [n, D]]) => <button key={k} aria-pressed={modo === k} onClick={() => { escolheu.current = true; trocar(k); }}><D />{n}<small>{tempoDe(k) ? duracao(tempoDe(k) / 60) : ''}</small></button>)}</div>
      {!lugar && <p className="aviso">{falta ? 'Ligue a localização para calcular o caminho.' : 'Procurando onde você está.'}</p>}
      {modo === 'onibus' && lugar && (
        <>
          {opcoes?.length > 0 && <ul className="opcoes-rota">{opcoes.map((r, k) => <Opcao key={k} r={r} agora={agora} aberta={k === aberta} abrir={() => abrir(k)} comecar={comecar} />)}</ul>}
          {opcoes?.length === 0 && <p className="aviso">Não achei caminho com até dois ônibus agora.{noite && cautela && ' A rota cautelosa está ligada nos Ajustes.'}</p>}
        </>
      )}
      {modo !== 'onibus' && lugar && (
        <div className="resumo-rota">
          {feito?.c ? <><strong>{duracao(segundos / 60)}</strong><span>{metrosOuKm(feito.c.metros)}, chega às {relogio(agora.minutos + segundos / 60)}</span></> : <span>{feito?.erro ? 'O serviço de rotas não respondeu. Tente de novo em instantes.' : 'Calculando o caminho'}</span>}
          {maisRapido === modo && <small>É o jeito mais rápido agora.</small>}
          {feito?.c?.reta && <small>Sem internet: distância aproximada, em linha reta.</small>}
          {feito?.c && modo !== 'pe' && <small>Sem contar o trânsito.</small>}
        </div>
      )}
      {modo !== 'onibus' && <button className="botao cheio iniciar" disabled={!lugar || !segundos} onClick={comecar}>Iniciar</button>}
      <div className="acoes miudas">
        {!salvos.casa && <button className="texto" onClick={() => lugares.mudar({ casa: { nome, lugar: para } })}>Salvar como casa</button>}
        {!salvos.trabalho && <button className="texto" onClick={() => lugares.mudar({ trabalho: { nome, lugar: para } })}>Salvar como trabalho</button>}
        <a className="texto" href={uber(para, nome)} target="_blank" rel="noreferrer">Abrir no Uber</a>
      </div>
      {modo === 'onibus' && opcoes?.length > 0 && <p className="credito">{gratis(agora.dia) ? 'Hoje os ônibus municipais são de graça. ' : `Tarifa de ${reais(TARIFA.onibus)}, conferida em ${TARIFA.conferida}. `}Tempo pela tabela, sem contar o trânsito.</p>}
    </div>
  );
}
