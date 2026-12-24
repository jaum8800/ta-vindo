import { IconeVoltar } from './Icones.jsx';

const chegou = history.length;
export default function Voltar() {
  return (
    <a className="voltar" href="#/" onClick={e => { if (history.length > chegou) { e.preventDefault(); history.back(); } }}>
      <IconeVoltar />Voltar
    </a>
  );
}
