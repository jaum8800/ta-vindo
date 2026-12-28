import { useState } from 'react';
import { motion } from 'motion/react';
import { ajustes, lugares, MAPAS, TEMAS, tipoDeMapa } from './ajustes.js';
import { CORES } from './cores.js';
import { useBase } from './dados.js';
import { useAgora } from './aovivo.js';
import { useLugar } from './lugar.js';
import { Bilhete } from './Ajudas.jsx';
import { embarcar } from './jornada.js';
import { liberarSom, pedirAviso, podeAvisar, tocar } from './fundo.js';
import { reais, TARIFA } from './tarifa.js';
import { usePresenca } from './presenca.js';
import Instalar from './Instalar.jsx';
import { IconeBilhete, IconeCarta, IconeCasa, IconeInfo, IconeLua, IconeMapa, IconeMira, IconePessoas, IconeRaio, IconeSeta, IconeSino, IconeSol, IconeTrabalho } from './Icones.jsx';

export const Pagina = ({ titulo, children }) => (
  <motion.div className="pagina" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 40 }}>
    <div className="tela"><header className="topo"><h1>{titulo}</h1></header>{children}</div>
  </motion.div>
);
const Grupo = ({ nome, children, pe }) => <section className="grupo-ajustes"><h2>{nome}</h2><div>{children}</div>{pe && <p>{pe}</p>}</section>;
const Selo = ({ I }) => <span className="roda"><I /></span>;
const Chave = ({ I, nome, detalhe, valor, mudar }) => (
  <label className="linha-ajuste"><Selo I={I} /><span>{nome}{detalhe && <small>{detalhe}</small>}</span><input type="checkbox" role="switch" checked={valor} onChange={e => mudar(e.target.checked)} /></label>
);
const Atalho = ({ I, nome, detalhe, href, ...p }) => (
  href ? <a className="linha-ajuste" href={href}><Selo I={I} /><span>{nome}{detalhe && <small>{detalhe}</small>}</span><IconeSeta /></a>
    : <button className="linha-ajuste" {...p}><Selo I={I} /><span>{nome}{detalhe && <small>{detalhe}</small>}</span><IconeSeta /></button>
);
const Escolha = ({ nome, opcoes, valor, mudar }) => <div className="segmentos" role="group" aria-label={nome}>{Object.entries(opcoes).map(([k, n]) => <button key={k} aria-pressed={valor === k} onClick={() => mudar(k)}>{n}</button>)}</div>;

export default function Ajustes() {
  const a = ajustes.usar(), l = lugares.usar(), b = useBase(), data = useAgora(), m = ajustes.mudar;
  const { falta, lugar } = useLugar();
  const gente = usePresenca();
  const [aviso, ver] = useState(podeAvisar() ? Notification.permission : 'sem');
  return (
    <Pagina titulo="Ajustes">
      <Grupo nome="Aparência">
        <div className="cores" role="group" aria-label="Cor do aplicativo">{Object.entries(CORES).map(([k, c]) => <button key={k} aria-pressed={a.cor === k} onClick={() => m({ cor: k })}><i style={{ background: c.pastel }} />{c.nome}</button>)}</div>
        <Escolha nome="Tema" opcoes={TEMAS} valor={a.tema} mudar={tema => m({ tema, sol: false })} />
        <Chave I={IconeSol} nome="Sol forte" detalhe="Números maiores e mais contraste" valor={a.sol} mudar={sol => m({ sol })} />
      </Grupo>
      <Grupo nome="Mapa">
        <Escolha nome="Tipo de mapa" opcoes={MAPAS} valor={tipoDeMapa(a)} mudar={mapa => m({ mapa })} />
        <Chave I={IconeMapa} nome="Trem e metrô no mapa" detalhe="Linhas e estações, com as cores oficiais" valor={a.trilhos} mudar={trilhos => m({ trilhos })} />
        <Chave I={IconeRaio} nome="Só texto" detalhe="Sem mapa, para internet fraca" valor={a.texto} mudar={texto => m({ texto })} />
      </Grupo>
      <Grupo nome="Meus lugares">
        <Atalho I={IconeCasa} nome="Casa" detalhe={l.casa?.nome ?? 'Definir endereço'} href="#/salvar/casa" />
        <Atalho I={IconeTrabalho} nome="Trabalho ou faculdade" detalhe={l.trabalho?.nome ?? 'Definir endereço'} href="#/salvar/trabalho" />
      </Grupo>
      <Grupo nome="Viagem" pe="Com a tela apagada, o aplicativo calcula a descida pelo tempo, porque o navegador costuma parar o GPS. Se o ônibus atrasar, o aviso pode vir antes da hora.">
        <Atalho I={IconeSino} nome="Avisos" detalhe={{ granted: 'Ligados', denied: 'Bloqueados. Libere nas permissões do site', default: 'Tocar para ligar', sem: 'No iPhone, instale o aplicativo primeiro' }[aviso]} onClick={async () => { await pedirAviso(); if (podeAvisar()) ver(Notification.permission); }} />
        <Chave I={IconeLua} nome="Avisar com a tela apagada" detalhe="Pausa a música que estiver tocando" valor={a.fundo} mudar={fundo => m({ fundo })} />
        <Chave I={IconeMapa} nome="Rota cautelosa à noite" detalhe="Depois das 20h, anda menos e evita troca. Não garante segurança" valor={a.cautelosa} mudar={cautelosa => m({ cautelosa })} />
        <Atalho I={IconeSino} nome="Testar o alarme" onClick={() => { liberarSom(); tocar(); }} />
        <Atalho I={IconeMira} nome="Localização" detalhe={falta === 'pedir' ? 'Ainda não permitida' : falta === 'permissao' ? 'Bloqueada no navegador' : falta === 'aparelho' ? 'Sem permissão no celular' : falta ? 'O celular não respondeu' : lugar ? 'Ligada' : 'Procurando'} href="#/" />
      </Grupo>
      <Grupo nome="Bilhete Único" pe={`Ônibus: ${reais(TARIFA.onibus)}, até 4 em 3 horas. Com Metrô ou trem: ${reais(TARIFA.integracao)}. Domingo, Natal, Ano Novo e 25 de janeiro são grátis. Conferido em ${TARIFA.conferida}, pode mudar em janeiro de 2027.`}>
        <Bilhete data={data} completo />
        <Atalho I={IconeBilhete} nome="Passei o bilhete agora" detalhe="Começa a contar as 3 horas" onClick={() => embarcar()} />
      </Grupo>
      <Grupo nome="Ajuda">
        <Atalho I={IconeCarta} nome="Enviar sugestão ou problema" detalhe="Vai para quem cuida do aplicativo" href="#/feedback" />
        {gente && <div className="linha-ajuste"><Selo I={IconePessoas} /><span>{gente.agora === 1 ? '1 pessoa usando agora' : `${gente.agora} pessoas usando agora`}<small>{gente.hoje === 1 ? '1 aparelho hoje' : `${gente.hoje} aparelhos hoje`}</small></span></div>}
        <Atalho I={IconeInfo} nome="Privacidade" detalhe="O que sai do seu aparelho" href="#/privacidade" />
        <Atalho I={IconeInfo} nome="O que mudou" detalhe={`Versão ${__VERSAO__}`} onClick={() => open('https://github.com/jaum8800/ta-vindo/releases', '_blank', 'noopener')} />
        <Atalho I={IconeLua} nome="Tela discreta" detalhe="Preta, com uma linha de texto" href="#/discreto" />
      </Grupo>
      <Instalar />
      <p className="credito">Linhas da SPTrans, tabela de {b.versao}. Mapa e endereços do OpenStreetMap, servidos por OpenFreeMap, Photon, Nominatim e Valhalla. Fotos aéreas de 2020 da Prefeitura de São Paulo (GeoSampa) e, em volta, EOxCloudless, da EOX (Copernicus Sentinel 2016 e 2017). Aplicativo independente, sem ligação com a SPTrans.</p>
    </Pagina>
  );
}

const TIPOS = { ideia: 'Ideia', problema: 'Problema', dado: 'Dado errado' };
export function Feedback() {
  const [tipo, mudar] = useState('ideia');
  const [texto, escrever] = useState('');
  const [tecnico, incluir] = useState(true);
  const corpo = `${texto.trim()}${tecnico ? `\n\nVersão ${__VERSAO__}, tela ${innerWidth}x${innerHeight}, ${navigator.userAgent}` : ''}`;
  const assunto = `Tá Vindo: ${TIPOS[tipo]}`;
  const vazio = texto.trim().length < 5;
  return (
    <Pagina titulo="Sua opinião">
      <Escolha nome="Tipo" opcoes={TIPOS} valor={tipo} mudar={mudar} />
      <textarea className="escrever" value={texto} onChange={e => escrever(e.target.value)} rows={7} maxLength={1500} placeholder={tipo === 'dado' ? 'Qual linha ou ponto está errado?' : tipo === 'problema' ? 'O que aconteceu?' : 'O que deixaria o aplicativo melhor?'} aria-label="Mensagem" />
      <label className="chave"><input type="checkbox" checked={tecnico} onChange={e => incluir(e.target.checked)} /><span>Incluir versão e modelo do navegador</span></label>
      <a className="botao cheio iniciar" aria-disabled={vazio} href={vazio ? undefined : `mailto:jvfsousa2006@gmail.com?${new URLSearchParams({ subject: assunto, body: corpo }).toString().replaceAll('+', '%20')}`}>Enviar por e-mail</a>
      <a className="botao iniciar" aria-disabled={vazio} target="_blank" rel="noreferrer" href={vazio ? undefined : `https://github.com/jaum8800/ta-vindo/issues/new?${new URLSearchParams({ title: assunto, body: corpo })}`}>Enviar pelo GitHub</a>
      <p className="dica">O e-mail abre pronto no seu aplicativo de e-mail. No GitHub a mensagem fica pública.</p>
    </Pagina>
  );
}

export function Privacidade() {
  return (
    <Pagina titulo="Privacidade">
      <div className="texto-corrido">
        <p>O Tá Vindo é um projeto independente, feito por João Vitor Francisco de Sousa. Não é um aplicativo oficial e não tem ligação com a SPTrans nem com a Prefeitura.</p>
        <h2>Fica só no seu aparelho</h2>
        <p>Pontos salvos, casa, trabalho, pesquisas recentes, viagens e ajustes. Não existe cadastro. Para apagar tudo, limpe os dados do site no navegador.</p>
        <h2>Sai do aparelho</h2>
        <ul>
          <li><b>Pesquisa:</b> o texto digitado e sua região aproximada vão para o Photon. Um CEP vai para o ViaCEP. Ao tocar no mapa, o lugar tocado vai para o Photon. Se você tocar em “Procurar em mais lugares”, o texto vai para o Nominatim.</li>
          <li><b>Voz:</b> se você tocar no microfone, o áudio é transformado em texto pelo serviço do seu navegador, como o do Google ou da Apple. O aplicativo recebe só o texto.</li>
          <li><b>Caminho:</b> o início e o fim da rota a pé, de carro ou de moto vão para o Valhalla. Se você sai de onde está, isso inclui sua localização. O lugar de saída que você escreve não fica guardado para a próxima vez.</li>
          <li><b>Mapa:</b> as imagens da área que você olha vêm do OpenFreeMap e da Amazon. No tipo Satélite, vêm também da Prefeitura de São Paulo (GeoSampa) e da EOX.</li>
          <li><b>Ônibus ao vivo:</b> o código do ponto ou da linha vai para o servidor do aplicativo, na Cloudflare.</li>
          <li><b>Situação do trem e do metrô:</b> o servidor do aplicativo lê a página da CPTM. Nada sobre você é enviado.</li>
          <li><b>Contagem de uso:</b> o servidor recebe um número sorteado, que muda todo dia, só para contar quantos aparelhos estão usando. Ele não leva nome nem localização e é apagado depois de um ou dois dias.</li>
        </ul>
        <p>Como em qualquer site, esses serviços também veem o endereço de internet (IP) de quem acessa.</p>
        <h2>Horários</h2>
        <p>Os horários e as posições são estimativas e podem falhar. Não use o alarme como única garantia de descer no ponto certo.</p>
        <h2>Contato</h2>
        <p>Dúvidas e pedidos: <a className="texto" href="mailto:jvfsousa2006@gmail.com">jvfsousa2006@gmail.com</a></p>
        <p className="credito">Atualizado em 27/12/2026.</p>
      </div>
    </Pagina>
  );
}
