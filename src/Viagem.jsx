import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { parada, trajeto, useBase } from './dados.js';
import { useLugar } from './lugar.js';
import { chegadas, useAoVivo } from './aovivo.js';
import { enquadrar, mostrar, useCena } from './cena.js';
import { ajustes } from './ajustes.js';
import { encerrar, entrou, iniciar, jornada, medirPerna, proxima, useBatida, useTelaAcesa } from './jornada.js';
import { avisoAlarme, avisoFixo, liberarSom, tocar } from './fundo.js';
import { caminhar, emLinhaReta, tracar } from './servicos.js';
import { agoraEmSP, distancia, fatiar, medir, minutosAPe, noTrajeto, relogio, sinal } from './tempo.js';
import { metrosOuKm, Placa, useTrajeto } from './Chegada.jsx';
import { duracao } from './Lugar.jsx';
import { coresDaViagem } from './regiao.js';
import { marcasAPe, marcasDaViagem } from './marcas.js';
import { nomeDaLinha, seguinte, veiculo } from './veiculo.js';
import Frota from './Frota.jsx';
import { Curva, IconeBaixo, IconeCompartilhar, IconeOnibus, IconePe, IconeTrocar } from './Icones.jsx';

const NADA = {};
const PASSO = 1.25; // metros por segundo a pé

/** Troca dentro da estação: não tem rua, a pessoa segue as placas. */
const noEstacao = (de, para, nome) => ({ ...emLinhaReta(de, para), passos: [{ texto: `Siga as placas da ${nome}`, tipo: 0, em: 0 }] });

/** Quantos segundos leva uma perna que ainda não começou. */
const prevista = p => (p.tipo === 'onibus' ? (p.minutos ?? 20) * 60 + 300 : p.caminho?.segundos ?? (distancia(p.de, p.para) * 1.3) / PASSO);

/** Desenho de todas as pernas, para o mapa. */
function useFormas(b, pernas) {
  const [formas, guardar] = useState([]);
  useEffect(() => {
    let vivo = true;
    const cores = coresDaViagem(pernas.filter(p => p.tipo === 'onibus').map(p => b.porNumero.get(p.linha)));
    let n = 0;
    const corDe = pernas.map(p => (p.tipo === 'onibus' ? cores[n++] : undefined));
    Promise.all(pernas.map(async (p, k) => {
      if (p.tipo !== 'onibus') return { tipo: p.tipo === 'pe' ? 'pe' : 'via', forma: p.caminho?.desenho ?? (p.tipo === 'pe' && !p.dentro && distancia(p.de, p.para) > 40 ? [] : [p.de, p.para]) };
      const l = b.porNumero.get(p.linha), t = (await trajeto(b, l))[p.sentido], g = trechoDe(b, p, t);
      return { tipo: 'onibus', cor: corDe[k], forma: fatiar(t.desenho, g.inicio, g.fim) };
    })).then(x => vivo && guardar(x), () => {});
    return () => { vivo = false; };
  }, [b, pernas]);
  return formas;
}
function trechoDe(b, p, t) {
  const sobe = Math.max(0, t.pontos.indexOf(b.porCodigo.get(p.sobe)));
  const desce = t.pontos.indexOf(b.porCodigo.get(p.desce), sobe + 1);
  return { inicio: t.metros[sobe], fim: t.metros[desce < 0 ? t.metros.length - 1 : desce] };
}

export default function Viagem() {
  const b = useBase(), j = jornada.usar(), agora = useBatida(), data = new Date(agora);
  const { lugar, quando, velocidade, falta } = useLugar();
  const perna = j.pernas[j.atual];
  const deOnibus = perna?.tipo === 'onibus';
  const linha = deOnibus ? b.porNumero.get(perna.linha) : null;
  const t = useTrajeto(linha ?? NADA, !!linha)?.[perna?.sentido];
  // Os ônibus da viagem, na ordem, para mostrar as trocas
  const onibus = useMemo(() => {
    const l = j.pernas.map((p, k) => ({ p, k })).filter(x => x.p.tipo === 'onibus' && b.porNumero.has(x.p.linha));
    const cores = coresDaViagem(l.map(x => b.porNumero.get(x.p.linha)));
    return l.map((x, n) => ({ ...x, linha: b.porNumero.get(x.p.linha), cor: cores[n], ordem: l.length > 1 ? n + 1 : undefined, sobe: b.porCodigo.get(x.p.sobe), desce: b.porCodigo.get(x.p.desce) }));
  }, [b, j.pernas]);
  const este = onibus.find(x => x.k === j.atual), proximo = onibus.find(x => x.k > j.atual), anterior = onibus.findLast(x => x.k < j.atual);
  const v = veiculo(linha), trilho = !!linha && linha.modo !== 'onibus';
  const trocando = !deOnibus && !!proximo && !!anterior;
  const andaAteOutro = este && proximo ? Math.round(distancia(parada(b, este.desce).lugar, parada(b, proximo.sobe).lugar)) : 0;
  const dentro = deOnibus && j.dentro, espera = deOnibus && !j.dentro;
  useTelaAcesa(!!j.modo && !j.chegou);

  // Caminho pela rua das partes a pé, buscado quando elas começam
  const pediu = useRef(0);
  useEffect(() => {
    if (!perna || deOnibus || perna.caminho || !lugar) return;
    pediu.current = Date.now();
    const por = c => jornada.mudar({ pernas: jornada.ler().pernas.map((p, k) => (k === j.atual ? { ...p, caminho: c, de: lugar } : p)) });
    if (perna.dentro) return por(noEstacao(lugar, perna.para, perna.dentro));
    tracar(perna.tipo, lugar, perna.para).then(por, () => por(emLinhaReta(lugar, perna.para)));
  }, [perna, !lugar]);

  // Deixa as próximas caminhadas prontas, pela rua, enquanto ainda há internet
  const semRua = j.chegou ? -1 : j.pernas.findIndex((p, k) => k > j.atual && p.tipo === 'pe' && !p.dentro && !p.caminho && distancia(p.de, p.para) > 40);
  useEffect(() => {
    if (semRua < 0) return;
    const { de, para } = j.pernas[semRua];
    caminhar(de, para).then(c => { const l = jornada.ler().pernas; if (l[semRua]?.para === para && !l[semRua].caminho) jornada.mudar({ pernas: l.map((p, k) => (k === semRua ? { ...p, caminho: c } : p)) }); });
  }, [semRua]);

  const geo = useMemo(() => {
    if (!perna) return null;
    if (deOnibus) {
      if (!t) return null;
      const g = trechoDe(b, perna, t), s = linha.sentidos[perna.sentido];
      return { desenho: t.desenho, ...g, segundos: s[3] ? ((g.fim - g.inicio) / s[3]) * s[2] * 60 : 600, metros: t.metros.filter(m => m >= g.inicio) };
    }
    const c = perna.caminho;
    return c && { desenho: c.desenho, inicio: 0, fim: medir(c.desenho).at(-1), segundos: c.segundos };
  }, [perna, t]);

  const ultimo = useRef(null);
  useEffect(() => { ultimo.current = geo && { andou: geo.inicio, em: j.desde || Date.now() }; }, [j.atual, j.dentro, !geo]);
  const m = geo && medirPerna(geo, lugar, quando, espera ? null : ultimo.current ?? { andou: geo.inicio, em: j.desde }, agora);
  if (m && !m.estimado && m.fora < 150) ultimo.current = { andou: m.andou, em: agora };
  const longe = m && !m.estimado && m.fora > (deOnibus ? 400 : 70);

  // Passa para a próxima parte, percebe o embarque e refaz o caminho
  const fora = useRef(0);
  useEffect(() => {
    if (!m || m.estimado || j.chegou) return;
    if (espera) { if (m.fora < 60 && m.andou - geo.inicio > 250 && m.falta > 0 && velocidade > 4) entrou(!trilho); return; }
    const alvo = deOnibus ? noTrajeto(geo.desenho, geo.fim).lugar : perna.para;
    if ((m.falta < 40 && m.fora < 80) || distancia(lugar, alvo) < 35) return proxima();
    if (longe && !deOnibus) {
      fora.current ||= agora;
      if (agora - fora.current > 6000 && agora - pediu.current > 20000) { fora.current = 0; jornada.mudar({ pernas: j.pernas.map((p, k) => (k === j.atual ? { ...p, caminho: null } : p)) }); }
    } else fora.current = 0;
  }, [agora]);

  // Alarme dois pontos antes
  const apitando = dentro && m && !longe && m.pontos <= 2 && !j.avisado && !j.chegou;
  useEffect(() => {
    if (!apitando) return;
    const avisar = () => { tocar(); avisoAlarme(proximo ? 'Prepare-se para trocar' : 'Prepare-se para descer', `${parada(b, b.porCodigo.get(perna.desce)).nome} está chegando. ${proximo ? `Desça e pegue a ${nomeDaLinha(proximo.linha)}` : `Linha ${perna.linha}`}`); };
    avisar();
    const x = setInterval(avisar, 4000);
    return () => { clearInterval(x); navigator.vibrate?.(0); };
  }, [apitando]);

  const depois = j.pernas.slice(j.atual + 1).reduce((s, p) => s + prevista(p), 0);
  const codigoSobe = espera && !trilho ? perna.sobe : null;
  const vivoPonto = useAoVivo(codigoSobe ? `/ponto/${codigoSobe}` : null);
  const vem = espera ? chegadas(b, b.porCodigo.get(perna.sobe), vivoPonto, data).find(c => c.linha === linha && c.sentido === perna.sentido) : null;
  const gps = useMemo(() => (vem?.onibus.length && vem.onibus.every(o => o.lat) ? vem.onibus : undefined), [vivoPonto.dados, !vem]);
  const vemEm = vem?.onibus[0]?.min ?? vem?.tabela[0];
  const segundos = espera ? (vemEm ?? 5) * 60 + (geo?.segundos ?? 0) + depois : (m?.segundos ?? (perna ? prevista(perna) : 0)) + depois;
  const chega = relogio(agoraEmSP(data).minutos + segundos / 60);
  const nomeDesce = deOnibus ? parada(b, b.porCodigo.get(perna.desce))?.nome : null;
  const nomeSobe = deOnibus ? parada(b, b.porCodigo.get(perna.sobe))?.nome : null;

  const passos = !deOnibus && perna?.caminho?.passos;
  const k = passos && m ? passos.findIndex(p => p.em > m.andou + 8) : -1;
  const passo = passos ? passos[k < 0 ? passos.length - 1 : k] : null;
  const ate = passo && m ? Math.max(0, (k < 0 ? geo.fim : passo.em) - m.andou) : 0;

  // Aviso fixo na barra do celular
  const titulo = j.chegou ? 'Você chegou' : trocando ? `Troque para a ${nomeDaLinha(proximo.linha)}` : dentro ? (m?.pontos ? `Faltam ${m.pontos} ${v.pontos} · ${linha.letreiro}` : `${v.no[0].toUpperCase()}${v.no.slice(1)} ${linha.letreiro}`) : espera ? `${linha.letreiro} ${vemEm === undefined ? 'sem previsão' : vemEm < 1 ? 'chegando' : `em ${vemEm} min`}` : `${duracao(segundos / 60)} até ${j.destino?.nome}`;
  const corpo = j.chegou ? j.destino?.nome : dentro ? `Desça em ${nomeDesce}, em ${duracao((m?.segundos ?? 0) / 60)}. ${proximo ? `Depois pegue a ${nomeDaLinha(proximo.linha)}` : `Chega às ${chega}`}` : espera ? `Espere em ${nomeSobe}` : passo?.texto ?? `Chega às ${chega}`;
  useEffect(() => { if (j.modo) avisoFixo(titulo, corpo ?? ''); }, [titulo, corpo]);

  // Mapa
  const formas = useFormas(b, j.pernas);
  const andou = m && geo ? Math.round((m.andou - geo.inicio) / 8) * 8 : 0;
  useCena({ linhas: formas.map((f, n) => ({ ...f, feito: j.chegou || n < j.atual ? Infinity : n === j.atual && !espera ? andou : f.tipo === 'onibus' ? undefined : 0 })) }, [formas, andou, j.atual, espera, j.chegou]);
  const { cor } = ajustes.usar();
  useCena({ destino: j.destino }, [j.destino, cor]);
  const meio = useMemo(() => (deOnibus && t && geo ? t.pontos.filter((_, n) => t.metros[n] >= geo.inicio && t.metros[n] <= geo.fim).map(i => ({ lugar: parada(b, i).lugar })) : []), [geo]);
  useCena({ paradas: meio }, [meio]);
  const marcas = useMemo(() => (j.chegou ? [] : marcasDaViagem(b, onibus, onibus.map(x => x.cor)).filter(x => {
    const k = onibus[x.trecho].k;
    return k > j.atual || (k === j.atual && !(x.sobe && dentro));
  }).concat(marcasAPe(j.pernas.slice(j.atual).map(p => p.tipo === 'pe' && p.caminho)))), [onibus, j.pernas, j.chegou, j.atual, dentro]);
  useCena({ marcas }, [marcas]);
  const estimada = m?.estimado ? noTrajeto(geo.desenho, m.andou) : null;
  const guiando = !!j.modo && !espera && !j.chegou;
  useCena({ nav: guiando ? { lugar: estimada?.lugar, rumo: geo && m ? noTrajeto(geo.desenho, m.andou + 15).rumo : null, zoom: velocidade > 14 ? 16 : velocidade > 7 ? 16.7 : 17.4 } : null, base: 170 }, [guiando, estimada?.lugar[0].toFixed(4), andou, velocidade > 7, velocidade > 14]);
  useEffect(() => { if (espera && geo) { const p = noTrajeto(geo.desenho, geo.inicio).lugar; mostrar({ base: 230 }); enquadrar(lugar && distancia(lugar, p) < 1500 ? [lugar, p, noTrajeto(geo.desenho, geo.inicio - 900).lugar] : [p], 15.5); } }, [espera, !geo]);

  const [recado, avisar] = useState('');
  const carros = useAoVivo(dentro && !trilho ? `/linha/${perna.linha}/${perna.sentido}` : null);
  const carro = dentro && lugar && carros.dados?.onibus.filter(o => sinal(o.visto).estado === 'bom').map(o => ({ ...o, d: distancia([o.lat, o.lon], lugar) })).filter(o => o.d < 150).sort((x, y) => x.d - y.d)[0];
  async function dividir() {
    const p = dentro ? new URLSearchParams({ ate: String(Math.floor(agora / 60000) + 180), chega: relogio(agoraEmSP(data).minutos + (m?.segundos ?? 0) / 60), ...(carro && { carro: carro.id }) }) : null;
    const text = dentro ? `Estou ${v.no}, ${nomeDaLinha(linha)}, sentido ${linha.sentidos[perna.sentido][0]}. Desço em ${nomeDesce} por volta das ${p.get('chega')}.` : `Estou indo para ${j.destino.nome}. Chego por volta das ${chega}.`;
    const url = p && !trilho ? `${location.origin}${location.pathname}#/acompanhar/${perna.linha}/${perna.sentido}/${perna.desce}?${p}` : undefined;
    try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText([text, url].filter(Boolean).join(' ')); avisar('Copiado'); setTimeout(() => avisar(''), 2000); } } catch { /* fechou a janela */ }
  }
  if (!j.modo || (deOnibus && !linha)) return null;
  const sair = () => { encerrar(); location.hash = '/'; };
  return (
    <>
      <motion.section className={`guia${apitando ? ' agora' : ''}`} initial={{ y: -120, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -120, opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 32 }} aria-live="polite">
        {j.chegou ? <><span className="curva"><Curva tipo={4} /></span><div><strong>Você chegou</strong><p>{j.destino.nome}</p></div></>
          : dentro ? (
            <div className="no-onibus">
              <header><Placa linha={linha} cor={este?.cor} ordem={este?.ordem} /><span>{linha.sentidos[perna.sentido][0]}</span>{carro && <small>Carro {carro.id}</small>}</header>
              <div className="numeros">
                <p><strong>{m?.pontos ?? '…'}</strong>{m?.pontos === 1 ? v.ponto : v.pontos}</p>
                <p><strong>{m ? Math.max(1, Math.round(m.segundos / 60)) : '…'}</strong>min</p>
                <p><strong>{m ? relogio(agoraEmSP(data).minutos + m.segundos / 60) : '…'}</strong>chegada</p>
              </div>
              <p>Desça em <b>{nomeDesce}</b></p>
              {proximo && <p className="depois-troca"><IconeTrocar /><span>Depois pegue {seguinte(linha, proximo.linha)}: <Placa linha={proximo.linha} cor={proximo.cor} ordem={proximo.ordem} /> {andaAteOutro > 40 ? `a ${minutosAPe(andaAteOutro)} min a pé, em ${parada(b, proximo.sobe).nome}` : proximo.linha.modo === 'onibus' ? 'no mesmo ponto' : 'na mesma estação'}</span></p>}
              {longe && <p className="obs">Você está longe do trajeto desta linha.</p>}
              {m?.estimado && !longe && <p className="obs">Sem GPS agora. Calculando pelo tempo.</p>}
              {apitando && <button className="botao cheio" onClick={() => { liberarSom(); jornada.mudar({ avisado: true }); }}>Já vi, vou descer</button>}
            </div>
          ) : espera ? (
            <div className="no-onibus">
              {anterior && <p className="outro"><IconeTrocar />Agora é {seguinte(anterior.linha, linha)}. Não volte para a {nomeDaLinha(anterior.linha)}</p>}
              <header><Placa linha={linha} cor={este?.cor} ordem={este?.ordem} /><span>{linha.sentidos[perna.sentido][0]}</span></header>
              <div className="espera"><strong>{vemEm === undefined ? 'Sem previsão' : vemEm < 1 ? 'Chegando' : `${vemEm} min`}</strong><span>Espere em {nomeSobe}{!vem?.onibus.length && vemEm !== undefined && <small>{trilho ? 'Pelo intervalo da tabela' : 'Pela tabela. No mapa, a posição é prevista'}</small>}</span></div>
              <button className="botao cheio" onClick={() => { liberarSom(); entrou(!trilho); }}><IconeOnibus />Entrei {v.no}</button>
            </div>
          ) : <><span className="curva">{passo && <Curva tipo={passo.tipo} />}</span><div><strong>{passo ? (ate > 15 ? metrosOuKm(ate) : 'Agora') : 'Calculando'}</strong><p>{falta && !lugar ? 'Ligue a localização' : passo?.texto ?? 'Montando o caminho'}</p>{proximo && <p className="ate-onibus">{trocando ? 'Troca: vá pegar a ' : 'Vá pegar a '}<Placa linha={proximo.linha} cor={proximo.cor} ordem={proximo.ordem} /> em {parada(b, proximo.sobe).nome}</p>}</div></>}
      </motion.section>
      {espera && linha && geo && !trilho && <Frota linha={linha} sentido={perna.sentido} ate={geo.inicio} ao_vivo={gps} quantos={2} acompanhar cor={este?.cor} />}
      {guiando && <div className="velocimetro"><b>{Math.round(velocidade * 3.6)}</b>km/h</div>}
      <motion.section className="pe-viagem" initial={{ y: 200 }} animate={{ y: 0 }} exit={{ y: 200 }} transition={{ type: 'spring', stiffness: 320, damping: 34 }}>
        {onibus.length > 1 && !j.chegou && (
          <ol className="etapas" aria-label="Etapas da viagem">{j.pernas.map((p, k) => {
            const o = onibus.find(x => x.k === k);
            return <li key={k} aria-current={k === j.atual ? 'step' : undefined} className={k < j.atual ? 'feita' : ''}>{o ? <Placa linha={o.linha} cor={o.cor} ordem={o.ordem} /> : <IconePe />}</li>;
          })}</ol>
        )}
        <a className="redondo" href="#/" aria-label="Diminuir a viagem"><IconeBaixo /></a>
        <div>{j.chegou ? <strong>Fim da viagem</strong> : <><strong>{duracao(segundos / 60)}</strong><span>{!deOnibus && m ? `${metrosOuKm(m.falta)} · ` : ''}{chega}{j.pernas.length > 1 && ` em ${j.destino.nome}`}</span></>}{recado && <small role="status">{recado}</small>}</div>
        {!j.chegou && <button className="redondo" onClick={dividir} aria-label="Mandar para alguém"><IconeCompartilhar /></button>}
        <button className="botao encerrar" onClick={sair}>{j.chegou ? 'Pronto' : 'Encerrar'}</button>
      </motion.section>
    </>
  );
}

/** Escolher onde descer, para quem já está entrando no ônibus. */
export function Embarque({ linha, sentido, ponto }) {
  const b = useBase(), t = useTrajeto(linha)?.[sentido];
  const [frase, mudar] = useState('');
  useCena({ ponto: ponto ?? null, linhas: t ? [{ tipo: 'onibus', forma: t.desenho, cor: linha.cor }] : [] }, [t]);
  const de = t ? Math.max(0, t.pontos.indexOf(ponto)) : 0, q = frase.trim().toLowerCase();
  const lista = t ? t.pontos.slice(de + 1).map(i => parada(b, i)).filter(p => !q || `${p.nome} ${p.referencia}`.toLowerCase().includes(q)) : [];
  return (
    <div className="tela">
      <header className="linha-topo"><Placa linha={linha} /><h1>Onde você vai descer?</h1></header>
      <label className="campo"><input type="search" value={frase} onChange={e => mudar(e.target.value)} placeholder="Procurar o ponto" aria-label="Procurar o ponto" /></label>
      <ul className="simples">{lista.map((p, k) => <li key={`${p.i}-${k}`}><button onClick={() => iniciar('onibus', { nome: p.nome, lugar: p.lugar }, [{ tipo: 'onibus', linha: linha.numero, sentido, sobe: b.p.codigo[t.pontos[de]], desce: p.codigo }], true)}><b>{p.nome}</b><small>{p.referencia}</small></button></li>)}</ul>
    </div>
  );
}

/** Página de quem recebeu o link. */
export function Acompanhar({ linha, sentido, desce, carro, chega, ate }) {
  const b = useBase(), agora = useBatida(15000), p = parada(b, desce);
  const vencido = !(Number(ate) * 60000 > agora);
  const vivo = useAoVivo(vencido ? null : `/ponto/${p.codigo}`);
  const o = vivo.dados?.linhas.find(l => l.letreiro === linha.numero)?.onibus.find(x => x.id === carro);
  const t = useTrajeto(linha)?.[sentido];
  useCena({ ponto: vencido ? null : desce, linhas: t && !vencido ? [{ tipo: 'onibus', forma: t.desenho, cor: linha.cor }] : [] }, [t, vencido]);
  useEffect(() => { enquadrar([p.lugar], 15); }, []);
  if (vencido) return <div className="tela"><h1>Este link venceu</h1><p className="dica">Ele vale por 3 horas. Peça um novo para quem mandou.</p></div>;
  return (
    <div className="tela">
      <header className="linha-topo"><Placa linha={linha} /><h1><small>Sentido</small>{linha.sentidos[sentido][0]}</h1></header>
      <div className="resumo-rota"><strong>{o?.chega ?? chega ?? 'A caminho'}</strong><span>em {p.nome}</span><small>{o ? 'Prevista agora, pela SPTrans' : 'Prevista quando o link foi enviado'}{carro && `. Carro ${carro}`}. O link não mostra a localização da pessoa.</small></div>
    </div>
  );
}
