// A SPTrans pinta cada linha com a cor da região dela. São as mesmas cores do mapa oficial das áreas.
const REGIOES = {
  '#509e2f': 'Noroeste', '#002f6c': 'Norte', '#ffd100': 'Nordeste', '#da291c': 'Leste',
  '#006341': 'Sudeste', '#0082ba': 'Sul', '#782f40': 'Sudoeste', '#ff671f': 'Oeste'
};
export const regiao = linha => REGIOES[linha?.cor?.toLowerCase()] ?? null;

export const rgb = cor => [1, 3, 5].map(k => parseInt(cor.slice(k, k + 2), 16));
const hex = c => `#${c.map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')}`;
export const misturar = (a, b, f) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, k) => v + (y[k] - v) * f)); };
const brilho = cor => { const [r, g, b] = rgb(cor); return (r * 299 + g * 587 + b * 114) / 255000; };

/** Cor da letra que dá para ler em cima da cor da linha. */
export const letraSobre = cor => (brilho(cor) > 0.58 ? '#14213a' : '#ffffff');

/**
 * Uma cor para cada ônibus da viagem. É a cor da região; se o ônibus seguinte for da
 * mesma região, ele ganha um tom bem diferente, para ninguém achar que é o mesmo.
 */
export function coresDaViagem(linhas) {
  const usadas = [];
  for (const l of linhas) {
    let cor = l?.cor ?? '#2f6fed';
    if (usadas.at(-1) === cor) cor = brilho(cor) > 0.45 ? misturar(cor, '#1a1208', 0.5) : misturar(cor, '#ffffff', 0.5);
    usadas.push(cor);
  }
  return usadas;
}
