import { ajustes, MAPAS, TEMAS } from './ajustes.js';
import { useBase } from './dados.js';
import { useAgora } from './aovivo.js';
import { Bilhete } from './Ajudas.jsx';
import { embarcar } from './viagem.js';
import { reais, TARIFA } from './tarifa.js';
import Instalar from './Instalar.jsx';

const Escolha = ({ nome, opcoes, valor, mudar }) => (
  <fieldset><legend>{nome}</legend><div className="segmentos">{Object.entries(opcoes).map(([k, n]) => <button key={k} aria-pressed={valor === k} onClick={() => mudar(k)}>{n}</button>)}</div></fieldset>
);
const Chave = ({ nome, detalhe, valor, mudar }) => (
  <label className="chave"><input type="checkbox" checked={valor} onChange={e => mudar(e.target.checked)} /><span>{nome}<small>{detalhe}</small></span></label>
);

export default function Mais() {
  const a = ajustes.usar(), b = useBase(), data = useAgora();
  const m = ajustes.mudar;
  return (
    <div className="tela">
      <header className="topo"><h1>Mais</h1></header>
      <section className="cartao opcoes">
        <Chave nome="Sol forte" detalhe="Números maiores e contraste máximo" valor={a.sol} mudar={sol => m({ sol })} />
        <Chave nome="Só texto" detalhe="Não carrega o mapa e gasta menos internet" valor={a.texto} mudar={texto => m({ texto })} />
        <Chave nome="Rota cautelosa à noite" detalhe="Depois das 20h, anda menos e evita troca. Não garante segurança" valor={a.cautela} mudar={cautela => m({ cautela })} />
        <a className="chave" href="#/discreto"><span>Tela discreta<small>Fica preta, só com uma linha de texto embaixo</small></span></a>
      </section>
      <Escolha nome="Tema" opcoes={TEMAS} valor={a.tema} mudar={tema => m({ tema, sol: false })} />
      <Escolha nome="Mapa" opcoes={MAPAS} valor={a.mapa} mudar={mapa => m({ mapa })} />
      <h2 className="grupo">Bilhete Único</h2>
      <Bilhete data={data} completo />
      <section className="cartao opcoes">
        <p>Ônibus municipal: <b>{reais(TARIFA.onibus)}</b>, até {TARIFA.embarques} ônibus em {TARIFA.horas} horas.</p>
        <p>Ônibus com Metrô ou trem: <b>{reais(TARIFA.integracao)}</b>.</p>
        <p>Domingo, Natal, Ano Novo e 25 de janeiro: <b>grátis</b> nos ônibus municipais.</p>
        <button className="botao" onClick={() => embarcar()}>Passei o bilhete agora</button>
        <small>Valores conferidos em {TARIFA.conferida}. Podem mudar em janeiro de 2027.</small>
      </section>
      <Instalar />
      <footer className="fonte">
        <p>Versão {__VERSAO__}. <a href="https://github.com/jaum8800/ta-vindo/releases">O que mudou</a></p>
        <p>Dados da SPTrans, tabela de {b.versao}. Aplicativo independente, sem ligação com a SPTrans. Sua localização e seus pontos ficam só neste aparelho.</p>
      </footer>
    </div>
  );
}
