import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { buscar, estacoes, limpar, parada, parecidos, useBase } from './dados.js';
import { procurar, procurarMais } from './servicos.js';
import { lembrar, lugares, partida, recentes, SEM_PARTIDA } from './ajustes.js';
import { tentar, useLugar } from './lugar.js';
import { ligacao } from './ligacao.js';
import { useVoz } from './voz.js';
import { IconeCasa, IconeFechar, IconeLugar, IconeMicrofone, IconeMira, IconeOnibus, IconePonto, IconeRelogio, IconeTrabalho, IconeUsar, IconeVoltar } from './Icones.jsx';

const DESENHO = { lugar: IconeLugar, estacao: IconeLugar, ponto: IconePonto, linha: IconeOnibus };
const ALVO = { casa: 'sua casa', trabalho: 'seu trabalho ou faculdade' };
const PERGUNTA = { partida: 'De onde você vai sair?' };

/** O que já foi digitado fica apagado e o resto fica forte, como nas buscas conhecidas. */
function Nome({ texto, frase }) {
  const i = frase ? limpar(texto).indexOf(limpar(frase.trim())) : -1;
  if (i < 0 || texto.length !== limpar(texto).length) return <b>{texto}</b>;
  const f = i + frase.trim().length;
  return <b>{texto.slice(0, i)}<i>{texto.slice(i, f)}</i>{texto.slice(f)}</b>;
}

export default function Pesquisa({ salvar }) {
  const b = useBase();
  const { lugar } = useLugar(), saida = partida.usar();
  const { lista: antes } = recentes.usar();
  const salvos = lugares.usar();
  const [frase, mudar] = useState('');
  const [fora, achar] = useState({ frase: '', lista: [], erro: false });
  const [trens, guardarTrens] = useState([]);
  const campo = useRef(null);
  const voz = useVoz(mudar);
  const q = useDeferredValue(frase.trim());
  useEffect(() => { campo.current?.focus(); estacoes().then(guardarTrens, () => {}); }, []);

  useEffect(() => {
    if (q.length < 3) return;
    const corte = new AbortController();
    // Espera a pessoa parar de digitar, para não pedir a cada letra
    const x = setTimeout(() => procurar(q, lugar, corte.signal).then(lista => achar({ frase: q, lista, erro: false }), e => { if (e.name !== 'AbortError') achar({ frase: q, lista: [], erro: true }); }), 350);
    return () => { clearTimeout(x); corte.abort(); };
  }, [q]);

  const daqui = useMemo(() => {
    if (q.length < 2) return { linhas: [], perto: [] };
    const r = buscar(b, q, 40), palavras = limpar(q).split(/\s+/);
    const est = trens.filter(e => palavras.every(p => limpar(`estação ${e[0]}`).includes(p))).slice(0, 3).map(e => ({ tipo: 'estacao', nome: `Estação ${e[0]}`, detalhe: e[3].join(', '), lugar: [e[1] / 1e5, e[2] / 1e5] }));
    const pontos = (i => { const p = parada(b, i); return { tipo: 'ponto', nome: p.nome, detalhe: `Ponto de ônibus${p.referencia ? `, ${p.referencia}` : ''}`, codigo: p.codigo, lugar: p.lugar }; });
    const vistos = new Set();
    const achados = (r?.paradas ?? []).map(pontos).filter(p => !vistos.has(p.nome) && vistos.add(p.nome));
    return {
      linhas: (r?.linhas ?? []).filter(l => l.modo !== 'onibus' || /\d/.test(q) || achados.length + est.length === 0).slice(0, 5).map(l => ({ tipo: 'linha', nome: l.modo === 'onibus' ? l.numero : l.nome, detalhe: l.modo === 'onibus' ? l.nome : `${l.modo === 'trem' ? 'Trem' : 'Metrô'}, ${l.sentidos.map(s => s[0]).join(' e ')}`, numero: l.numero, trilho: l.modo !== 'onibus', sentido: l.sentidos[0] ? 0 : 1 })),
      perto: [...est, ...achados.slice(0, 5)],
      quase: achados.length || est.length ? [] : parecidos(b, q).map(pontos)
    };
  }, [b, q, trens]);
  // Busca extra, só quando a pessoa toca no botão ou no "pesquisar" do teclado
  const [mais, buscarMais] = useState({ frase: '', fase: '' });
  const nestaFrase = mais.frase === q ? mais.fase : '';
  function procurarEmOutro() {
    buscarMais({ frase: q, fase: 'procurando' });
    procurarMais(q).then(lista => { achar({ frase: q, lista, erro: false }); buscarMais({ frase: q, fase: 'fim' }); }, () => buscarMais({ frase: q, fase: 'erro' }));
  }
  const certo = fora.frase === q;
  const soNumero = /^[0-9n][0-9a-z]{2,3}(-\d*)?$/i.test(q);
  const lista = q.length < 2 ? null : [...daqui.linhas.filter(l => l.trilho || soNumero), ...(certo ? fora.lista : []), ...daqui.perto, ...daqui.linhas.filter(l => !l.trilho && !soNumero), ...(certo && !fora.lista.length ? daqui.quase : [])];
  const util = salvar ? lista?.filter(x => x.lugar) : lista;

  function abrir(x) {
    if (salvar === 'partida') {
      if (x.tipo !== 'fixo') lembrar({ ...x });
      partida.mudar({ nome: x.nome, lugar: x.lugar });
      history.back();
      return;
    }
    if (salvar) {
      lugares.mudar({ [salvar]: { nome: x.nome, lugar: x.lugar } });
      history.back();
      return;
    }
    if (x.tipo !== 'fixo') lembrar({ ...x });
    location.replace(x.tipo === 'linha' ? `#/linha/${x.numero}/${x.sentido}` : x.tipo === 'ponto' ? `#/ponto/${x.codigo}` : ligacao(x.nome, x.lugar));
  }
  const Linha = ({ x, Icone }) => {
    const D = Icone ?? DESENHO[x.tipo] ?? IconeLugar;
    return (
      <li className="achado">
        <button onClick={() => abrir(x)}><span className="roda"><D /></span><span><Nome texto={x.nome} frase={lista ? q : ''} /><small>{x.detalhe}</small></span></button>
        {lista && <button className="usar" aria-label={`Completar com ${x.nome}`} onClick={() => { mudar(`${x.nome} `); campo.current?.focus(); }}><IconeUsar /></button>}
      </li>
    );
  };
  return (
    <motion.div className="pesquisa" initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 26 }} transition={{ duration: 0.2 }}>
      <form className="barra" role="search" onSubmit={e => { e.preventDefault(); if (util?.length) abrir(util[0]); else if (certo && q.length > 2 && !nestaFrase) procurarEmOutro(); }}>
        <button type="button" onClick={() => history.back()} aria-label="Voltar"><IconeVoltar /></button>
        <input ref={campo} value={frase} onChange={e => { voz.parar(); mudar(e.target.value); }} placeholder={voz.ouvindo ? 'Fale o lugar, a rua ou a linha' : salvar ? PERGUNTA[salvar] ?? `Onde é ${ALVO[salvar]}?` : 'Rua, lugar, CEP ou linha'} aria-label="Pesquisar" autoComplete="off" autoCorrect="off" enterKeyHint="search" />
        {voz.pode && (voz.ouvindo || !frase) && <button type="button" className={voz.ouvindo ? 'ouvindo' : ''} aria-pressed={voz.ouvindo} aria-label={voz.ouvindo ? 'Parar de ouvir' : 'Pesquisar com voz'} onClick={() => { campo.current?.blur(); voz.ouvindo ? voz.parar() : voz.ouvir(); }}><IconeMicrofone /></button>}
        {frase && !voz.ouvindo && <button type="button" onClick={() => { mudar(''); campo.current?.focus(); }} aria-label="Limpar"><IconeFechar /></button>}
      </form>
      {!salvar && <a className="saindo" href="#/partida"><IconeMira /><span>Saindo de <b>{saida.nome ?? 'onde estou'}</b></span><em>Trocar</em></a>}
      <div className="achados">
        {voz.recado && <p className="aviso" role="status">{voz.recado}</p>}
        {!lista && (
          <>
            {!salvar && <ul>
              {salvos.casa ? <Linha x={{ ...salvos.casa, nome: 'Casa', detalhe: salvos.casa.nome, tipo: 'fixo' }} Icone={IconeCasa} /> : <li className="achado"><a href="#/salvar/casa"><span className="roda"><IconeCasa /></span><span><b>Casa</b><small>Definir endereço</small></span></a></li>}
              {salvos.trabalho ? <Linha x={{ ...salvos.trabalho, nome: 'Trabalho', detalhe: salvos.trabalho.nome, tipo: 'fixo' }} Icone={IconeTrabalho} /> : <li className="achado"><a href="#/salvar/trabalho"><span className="roda"><IconeTrabalho /></span><span><b>Trabalho ou faculdade</b><small>Definir endereço</small></span></a></li>}
            </ul>}
            {salvar === 'partida' && <ul>
              <li className="achado"><button onClick={() => { partida.mudar(SEM_PARTIDA); if (!lugar) tentar(); history.back(); }}><span className="roda"><IconeMira /></span><span><b>Onde estou agora</b><small>Pela localização do celular</small></span></button></li>
              {salvos.casa && <Linha x={{ ...salvos.casa, nome: 'Casa', detalhe: salvos.casa.nome, tipo: 'fixo' }} Icone={IconeCasa} />}
              {salvos.trabalho && <Linha x={{ ...salvos.trabalho, nome: 'Trabalho', detalhe: salvos.trabalho.nome, tipo: 'fixo' }} Icone={IconeTrabalho} />}
            </ul>}
            {salvar && salvar !== 'partida' && lugar && <ul><li className="achado"><button onClick={() => abrir({ nome: 'Onde salvei', lugar })}><span className="roda"><IconeLugar /></span><span><b>Usar onde estou agora</b></span></button></li></ul>}
            {antes.length > 0 && <><div className="entre"><h2>Recentes</h2><button className="texto" onClick={() => recentes.mudar({ lista: [] })}>Limpar</button></div>
              <ul>{antes.filter(x => !salvar || x.lugar).map((x, k) => <Linha key={k} x={x} Icone={x.tipo === 'linha' ? IconeOnibus : IconeRelogio} />)}</ul></>}
          </>
        )}
        {util && <ul>{util.map((x, k) => <Linha key={`${x.tipo}${x.nome}${k}`} x={x} />)}</ul>}
        {util && q.length > 2 && !certo && <p className="dica" role="status">Procurando endereços</p>}
        {certo && fora.erro && nestaFrase !== 'erro' && <p className="dica">O serviço de endereços não respondeu.</p>}
        {certo && !fora.erro && util?.length === 0 && <p className="dica">Não achei “{q}”. {nestaFrase === 'fim' ? 'Tente a rua com o bairro, o CEP, ou toque no lugar pelo mapa.' : 'Posso procurar em outro serviço.'}</p>}
        {nestaFrase === 'erro' && <p className="dica" role="status">A outra busca também não respondeu. Confira a internet, ou toque no lugar pelo mapa.</p>}
        {certo && q.length > 2 && !fora.lista.length && nestaFrase !== 'fim' && <button className="botao mais-busca" disabled={nestaFrase === 'procurando'} onClick={procurarEmOutro}>{nestaFrase === 'procurando' ? 'Procurando' : nestaFrase === 'erro' ? 'Tentar de novo' : 'Procurar em mais lugares'}</button>}
        {util?.length > 0 && <p className="credito">Endereços do OpenStreetMap</p>}
      </div>
    </motion.div>
  );
}
