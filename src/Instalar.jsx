import { useState, useSyncExternalStore } from 'react';

let pedido = null;
const ouvintes = new Set();
const avisar = () => ouvintes.forEach(f => f());
addEventListener('beforeinstallprompt', e => { e.preventDefault(); pedido = e; avisar(); });
addEventListener('appinstalled', () => { pedido = null; avisar(); });

const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export default function Instalar() {
  const p = useSyncExternalStore(f => (ouvintes.add(f), () => ouvintes.delete(f)), () => pedido);
  const [passos, mostrar] = useState(false);
  if (instalado || (!p && !iphone)) return null;
  return (
    <section className="instalar">
      <h2>Deixe no celular</h2>
      <p>Ele fica com ícone próprio e abre em tela cheia, sem loja de aplicativos.</p>
      {passos ? <ol><li>Toque em Compartilhar, no Safari.</li><li>Escolha Adicionar à Tela de Início.</li><li>Toque em Adicionar.</li></ol>
        : <button className="botao cheio" onClick={() => (p ? p.prompt() : mostrar(true))}>{p ? 'Instalar' : 'Ver como instalar'}</button>}
    </section>
  );
}
