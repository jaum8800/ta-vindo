import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { parada, trajeto, useBase } from './dados.js';
import { tentar, useLugar } from './lugar.js';
import { ajustes, lugares, partida, SEM_PARTIDA } from './ajustes.js';
import { enquadrar, useCena } from './cena.js';
import { ehNoite } from './rotas.js';
import { aberturaDosTrilhos, destaques, planejarSemTravar } from './transporte.js';
import { MODOS_PUBLICOS, nomeDaLinha, nomeDoModo, porDentro, seguinte, trocasDe, veiculo } from './veiculo.js';
import { caminhar, emLinhaReta, naFila, tracar } from './servicos.js';
import { custoDaRota, gratis, reais, TARIFA } from './tarifa.js';
import { agoraEmSP, circula, distancia, fatiar, relogio, somarDias } from './tempo.js';
import { useAgora } from './aovivo.js';
import { iniciar } from './jornada.js';
import { uber } from './Ajudas.jsx';
import { metrosOuKm, Placa } from './Chegada.jsx';
import { coresDaViagem, regiao } from './regiao.js';
import Situacao from './Situacao.jsx';
import { graves, situacaoDa, useSituacao } from './situacao.js';
import { marcasAPe, marcasDaViagem } from './marcas.js';
import { IconeBicicleta, IconeCarro, IconeFechar, IconeLua, IconeMira, IconeMoto, IconeOnibus, IconePe, IconeSeta, IconeTrocar } from './Icones.jsx';

const MODOS = { onibus: ['Transporte', IconeOnibus], pe: ['A pé', IconePe], bicicleta: ['Bicicleta', IconeBicicleta], moto: ['Moto', IconeMoto], carro: ['Carro', IconeCarro] };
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
  return { ...r, trechos, total, aPe: trechos.reduce((x, t) => x + t.anda, 0) + (p ? min(p) : r.final), final: p ? min(p) : r.final, finalMetros: p?.metros };
}

const aPe = (min, metros) => `${min} min${metros ? ` (${metrosOuKm(metros)})` : ''}`;

/** Passo a passo da rota, com a troca de ônibus separada e bem marcada. */
function Passos({ r, cores, situacao }) {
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
              <Situacao s={situacaoDa(situacao, t.linha)} />
              <p><i />Suba em <b>{sobe.nome}</b>{k === 0 && t.espera > 0 && <small>Espere uns {t.espera} min {t.linha.modo === 'onibus' ? 'no ponto' : 'na plataforma'}</small>}</p>
              <p className="meio">{t.minutos} min {veiculo(t.linha).este}<small>{circula(t.linha.sentidos[t.sentido])}</small></p>
              <p><i />Desça em <b>{desce.nome}</b></p>
            </div>
          </li>
        );
      })}
      {r.final > 0 && <li className="passo a-pe"><IconePe /><span>Ande {aPe(r.final, r.finalMetros)} até o destino</span></li>}
    </ol>
  );
}

function Opcao({ r, agora, aberta, abrir, comecar, fitas, situacao }) {
  const preco = custoDaRota(r, (r.saida ?? agora).dia), cores = coresDaViagem(r.trechos.map(t => t.linha));
  return (
    <li className={`opcao-rota${aberta ? ' aberta' : ''}`}>
      <button onClick={abrir} aria-expanded={aberta}>
        <strong>{duracao(r.total)}</strong>
        <span className="placas">{r.trechos.map((t, k) => <Fragment key={k}>{k > 0 && <IconeSeta />}<Placa linha={t.linha} cor={cores[k]} /></Fragment>)}<small>{trocasDe(r.trechos.length)}</small></span>
        <span className="lado">{relogio((r.saida ?? agora).minutos + r.total)}<small>{reais(preco)}</small></span>
        <span className="resumo-opcao">{fitas?.map(f => <em key={f}>{f}</em>)}{[...new Set(r.trechos.map(t => situacaoDa(situacao, t.linha)))].map(s => s && <Situacao key={s.numero} s={s} curto />)}<small>{r.saida ? `Saindo às ${relogio(r.saida.minutos)}. ` : ''}{r.aPe} min a pé no total</small></span>
      </button>
      {aberta && comecar && <button className="botao cheio iniciar" onClick={comecar}>Iniciar</button>}
      {aberta && <Passos r={r} cores={cores} situacao={situacao} />}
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
  const { cautelosa: cautela, modo: preferido, usarOnibus, usarTrem, usarMetro } = ajustes.usar();
  const usar = { onibus: usarOnibus, trem: usarTrem, metro: usarMetro };
  const relogioAgora = agoraEmSP(useAgora());
  // Hora escolhida para sair. Vazio quer dizer agora; se já passou hoje, vale para amanhã
  const [hora, marcarHora] = useState('');
  const marcada = hora ? Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3)) : null;
  const agora = marcada === null ? relogioAgora : { dia: marcada < relogioAgora.minutos ? somarDias(relogioAgora.dia, 1) : relogioAgora.dia, minutos: marcada };
  const rapido = pedido === 'rapido';
  const [modo, trocar] = useState(pedido in MODOS ? pedido : preferido in MODOS ? preferido : 'onibus');
  const escolheu = useRef(false);
  const [aberta, abrir] = useState(0);
  const [caminhos, guardar] = useState({}); // { de, pe, bicicleta, moto, carro }
  const [formas, desenhar] = useState([]);
  const noite = ehNoite(agora);
  const de = lugar?.map(x => x.toFixed(3)).join(), minuto = Math.floor(agora.minutos / 2) * 2;
  // A conta é pesada para celular simples: a tela aparece antes e o resultado chega em seguida
  const [plano, guardarPlano] = useState({});
  const pergunta = `${de} ${minuto} ${agora.dia} ${noite && cautela} ${usarOnibus} ${usarTrem} ${usarMetro}`;
  useEffect(() => {
    if (!de) return;
    let vivo = true;
    const conta = quando => planejarSemTravar(() => !vivo, b, de.split(',').map(Number), para, quando, { usar, cautela: noite && cautela, limite: 8 });
    (async () => {
      const quando = { dia: agora.dia, minutos: minuto }, lista = await conta(quando);
      if (!vivo) return;
      const temTrilho = lista.some(r => r.trechos.some(t => t.linha.modo !== 'onibus'));
      const trilhos = usarTrem || usarMetro ? aberturaDosTrilhos(b, quando) : null;
      // De madrugada quase tudo está parado: mostra também como fica de manhã, para quem está planejando
      // Às 5h o primeiro trem já passou pelas estações mais distantes do começo da linha
      const abre = quando.minutos < 240 || !lista.length || (trilhos && !temTrilho) ? { dia: quando.minutos < 300 ? quando.dia : somarDias(quando.dia, 1), minutos: 300 } : null;
      guardarPlano({ pergunta, lista, abre, trilhos, contando: !!abre });
      if (!abre) return;
      const depois = await conta(abre);
      if (vivo) guardarPlano({ pergunta, abre, trilhos, lista: [...lista, ...depois.slice(0, 6).map(r => ({ ...r, saida: abre }))] });
    })();
    return () => { vivo = false; };
  }, [b, pergunta, para[0], para[1]]);
  const [todas, verTodas] = useState(false);
  useEffect(() => { abrir(0); verTodas(false); }, [usarOnibus, usarTrem, usarMetro, de, hora]);
  const opcoes = de && plano.pergunta ? plano.lista : null, procurando = de && (plano.pergunta !== pergunta || plano.contando);
  const fitas = useMemo(() => destaques((opcoes ?? []).filter(r => !r.saida)), [opcoes]);
  const fitasDepois = useMemo(() => destaques((opcoes ?? []).filter(r => r.saida)), [opcoes]);
  const crua = opcoes?.[aberta];
  // A situação das linhas descreve o agora: não vale para rota de outro horário
  const temTrilhos = !hora && !!opcoes?.some(r => !r.saida && r.trechos.some(t => t.linha.modo !== 'onibus'));
  const situacao = useSituacao(temTrilhos), paradas = temTrilhos && crua && !crua.saida ? graves(situacao, crua.trechos.map(t => t.linha)) : [];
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
  const meus = caminhos.de === de ? caminhos : {}, feito = modo === 'onibus' ? null : meus[modo];

  // Tempo de todos os jeitos de ir, um pedido de cada vez para não pesar no serviço
  useEffect(() => {
    if (!de) return;
    let vivo = true;
    const chegou = (m, x) => vivo && guardar(c => ({ ...(c.de === de ? c : { de }), [m]: x }));
    for (const m of ['pe', 'bicicleta', 'moto', 'carro']) {
      naFila(m, lugar, para, () => !vivo).then(c => chegou(m, { c }), () => chegou(m, { erro: true, c: m === 'pe' ? emLinhaReta(lugar, para) : null }));
    }
    return () => { vivo = false; };
  }, [de, para[0], para[1]]);
  // O escolhido passa na frente da fila
  useEffect(() => {
    if (modo === 'onibus' || !de || feito?.c) return;
    let vivo = true;
    tracar(modo, lugar, para).then(c => vivo && guardar(x => ({ ...(x.de === de ? x : { de }), [modo]: { c } })), () => {});
    return () => { vivo = false; };
  }, [modo, de]);
  useEffect(() => {
    let vivo = true;
    if (modo !== 'onibus') desenhar(feito?.c ? [{ tipo: modo === 'pe' ? 'pe' : 'via', forma: feito.c.desenho }] : []);
    else if (crua && lugar) desenharRota(b, crua, ps).then(x => vivo && desenhar(x), () => {});
    else desenhar([]);
    return () => { vivo = false; };
  }, [modo, crua, ps, feito?.c, de]);
  const tempoDe = k => (k === 'onibus' ? opcoes?.[0] && !opcoes[0].saida && (aberta === 0 && rota ? rota : opcoes[0]).total * 60 : meus[k]?.c?.segundos);
  const falhou = k => (k === 'onibus' ? !procurando && !tempoDe(k) : meus[k]?.erro && !meus[k].c);
  const completo = Object.keys(MODOS).every(k => tempoDe(k) || falhou(k));
  const maisRapido = completo ? Object.keys(MODOS).filter(tempoDe).sort((x, y) => tempoDe(x) - tempoDe(y))[0] : null;
  // Quem tocou no mapa pediu o jeito mais rápido
  useEffect(() => { if (rapido && maisRapido && !escolheu.current) { escolheu.current = true; trocar(maisRapido); } }, [maisRapido]);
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
      <div className="modos" role="group" aria-label="Como você vai">{Object.entries(MODOS).map(([k, [n, D]]) => <button key={k} aria-pressed={modo === k} onClick={() => { escolheu.current = true; trocar(k); ajustes.mudar({ modo: k }); }}><D />{n}<small>{!lugar ? '' : tempoDe(k) ? duracao(tempoDe(k) / 60) : falhou(k) ? 'Sem rota' : '…'}</small></button>)}</div>
      {ehNoite(agora) && <div className="aviso noite"><IconeLua /><p><b>{agora.minutos < 300 ? 'De madrugada não é seguro.' : 'À noite, tome cuidado.'}</b> {agora.minutos < 300 ? 'Se puder, espere amanhecer. Se for sair, ' : ''}{agora.minutos < 300 ? 'prefira' : 'Prefira'} ruas iluminadas e com movimento, vá acompanhado e guarde o celular enquanto espera.{modo === 'onibus' && !cautela && <> <button className="texto junto" onClick={() => ajustes.mudar({ cautelosa: true })}>Usar rota que anda menos</button></>}</p></div>}
      {!lugar && <div className="aviso"><p>{falta ? 'Escreva de onde você vai sair, ou use a localização do celular.' : 'Procurando onde você está. Se preferir, escreva de onde vai sair.'}</p><div className="dupla"><a className="botao cheio" href="#/partida">Escrever o lugar</a>{falta && <button className="botao" onClick={tentar}>Usar a localização</button>}</div></div>}
      {saida.lugar && !podeIr && <p className="aviso">Este é o caminho saindo de {saida.nome}. Para ser guiado passo a passo, <button className="texto junto" onClick={() => { partida.mudar(SEM_PARTIDA); if (!aqui) tentar(); }}>saia de onde você está</button>.</p>}
      {modo === 'onibus' && lugar && (
        <>
          <div className="usar-modos" role="group" aria-label="O que usar na rota">{Object.entries(MODOS_PUBLICOS).map(([m, chave]) => {
            const ligado = usar[m], unico = ligado && Object.values(usar).filter(Boolean).length === 1;
            return <button key={m} aria-pressed={ligado} disabled={unico} onClick={() => ajustes.mudar({ [chave]: !ligado })}><i aria-hidden="true" />{nomeDoModo(m)}</button>;
          })}</div>
          {procurando && !opcoes?.length && <p className="aviso" role="status">Procurando o melhor caminho</p>}
          <div className="hora-saida"><label>Sair às<input type="time" value={hora} onChange={e => marcarHora(e.target.value)} aria-label="Hora de sair" /></label>{hora ? <button className="texto" onClick={() => marcarHora('')}>Sair agora</button> : <span>Agora</span>}{hora && agora.dia !== relogioAgora.dia && <span>Amanhã</span>}</div>
          {plano.trilhos && !procurando && <p className="aviso">Trem e metrô estão fechados {hora ? 'nesse horário' : 'agora'}. Voltam às {relogio(plano.trilhos.minutos)}.{opcoes?.some(r => r.saida) && ' As rotas com eles já estão na lista.'}</p>}
          {paradas.length > 0 && (
            <div className="situacao cheia parada" role="alert"><div><b>{paradas.map(s => `Linha ${s.numero} ${s.nome}: ${s.status}`).join('. ')}</b><p>{usarOnibus ? 'Esta rota pode não funcionar agora.' : 'Ligue o ônibus para ver outro caminho.'}</p>
              <button className="botao" onClick={() => ajustes.mudar({ usarOnibus: true, usarTrem: false, usarMetro: false })}>Ver só ônibus</button></div></div>
          )}
          {opcoes?.length > 0 && <ul className="opcoes-rota" aria-busy={!!procurando}>{opcoes.map((r, k) => {
            const primeiraDepois = r.saida && !opcoes[k - 1]?.saida;
            if (!todas && !r.saida && k > 3 && k !== aberta) return null;
            return <Fragment key={k}>{primeiraDepois && <li className="divisa">De manhã, saindo às {relogio(r.saida.minutos)}</li>}<Opcao r={k === aberta ? rota : r} agora={agora} aberta={k === aberta} abrir={() => abrir(k)} comecar={podeIr && !r.saida && !hora ? comecar : null} fitas={(r.saida ? fitasDepois : fitas).get(r)} situacao={r.saida || hora ? null : situacao} /></Fragment>;
          })}</ul>}
          {!todas && opcoes?.filter(r => !r.saida).length > 4 && <button className="botao mais-rotas" onClick={() => verTodas(true)}>Ver mais {opcoes.filter(r => !r.saida).length - 4} opções</button>}
          {opcoes?.length > 0 && opcoes[0].saida && !procurando && <p className="credito">Nenhuma linha faz este caminho {hora ? 'nesse horário' : 'agora'}. Estas são as rotas da próxima abertura.</p>}
          {opcoes?.length === 0 && !procurando && <p className="aviso">Não achei caminho agora com {Object.keys(usar).filter(m => usar[m]).map(m => nomeDoModo(m).toLowerCase()).join(', ')}.{Object.values(usar).includes(false) && ' Ligue os outros transportes aqui em cima.'}{noite && cautela && ' A rota cautelosa está ligada nos Ajustes.'}</p>}
        </>
      )}
      {modo !== 'onibus' && lugar && (
        <div className="resumo-rota">
          {feito?.c ? <><strong>{duracao(segundos / 60)}</strong><span>{metrosOuKm(feito.c.metros)}, chega às {relogio(agora.minutos + segundos / 60)}</span></> : <span>{feito?.erro ? 'O serviço de rotas não respondeu. Tente de novo em instantes.' : 'Calculando o caminho'}</span>}
          {maisRapido === modo && <small>É o jeito mais rápido.</small>}
          {feito?.c?.reta && <small>Sem internet: distância aproximada, em linha reta.</small>}
          {feito?.c && modo === 'bicicleta' ? <small>Prefere ciclovia, rua calma e menos ladeira. Confira a sinalização no caminho.</small> : feito?.c && modo !== 'pe' && <small>Sem contar o trânsito.</small>}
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
