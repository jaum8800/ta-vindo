import { useEffect, useState } from 'react';
import { parada, useBase } from './dados.js';
import { acompanhar, useLugar } from './lugar.js';
import { useAgora, useAoVivo } from './aovivo.js';
import { agoraEmSP, distancia, faltamPontos, ondeEsta, relogio } from './tempo.js';
import { comecar, liberarSom, terminar, tocar, useTelaAcesa, viagem } from './viagem.js';
import { Placa, metrosOuKm, useTrajeto } from './Chegada.jsx';
import { Bilhete } from './Ajudas.jsx';
import Voltar from './Voltar.jsx';

/** Escolher onde descer, antes de começar. */
export function Embarque({ linha, sentido, ponto }) {
  const b = useBase();
  const t = useTrajeto(linha)?.[sentido];
  const [frase, mudar] = useState('');
  if (!t) return <div className="tela"><Voltar /><p className="aviso">Carregando os pontos da linha.</p></div>;
  const de = Math.max(0, t.pontos.indexOf(ponto));
  const q = frase.trim().toLowerCase();
  const lista = t.pontos.slice(de + 1).map(i => parada(b, i)).filter(p => !q || `${p.nome} ${p.referencia}`.toLowerCase().includes(q));
  return (
    <div className="tela por-baixo">
      <Voltar />
      <header className="linha-topo"><Placa linha={linha} /><h1>Onde você vai descer?</h1></header>
      <p className="dica">O celular vibra e toca 2 pontos antes. Deixe o aplicativo aberto e com volume: com a tela apagada, o navegador para o GPS.</p>
      <ul className="lista">{lista.map((p, k) => <li key={`${p.i}-${k}`}><button className="item" onClick={() => comecar(linha.numero, sentido, b.p.codigo[ponto] ?? null, p.codigo)}><span className="nome"><b>{p.nome}</b><small>{p.referencia}</small></span></button></li>)}</ul>
      <div className="barra-baixo"><label className="campo"><input type="search" value={frase} onChange={e => mudar(e.target.value)} placeholder="Procurar o ponto" aria-label="Procurar o ponto" /></label></div>
    </div>
  );
}

const NADA = {};
export default function Viagem() {
  const b = useBase();
  const v = viagem.usar();
  const linha = b.porNumero.get(v.linha);
  const data = useAgora();
  const { lugar, erro } = useLugar();
  const t = useTrajeto(linha ?? NADA, !!linha)?.[v.sentido];
  const vivo = useAoVivo(linha ? `/linha/${linha.numero}/${v.sentido}` : null);
  const [recado, avisar] = useState('');
  useEffect(acompanhar, []);
  useTelaAcesa(!!linha);

  const desce = b.porCodigo.get(v.desce), s = linha?.sentidos[v.sentido];
  const k = t ? t.pontos.lastIndexOf(desce) : -1;
  const fim = k >= 0 ? t.metros[k] : 0;
  const onde = t && lugar && k >= 0 ? ondeEsta(t.desenho, lugar, fim + 600) : null;
  const naRota = onde && onde.fora < 400;
  const faltam = naRota ? faltamPontos(t.metros, onde.metros, fim) : null;
  const metros = naRota ? Math.max(0, fim - onde.metros) : null;
  const hora = naRota && s?.[3] ? relogio(agoraEmSP(data).minutos + (metros / s[3]) * s[2]) : null;
  const perto = faltam !== null && faltam <= 2;
  const apitando = perto && !v.avisado;
  useEffect(() => {
    if (!apitando) return;
    tocar();
    const x = setInterval(tocar, 3000);
    return () => { clearInterval(x); navigator.vibrate?.(0); };
  }, [apitando]);

  if (!linha || desce === undefined) return <div className="tela"><header className="topo"><h1>Nenhuma viagem agora</h1></header><p className="dica">Toque em um ponto no mapa, escolha a linha e depois em Entrei neste.</p><a className="botao cheio" href="#/">Abrir o mapa</a></div>;
  const p = parada(b, desce);
  const carro = lugar && vivo.dados?.onibus.map(o => ({ id: o.id, d: distancia([o.lat, o.lon], lugar) })).filter(o => o.d < 150).sort((x, y) => x.d - y.d)[0];

  async function dividir() {
    const q = new URLSearchParams({ ate: String(Math.floor(Date.now() / 60000) + 180) });
    if (carro) q.set('carro', carro.id);
    if (hora) q.set('chega', hora);
    const url = `${location.origin}${location.pathname}#/acompanhar/${linha.numero}/${v.sentido}/${v.desce}?${q}`;
    const text = `Estou no ônibus ${linha.numero}, sentido ${s[0]}${carro ? `, carro ${carro.id}` : ''}. Vou descer em ${p.nome}${hora ? `, por volta das ${hora}` : ''}.`;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); avisar('Link copiado.'); }
    } catch { /* a pessoa fechou a janela de compartilhar */ }
  }
  return (
    <div className="tela">
      <header className="linha-topo"><Placa linha={linha} /><h1><small>Sentido</small>{s[0]}</h1></header>
      <section className={`contagem${apitando ? ' agora' : ''}`} aria-live="polite">
        {faltam === null ? <p>{erro || (onde ? 'Você está longe do trajeto desta linha.' : 'Esperando o GPS.')}</p>
          : faltam === 0 ? <strong>É aqui</strong> : <><strong>{faltam}</strong><span>{faltam === 1 ? 'ponto para descer' : 'pontos para descer'}</span></>}
        <h2>{p.nome}</h2>
        {metros !== null && <p>{metrosOuKm(metros)}{hora && `, por volta das ${hora}`}</p>}
        {apitando && <button className="botao cheio" onClick={() => { liberarSom(); viagem.mudar({ avisado: true }); }}>Já vi, vou descer</button>}
      </section>
      <Bilhete data={data} completo />
      <div className="acoes">
        <button className="botao cheio" onClick={dividir}>Mandar para alguém</button>
        <button className="botao" onClick={() => { liberarSom(); tocar(); }}>Testar o alarme</button>
        <button className="botao" onClick={() => { terminar(); location.hash = '/'; }}>Desci</button>
      </div>
      {recado && <p className="aviso" role="status">{recado}</p>}
      <p className="dica">O link vale 3 horas e mostra {carro ? `o ônibus ${carro.id}` : 'a linha e a hora prevista'}, não a sua localização. Deixe a tela acesa para o alarme funcionar.</p>
    </div>
  );
}

/** Página de quem recebeu o link. */
export function Acompanhar({ linha, sentido, desce, carro, chega, ate }) {
  const b = useBase();
  const vencido = Number(ate) * 60000 < Date.now();
  const p = parada(b, desce);
  const vivo = useAoVivo(vencido ? null : `/ponto/${p.codigo}`);
  const data = useAgora();
  const s = linha.sentidos[sentido];
  const o = vivo.dados?.linhas.find(l => l.letreiro === linha.numero)?.onibus.find(x => x.id === carro);
  if (vencido) return <div className="tela"><header className="topo"><h1>Este link venceu</h1></header><p className="dica">Ele vale por 3 horas. Peça um novo para quem mandou.</p><a className="botao cheio" href="#/">Abrir o Tá Vindo</a></div>;
  return (
    <div className="tela">
      <header className="linha-topo"><Placa linha={linha} /><h1><small>Sentido</small>{s[0]}</h1></header>
      <section className="contagem">
        <strong>{o?.chega ?? chega ?? 'A caminho'}</strong>
        <h2>{p.nome}</h2>
        <p>{o ? 'Hora prevista agora, pela SPTrans' : chega ? 'Hora prevista quando o link foi enviado' : 'Sem hora prevista'}{carro && `. Ônibus ${carro}`}</p>
      </section>
      <a className="botao cheio" href={`#/linha/${linha.numero}/${sentido}?ponto=${p.codigo}`}>Ver a linha no mapa</a>
      <p className="dica">Atualizado às {relogio(agoraEmSP(data).minutos)}. O link acompanha o ônibus, não o celular da pessoa.</p>
    </div>
  );
}
