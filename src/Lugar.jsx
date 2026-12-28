import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { parada, trajeto, useBase } from './dados.js';
import { tentar, useLugar } from './lugar.js';
import { ajustes, lugares, partida, SEM_PARTIDA } from './ajustes.js';
import { enquadrar, useCena } from './cena.js';
import { ehNoite } from './rotas.js';
import { planejar } from './transporte.js';
import { MODOS_PUBLICOS, nomeDaLinha, nomeDoModo, porDentro, seguinte, trocasDe, veiculo } from './veiculo.js';
import { caminhar, emLinhaReta, tracar } from './servicos.js';
import { custoDaRota, gratis, reais, TARIFA } from './tarifa.js';
import { agoraEmSP, distancia, fatiar, relogio } from './tempo.js';
import { useAgora } from './aovivo.js';
import { iniciar } from './jornada.js';
import { uber } from './Ajudas.jsx';
import { metrosOuKm, Placa } from './Chegada.jsx';
import { coresDaViagem, regiao } from './regiao.js';
import { marcasAPe, marcasDaViagem } from './marcas.js';
import { IconeCarro, IconeFechar, IconeMira, IconeMoto, IconeOnibus, IconePe, IconeSeta, IconeTrocar } from './Icones.jsx';

const MODOS = { onibus: ['Transporte', IconeOnibus], pe: ['A pé', IconePe], carro: ['Carro', IconeCarro], moto: ['Moto', IconeMoto] };
export const duracao = min => (min < 60 ? `${Math.max(1, Math.round(min))} min` : `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}`);

/** As caminhadas da rota: até o primeiro ponto, nas trocas e até o destino. */
function caminhadas(b, r, de, para) {
  const lugar = i => parada(b, i).lugar;
  return [...r.trechos.map((t, k) => [k ? lugar(r.trechos[k - 1].desce) : de, lugar(t.sobe)]), [lugar(r.trechos.at(-1).desce), para]];
}
// Trocar dentro da estação não passa pela rua
const pelaRua = (r, k, [a, z]) => distancia(a, z) > 40 && !porDentro(r.trechos[k - 1]?.linha, r.trechos[k]?.linha);

/** Desenho de cada trecho da rota. A caminhada só aparece quando já se sabe por qual rua ela vai. */
async function desenharRota(b, r, ps) {
  const cores = coresDaViagem(r.trechos.map(t => t.linha));
  const linhas = await Promise.all(r.trechos.map(async (t, n) => {
    const x = (await trajeto(b, t.linha))[t.sentido], k = x.pontos.lastIndexOf(t.desce);
    return { tipo: 'onibus', cor: cores[n], forma: fatiar(x.desenho, t.metros, k < 0 ? x.metros.at(-1) : x.metros[k]) };
  }));
  return [...ps.filter(Boolean).map(p => ({ tipo: 'pe', forma: p.desenho })), ...linhas];
}

/** Troca as caminhadas calculadas por alto pelo tempo de verdade, pela rua. */
function comRuas(r, ps) {
  const min = p => Math.max(1, Math.round(p.segundos / 60));
  let total = r.total;
  const trechos = r.trechos.map((t, k) => { if (!ps[k]) return t; total += min(ps[k]) - t.anda; return { ...t, anda: min(ps[k]), ate: ps[k].metros }; });
  const p = ps[trechos.length];
  if (p) total += min(p) - r.final;
  return { ...r, trechos, total, final: p ? min(p) : r.final, finalMetros: p?.metros };
}

const aPe = (min, metros) => `${min} min${metros ? ` (${metrosOuKm(metros)})` : ''}`;

/** Passo a passo da rota, com a troca de ônibus separada e bem marcada. */
function Passos({ r, cores }) {
  const b = useBase(), varios = r.trechos.length > 1;
  return (
    <ol className="passos">
      {r.trechos.map((t, k) => {
        const zona = regiao(t.linha), sobe = parada(b, t.sobe), desce = parada(b, t.desce);
        return (
          <li key={k} className="passo-grupo">
            {k === 0 && t.anda > 0 && <div className="passo a-pe"><IconePe /><span>Ande {aPe(t.anda, t.ate)} até {t.linha.modo === 'onibus' ? 'o ponto' : 'a estação'}</span></div>}
            {k > 0 && (
              <div className="troca">
                <IconeTrocar />
                <div><strong>Desça e pegue {seguinte(r.trechos[k - 1].linha, t.linha)}</strong>
                  <p>{porDentro(r.trechos[k - 1].linha, t.linha) ? <>{r.trechos[k - 1].desce !== t.sobe && parada(b, r.trechos[k - 1].desce).nome !== sobe.nome ? <>A passagem leva à <b>{sobe.nome}</b></> : 'É na mesma estação'}. Siga as placas da {t.linha.nome}{t.anda > 0 && `, ${t.anda} min andando`}</> : t.anda > 0 ? <>Ande {aPe(t.anda, t.ate)} até <b>{sobe.nome}</b></> : <>O próximo passa neste mesmo ponto</>}</p>
                  <p>Espere uns {Math.max(1, t.espera)} min pela <b>{nomeDaLinha(t.linha)}</b></p></div>
              </div>
            )}
            <div className="passo onibus" style={{ '--cor': cores[k] }}>
              <div className="titulo"><Placa linha={t.linha} cor={cores[k]} ordem={varios ? k + 1 : undefined} /><span>{t.linha.modo === 'onibus' ? '' : 'Sentido '}{t.linha.sentidos[t.sentido][0]}<small>{zona ? `Região ${zona}` : t.linha.modo !== 'onibus' && `${veiculo(t.linha).nome}, ${t.linha.nome}`}</small></span></div>
              <p><i />Suba em <b>{sobe.nome}</b>{k === 0 && t.espera > 0 && <small>Espere uns {t.espera} min {t.linha.modo === 'onibus' ? 'no ponto' : 'na plataforma'}</small>}</p>
              <p className="meio">{t.minutos} min {veiculo(t.linha).este}</p>
              <p><i />Desça em <b>{desce.nome}</b></p>
            </div>
          </li>
        );
      })}
      {r.final > 0 && <li className="passo a-pe"><IconePe /><span>Ande {aPe(r.final, r.finalMetros)} até o destino</span></li>}
    </ol>
  );
}

function Opcao({ r, agora, aberta, abrir, comecar }) {
  const preco = custoDaRota(r, agora.dia), cores = coresDaViagem(r.trechos.map(t => t.linha));
  return (
    <li className={`opcao-rota${aberta ? ' aberta' : ''}`}>
      <button onClick={abrir} aria-expanded={aberta}>
        <strong>{duracao(r.total)}</strong>
        <span className="placas">{r.trechos.map((t, k) => <Fragment key={k}>{k > 0 && <IconeSeta />}<Placa linha={t.linha} cor={cores[k]} /></Fragment>)}<small>{trocasDe(r.trechos.length)}</small></span>
        <span className="lado">{relogio(agora.minutos + r.total)}<small>{reais(preco)}</small></span>
      </button>
      {aberta && comecar && <button className="botao cheio iniciar" onClick={comecar}>Iniciar</button>}
      {aberta && <Passos r={r} cores={cores} />}
    </li>
  );
}

const SEM_ANDAR = [];
export default function Lugar({ nome, lugar: para, modo: pedido }) {
  const b = useBase();
  const { lugar: aqui, falta } = useLugar(), saida = partida.usar();
  const lugar = saida.lugar ?? aqui;
  // Só dá para guiar quem está perto do lugar de saída
  const podeIr = !!aqui && (!saida.lugar || distancia(aqui, saida.lugar) < 400);
  const { cautela, usarOnibus, usarTrem, usarMetro } = ajustes.usar();
  const usar = { onibus: usarOnibus, trem: usarTrem, metro: usarMetro };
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
  // A conta é pesada para celular simples: a tela aparece antes e o resultado chega em seguida
  const [plano, guardarPlano] = useState({});
  const pergunta = `${de} ${minuto} ${agora.dia} ${noite && cautela} ${usarOnibus} ${usarTrem} ${usarMetro}`;
  useEffect(() => {
    if (!de) return;
    const x = setTimeout(() => guardarPlano({ pergunta, lista: planejar(b, de.split(',').map(Number), para, { dia: agora.dia, minutos: minuto }, { usar, cautela: noite && cautela, limite: 4 }) }), 30);
    return () => clearTimeout(x);
  }, [b, pergunta, para[0], para[1]]);
  useEffect(() => { abrir(0); }, [usarOnibus, usarTrem, usarMetro, de]);
  const opcoes = de && plano.pergunta ? plano.lista : null, procurando = de && plano.pergunta !== pergunta;
  const crua = opcoes?.[aberta];
  // Caminhos a pé da opção aberta, pela rua
  const [andadas, guardarAndadas] = useState({});
  useEffect(() => {
    if (!crua || modo !== 'onibus') return;
    let vivo = true;
    const ps = [];
    caminhadas(b, crua, lugar, para).forEach((x, k) => {
      if (!pelaRua(crua, k, x)) return;
      caminhar(...x).then(c => { if (!vivo) return; ps[k] = c; guardarAndadas({ de: crua, ps: [...ps] }); });
    });
    return () => { vivo = false; };
  }, [crua, modo]);
  const ps = andadas.de === crua ? andadas.ps : SEM_ANDAR;
  const rota = useMemo(() => crua && comRuas(crua, ps), [crua, ps]);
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
    else if (crua && lugar) desenharRota(b, crua, ps).then(x => vivo && desenhar(x), () => {});
    else desenhar([]);
    return () => { vivo = false; };
  }, [modo, crua, ps, feito?.c, de]);
  // Pedido de "mais rápido": compara os quatro jeitos de ir, um de cada vez para não pesar no serviço
  useEffect(() => {
    if (!rapido || !opcoes) return;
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
  }, [rapido, !opcoes, para[0], para[1]]);
  const tempoDe = k => (k === 'onibus' ? opcoes?.[0] && (aberta === 0 && rota ? rota : opcoes[0]).total * 60 : caminho.modo === k && caminho.c ? caminho.c.segundos : tempos[k]);
  const maisRapido = rapido && tempos.pe && Object.keys(MODOS).filter(tempoDe).sort((x, y) => tempoDe(x) - tempoDe(y))[0];
  useCena({ linhas: formas }, [formas]);
  const marcas = useMemo(() => (modo === 'onibus' && rota && lugar ? [...marcasDaViagem(b, rota.trechos, coresDaViagem(rota.trechos.map(t => t.linha))), ...marcasAPe(ps)] : []).concat(saida.lugar ? [{ lugar: saida.lugar, abaixo: true, partes: [{ texto: 'Saída' }] }] : []), [modo, rota, !lugar, saida]);
  useCena({ marcas }, [marcas]);
  const { cor } = ajustes.usar();
  useCena({ destino: { nome, lugar: para } }, [nome, para[0], para[1], cor]);
  const vista = useRef('');
  useEffect(() => {
    // Não mexe no mapa de novo só porque a caminhada chegou
    const nova = `${modo} ${crua ? crua.trechos.map(t => t.linha.numero) : ''} ${!!feito?.c} ${de}`;
    if (formas.length && vista.current === nova) return;
    if (formas.length) vista.current = nova;
    enquadrar(formas.length ? formas.flatMap(f => f.forma) : lugar ? [lugar, para] : [para], 16);
  }, [formas, para[0], para[1]]);

  const segundos = modo === 'onibus' ? rota && rota.total * 60 : feito?.c?.segundos;
  function comecar() {
    const destino = { nome, lugar: para };
    if (modo !== 'onibus') return iniciar(modo, destino, [{ tipo: modo, de: lugar, para, caminho: feito.c }]);
    const pernas = [];
    let aqui = lugar;
    for (const [k, t] of rota.trechos.entries()) {
      const dentro = porDentro(rota.trechos[k - 1]?.linha, t.linha) && t.linha.nome;
      pernas.push({ tipo: 'pe', caminho: ps[k], ...(dentro && { dentro }), de: aqui, para: parada(b, t.sobe).lugar, nome: parada(b, t.sobe).nome }, { tipo: 'onibus', linha: t.linha.numero, sentido: t.sentido, sobe: b.p.codigo[t.sobe], desce: b.p.codigo[t.desce], minutos: t.minutos });
      aqui = parada(b, t.desce).lugar;
    }
    iniciar('onibus', destino, [...pernas, { tipo: 'pe', caminho: ps[rota.trechos.length], de: aqui, para, nome }]);
  }
  const salvos = lugares.usar();
  return (
    <div className="tela">
      <header className="lugar-topo"><h1>{nome}</h1><a href="#/" className="redondo" aria-label="Fechar"><IconeFechar /></a></header>
      <a className="saindo cartela" href="#/partida"><IconeMira /><span>Saindo de <b>{saida.nome ?? (aqui ? 'onde estou agora' : 'escolha o lugar')}</b></span><em>Trocar</em></a>
      <div className="modos" role="group" aria-label="Como você vai">{Object.entries(MODOS).map(([k, [n, D]]) => <button key={k} aria-pressed={modo === k} onClick={() => { escolheu.current = true; trocar(k); }}><D />{n}<small>{tempoDe(k) ? duracao(tempoDe(k) / 60) : ''}</small></button>)}</div>
      {!lugar && <div className="aviso"><p>{falta ? 'Escreva de onde você vai sair, ou use a localização do celular.' : 'Procurando onde você está. Se preferir, escreva de onde vai sair.'}</p><div className="dupla"><a className="botao cheio" href="#/partida">Escrever o lugar</a>{falta && <button className="botao" onClick={tentar}>Usar a localização</button>}</div></div>}
      {saida.lugar && !podeIr && <p className="aviso">Este é o caminho saindo de {saida.nome}. Para ser guiado passo a passo, <button className="texto junto" onClick={() => { partida.mudar(SEM_PARTIDA); if (!aqui) tentar(); }}>saia de onde você está</button>.</p>}
      {modo === 'onibus' && lugar && (
        <>
          <div className="usar-modos" role="group" aria-label="O que usar na rota">{Object.entries(MODOS_PUBLICOS).map(([m, chave]) => {
            const ligado = usar[m], unico = ligado && Object.values(usar).filter(Boolean).length === 1;
            return <button key={m} aria-pressed={ligado} disabled={unico} onClick={() => ajustes.mudar({ [chave]: !ligado })}><i aria-hidden="true" />{nomeDoModo(m)}</button>;
          })}</div>
          {procurando && !opcoes?.length && <p className="aviso" role="status">Procurando o melhor caminho</p>}
          {opcoes?.length > 0 && <ul className="opcoes-rota" aria-busy={procurando}>{opcoes.map((r, k) => <Opcao key={k} r={k === aberta ? rota : r} agora={agora} aberta={k === aberta} abrir={() => abrir(k)} comecar={podeIr ? comecar : null} />)}</ul>}
          {opcoes?.length === 0 && !procurando && <p className="aviso">Não achei caminho agora com {Object.keys(usar).filter(m => usar[m]).map(m => nomeDoModo(m).toLowerCase()).join(', ')}.{Object.values(usar).includes(false) && ' Ligue os outros transportes aqui em cima.'}{noite && cautela && ' A rota cautelosa está ligada nos Ajustes.'}</p>}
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
      {modo !== 'onibus' && podeIr && <button className="botao cheio iniciar" disabled={!segundos} onClick={comecar}>Iniciar</button>}
      <div className="acoes miudas">
        {!salvos.casa && <button className="texto" onClick={() => lugares.mudar({ casa: { nome, lugar: para } })}>Salvar como casa</button>}
        {!salvos.trabalho && <button className="texto" onClick={() => lugares.mudar({ trabalho: { nome, lugar: para } })}>Salvar como trabalho</button>}
        <a className="texto" href={uber(para, nome)} target="_blank" rel="noreferrer">Abrir no Uber</a>
      </div>
      {modo === 'onibus' && opcoes?.length > 0 && <p className="credito">{gratis(agora.dia) ? 'Hoje os ônibus municipais são de graça. ' : `Preços do Bilhete Único comum, conferidos em ${TARIFA.conferida}. `}Tempo pela tabela, sem contar o trânsito.</p>}
    </div>
  );
}
