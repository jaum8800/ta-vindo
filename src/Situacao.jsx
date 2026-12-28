import { quandoFoi } from './situacao.js';
import { IconeInfo } from './Icones.jsx';

/** Aviso de problema na linha. Amarelo para lentidão, vermelho para parada ou fechada, cinza se a informação é velha. */
export default function Situacao({ s, curto }) {
  if (!s) return null;
  const cor = s.defasado ? 'velha' : s.nivel === 'atencao' ? 'lenta' : 'parada';
  if (curto) return s.defasado ? null : <em className={`situacao ${cor}`}>L{s.numero}: {s.status}</em>;
  return (
    <div className={`situacao cheia ${cor}`} role="status"><IconeInfo />
      <div><b>{s.defasado ? `Último aviso da Linha ${s.numero}: ${s.status}` : s.status}</b>
        {s.descricao && <p>{s.descricao}</p>}
        <small>{s.defasado ? `Publicado ${quandoFoi(s.atualizado)}. Já pode ter mudado.` : `CPTM, ${quandoFoi(s.atualizado)}`}</small></div>
    </div>
  );
}
