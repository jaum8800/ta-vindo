import { useEffect, useRef } from 'react';

// O que o mapa mostra agora. As telas escrevem aqui e o mapa desenha.
// `base` é a altura coberta pela camada de baixo; o palpite vale até ela ser medida.
const VAZIA = { ponto: null, linhas: [], paradas: [], onibus: [], destino: null, marcas: [], enquadrar: null, nav: null, base: innerHeight * 0.46 };
export const cena = { ...VAZIA };
const ouvintes = new Set();
export const assinar = f => (ouvintes.add(f), () => ouvintes.delete(f));
export function mostrar(novo) {
  Object.assign(cena, novo);
  ouvintes.forEach(f => f(novo));
}

/** Mostra enquanto a tela estiver aberta; ao sair, limpa só o que ela colocou. */
export function useCena(novo, deps) {
  const donos = useRef({});
  useEffect(() => { Object.assign(donos.current, novo); mostrar(novo); }, deps);
  useEffect(() => () => {
    const limpar = {};
    for (const [k, v] of Object.entries(donos.current)) if (cena[k] === v) limpar[k] = VAZIA[k];
    mostrar(limpar);
  }, []);
}
let vez = 0;
export const enquadrar = (pontos, zoom) => mostrar({ enquadrar: { pontos, zoom, vez: ++vez } });
