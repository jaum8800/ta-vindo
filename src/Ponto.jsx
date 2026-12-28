import { Fragment, useEffect, useMemo, useState } from 'react';
import { parada, useBase } from './dados.js';
import { alternar, usePontos } from './guardados.js';
import { chegadas, useAgora, useAoVivo } from './aovivo.js';
import { distancia, minutosAPe, sinal } from './tempo.js';
import { enquadrar, useCena } from './cena.js';
import { useLugar } from './lugar.js';
import { ligacao } from './ligacao.js';
import Chegada, { Aviso, useTrajeto } from './Chegada.jsx';
import { Alternativa, PlanoB } from './Ajudas.jsx';
import Frota from './Frota.jsx';
import { IconeFechar } from './Icones.jsx';

const NADA = {};
export default function Ponto({ i }) {
  const b = useBase(), p = parada(b, i), data = useAgora();
  const salvo = usePontos().find(x => x.codigo === p.codigo);
  const vivo = useAoVivo(`/ponto/${p.codigo}`);
  const { lugar } = useLugar();
  const [escolha, escolher] = useState(null);
  const lista = chegadas(b, i, vivo, data);
  const minha = c => !!salvo?.linhas.includes(c.linha.numero);
  const ordem = [...lista.filter(minha), ...lista.filter(c => !minha(c))];
  const e = lista.find(c => escolha === c.linha.numero + c.sentido) ?? ordem.find(c => c.linha.i !== undefined && (c.onibus.length || c.tabela.length));
  const linha = e?.linha, s = e?.sentido;
  const t = useTrajeto(linha ?? NADA, !!linha)?.[s];
  const daLinha = useAoVivo(linha ? `/linha/${linha.numero}/${s}` : null);
  const carros = useMemo(() => daLinha.dados?.onibus.filter(o => sinal(o.visto).estado !== 'perdido'), [daLinha.dados]);
  useCena({ ponto: i }, [i]);
  useCena({ linhas: t ? [{ tipo: 'onibus', forma: t.desenho, cor: linha.cor }] : [] }, [t]);
  useEffect(() => { enquadrar([p.lugar], 16); }, [i]);
  const metros = lugar && distancia(lugar, p.lugar);
  return (
    <div className="tela">
      <header className="lugar-topo"><div><h1>{salvo?.apelido || p.nome}</h1><p>{[salvo?.apelido && p.nome, p.referencia].filter(Boolean).join(' · ')}</p></div><a href="#/" className="redondo" aria-label="Fechar"><IconeFechar /></a></header>
      <div className="acoes">
        <a className="botao cheio" href={ligacao(p.nome, p.lugar, 'pe')}>Ir até o ponto{metros && metros < 4000 ? `, ${minutosAPe(metros)} min` : ''}</a>
        <button className="botao" onClick={() => alternar(p.codigo)}>{salvo ? 'Tirar' : 'Salvar'}</button>
      </div>
      <Aviso vivo={vivo} />
      <ul className="cartao chegadas" aria-busy={!!vivo.carregando}>
        {ordem.map(c => {
          const sim = c === e;
          return (
            <Fragment key={c.linha.numero + c.sentido}>
              <Chegada c={c} codigo={p.codigo} vivo={vivo} minha={minha(c)} lugarDoPonto={p.lugar} comEstrela escolhida={sim} escolher={x => escolher(x.linha.numero + x.sentido)}>
                {sim && c.linha.i !== undefined && <div className="acoes-linha"><a className="botao cheio" href={`#/embarque/${c.linha.numero}/${c.sentido}?ponto=${p.codigo}`}>Entrei neste</a><a className="botao" href={`#/linha/${c.linha.numero}/${c.sentido}?ponto=${p.codigo}`}>Ver trajeto</a></div>}
              </Chegada>
              {minha(c) && <Alternativa i={i} c={c} lista={lista} />}
            </Fragment>
          );
        })}
      </ul>
      {linha && linha.i !== undefined && <Frota linha={linha} sentido={s} ate={e.metros} ao_vivo={carros} quantos={3} />}
      <PlanoB i={i} lista={lista} data={data} />
      <p className="dica">A estrela marca as linhas que você pega.</p>
    </div>
  );
}
