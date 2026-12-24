import L from 'leaflet';
import { ruas } from './dados.js';
import { lerDesenho } from './tempo.js';

// Mapa desenhado no próprio aparelho, só com as ruas por onde passa ônibus.
const LADO = 256, CELULA = 1 / 4096; // tamanho da célula no mapa do mundo de 0 a 1
const mundo = (lat, lon) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return [lon / 360 + 0.5, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
};

let pronto;
function preparar() {
  pronto ??= ruas().then(dados => {
    const celulas = new Map();
    const por = (cx, cy, tipo, item) => {
      const k = `${cx} ${cy}`;
      if (!celulas.has(k)) celulas.set(k, { fracas: [], fortes: [], nomes: [] });
      celulas.get(k)[tipo].push(item);
    };
    for (const tipo of ['fracas', 'fortes']) {
      for (const texto of dados[tipo]) {
        const rua = lerDesenho(texto).map(([a, o]) => mundo(a, o));
        const xs = rua.map(p => p[0]), ys = rua.map(p => p[1]);
        for (let x = Math.floor(Math.min(...xs) / CELULA); x <= Math.max(...xs) / CELULA; x++) {
          for (let y = Math.floor(Math.min(...ys) / CELULA); y <= Math.max(...ys) / CELULA; y++) por(x, y, tipo, rua);
        }
      }
    }
    for (const [nome, lat, lon, peso] of dados.nomes) {
      const p = mundo(lat / 1e5, lon / 1e5);
      por(Math.floor(p[0] / CELULA), Math.floor(p[1] / CELULA), 'nomes', { nome, p, peso });
    }
    return celulas;
  });
  pronto.catch(() => { pronto = null; });
  return pronto;
}

function juntar(celulas, x0, y0, x1, y1, tipo) {
  const saida = new Set();
  for (let x = Math.floor(x0 / CELULA); x <= x1 / CELULA; x++) {
    for (let y = Math.floor(y0 / CELULA); y <= y1 / CELULA; y++) celulas.get(`${x} ${y}`)?.[tipo].forEach(i => saida.add(i));
  }
  return saida;
}

export const CamadaLeve = L.GridLayer.extend({
  createTile({ x, y, z }, feito) {
    const tela = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1);
    tela.width = tela.height = LADO * dpr;
    preparar().then(celulas => {
      const c = tela.getContext('2d'), cor = getComputedStyle(document.documentElement);
      const tom = n => cor.getPropertyValue(n).trim();
      const n = 2 ** z, folga = 0.05;
      const [x0, y0, x1, y1] = [(x - folga) / n, (y - folga) / n, (x + 1 + folga) / n, (y + 1 + folga) / n];
      const px = p => [(p[0] * n - x) * LADO, (p[1] * n - y) * LADO];
      c.scale(dpr, dpr);
      c.lineCap = c.lineJoin = 'round';
      const riscar = (tipo, largura, tinta) => {
        c.beginPath();
        for (const rua of juntar(celulas, x0, y0, x1, y1, tipo)) rua.forEach((p, i) => (i ? c.lineTo(...px(p)) : c.moveTo(...px(p))));
        c.lineWidth = largura;
        c.strokeStyle = tinta;
        c.stroke();
      };
      const g = Math.max(0.5, 2 ** (z - 15.5) * 6);
      if (z >= 12) riscar('fracas', Math.min(16, g), tom('--rua'));
      riscar('fortes', Math.min(26, Math.max(1.4, g * 1.6)), tom('--avenida'));
      if (z >= 14) {
        const margem = 130 / LADO / n;
        c.font = `600 ${z >= 17 ? 13 : 11.5}px Archivo, sans-serif`;
        c.textAlign = 'center';
        c.lineWidth = 4;
        c.strokeStyle = tom('--chao');
        c.fillStyle = tom('--letra');
        for (const { nome, p, peso } of juntar(celulas, x / n - margem, y / n - margem, (x + 1) / n + margem, (y + 1) / n + margem, 'nomes')) {
          if (z < 16 && peso < 16 - z) continue;
          const [a, b] = px(p);
          c.strokeText(nome, a, b - 14);
          c.fillText(nome, a, b - 14);
        }
      }
      feito(null, tela);
    }, erro => feito(erro, tela));
    return tela;
  }
});
