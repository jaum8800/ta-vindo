// Imita a API da SPTrans, com ônibus inventados em cima dos trajetos reais. Só para teste.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { agoraEmSP, distancia, lerDesenho, relogio } from '../src/tempo.js';

const ler = c => JSON.parse(readFileSync(new URL(`../public/dados/${c}`, import.meta.url)));
const { linhas, pacotes } = ler('linhas.json'), p = ler('paradas.json');

function no(numero, d, metros) {
  const i = linhas.findIndex(l => l[0] === numero);
  const desenho = lerDesenho(ler(`trajetos/${i % pacotes}.json`)[numero][d][0]);
  for (let k = 1, a = 0; k < desenho.length; k++) {
    const t = distancia(desenho[k - 1], desenho[k]);
    if (a + t >= metros) return desenho[k - 1].map((x, e) => x + (desenho[k][e] - x) * ((metros - a) / t));
    a += t;
  }
  return desenho.at(-1);
}
const visto = min => new Date(Date.now() - min * 60000).toISOString();

export function ligarFalsa(porta) {
  const conta = { login: 0, previsao: 0, posicao: 0, buscar: 0 };
  let sessao = 0;
  const servidor = createServer((q, r) => {
    const u = new URL(q.url, 'http://x'), cam = u.pathname;
    const json = (x, h = {}) => { r.writeHead(200, { 'content-type': 'application/json', ...h }); r.end(JSON.stringify(x)); };
    if (cam === '/Login/Autenticar') {
      conta.login++;
      return u.searchParams.get('token') === 'certa' ? json(true, { 'set-cookie': `apiCredentials=s${++sessao}; path=/; HttpOnly` }) : json(false);
    }
    if (q.headers.cookie !== `apiCredentials=s${sessao}`) { r.writeHead(401); return r.end('{"Message":"Authorization has been denied for this request."}'); }
    const agora = agoraEmSP().minutos, hr = relogio(agora);
    if (cam === '/Previsao/Parada') {
      conta.previsao++;
      const i = p.codigo.indexOf(Number(u.searchParams.get('codigoParada')));
      if (i < 0 || !p.passam[i].length) return json({ hr, p: null });
      const l = [];
      for (let k = 0; k < p.passam[i].length; k += 2) {
        const n = p.passam[i][k] >> 1, d = p.passam[i][k] & 1, m = p.passam[i][k + 1], [numero, , , sentidos] = linhas[n];
        // [minutos, metros antes do ponto, minutos sem GPS]
        const casos = [[[4, 900, 0], [13, 3000, 1]], [[11, 900, 0], [25, 5000, 0]], [[7, 1500, 5]], [[6, 1200, 14]], [[0, 80, 0]]][(k / 2) % 6];
        if (!casos) continue;
        l.push({ c: numero, cl: n * 2 + d + 1, sl: d + 1, lt0: sentidos[d][0], lt1: 'ORIGEM', qv: casos.length,
          vs: casos.map(([min, antes, velho], x) => { const [py, px] = no(numero, d, Math.max(0, m - antes)); return { p: String(11000 + k * 10 + x), t: relogio(agora + min), a: x === 0, ta: visto(velho), py, px }; }) });
      }
      return json({ hr, p: { cp: p.codigo[i], np: p.nome[i], py: 0, px: 0, l } });
    }
    if (cam === '/Linha/Buscar') {
      conta.buscar++;
      return json(linhas.flatMap((l, n) => l[0].startsWith(u.searchParams.get('termosBusca')) ? [0, 1].map(d => ({ cl: n * 2 + d + 1, lc: false, lt: l[0].split('-')[0], tl: Number(l[0].split('-')[1]), sl: d + 1, tp: '', ts: '' })) : []));
    }
    if (cam === '/Posicao/Linha') {
      conta.posicao++;
      const c = Number(u.searchParams.get('codigoLinha')) - 1, l = linhas[c >> 1], s = l[3][c & 1];
      return json({ hr, vs: s ? [0.1, 0.35, 0.36, 0.8].map((f, k) => { const [py, px] = no(l[0], c & 1, s[3] * f); return { p: 12000 + k, a: true, ta: visto(k === 3 ? 4 : 0), py, px }; }) : [] });
    }
    r.writeHead(404); r.end();
  });
  return new Promise(ok => servidor.listen(porta, () => ok({ servidor, conta, derrubar: () => { sessao += 100; } })));
}
