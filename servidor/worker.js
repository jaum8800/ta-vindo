// Servidor pequeno que guarda a chave da SPTrans e entrega só o que o aplicativo usa.
// Roda no Cloudflare Workers. A chave fica no segredo SPTRANS_TOKEN, nunca no código.

const PADRAO = 'https://api.olhovivo.sptrans.com.br/v2.1';
const SITES = 'https://jaum8800.github.io'; // quem pode usar este servidor
const VALE = 12_000;        // a SPTrans atualiza aos poucos: 12 segundos de memória bastam
const VALE_LINHA = 86_400_000;

let sessao = null;
const memoria = new Map();

async function lembrar(chave, tempo, buscar) {
  const velho = memoria.get(chave);
  if (velho && velho.ate > Date.now()) return velho.valor;
  const valor = buscar();
  if (memoria.size > 2000) memoria.clear();
  memoria.set(chave, { ate: Date.now() + tempo, valor });
  valor.catch(() => memoria.delete(chave));
  return valor;
}

async function entrar(env) {
  const chave = env.SPTRANS_TOKEN.replace(/\s+/g, ''); // copiar do site às vezes traz espaço junto
  const r = await fetch(`${env.SPTRANS_URL || PADRAO}/Login/Autenticar?token=${encodeURIComponent(chave)}`, { method: 'POST', body: '' });
  if (!r.ok) throw new Error(`A SPTrans respondeu ${r.status} na entrada`);
  if ((await r.text()).trim() !== 'true') {
    throw new Error(`A SPTrans recusou a chave${/^[0-9a-f]{64}$/i.test(chave) ? '' : '. Ela parece incompleta: copie de novo'}`);
  }
  return (r.headers.get('set-cookie') || '').split(';')[0];
}

async function sptrans(env, caminho) {
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    sessao ??= entrar(env);
    let cookie;
    try { cookie = await sessao; } catch (erro) { sessao = null; throw erro; }
    const r = await fetch((env.SPTRANS_URL || PADRAO) + caminho, { headers: { cookie }, signal: AbortSignal.timeout(9000) });
    if (r.ok) return r.json();
    if (r.status !== 401) throw new Error(`A SPTrans respondeu ${r.status}`);
    sessao = null; // a sessão venceu: entra de novo uma vez
  }
  throw new Error('A SPTrans não aceitou a sessão');
}

const carro = v => ({ id: String(v.p), acessivel: !!v.a, visto: v.ta, lat: v.py, lon: v.px, ...(v.t && { chega: v.t }) });

async function ponto(env, codigo) {
  const { hr, p } = await sptrans(env, `/Previsao/Parada?codigoParada=${codigo}`);
  return {
    hora: hr,
    linhas: (p?.l || []).map(l => ({
      letreiro: l.c, sentido: l.sl - 1, destino: l.lt0, onibus: l.vs.map(carro)
    }))
  };
}

async function linha(env, letreiro, sentido) {
  const [numero, tipo] = letreiro.split('-');
  const achadas = await lembrar(`codigo ${letreiro}`, VALE_LINHA, async () =>
    (await sptrans(env, `/Linha/Buscar?termosBusca=${numero}`)).filter(l => l.lt === numero && String(l.tl) === tipo));
  const certa = achadas.find(l => l.sl === sentido + 1);
  if (!certa) return { hora: null, onibus: [] };
  const { hr, vs } = await sptrans(env, `/Posicao/Linha?codigoLinha=${certa.cl}`);
  return { hora: hr, onibus: (vs || []).map(carro) };
}

// Situação das linhas de trem e metrô. A página da CPTM reúne todas as operadoras e traz os dados em JSON.
const CPTM = 'https://www.cptm.sp.gov.br/cptm';
const VALE_TRILHOS = 120_000;
const VELHO = 45 * 60_000;  // depois disso a informação já não descreve o agora
const NOMES = { 1: 'Azul', 2: 'Verde', 3: 'Vermelha', 4: 'Amarela', 5: 'Lilás', 6: 'Laranja', 7: 'Rubi', 8: 'Diamante', 9: 'Esmeralda', 10: 'Turquesa', 11: 'Coral', 12: 'Safira', 13: 'Jade', 15: 'Prata', 17: 'Ouro' };

function nivelDe(status) {
  const t = status.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/normal/.test(t)) return 'normal';
  if (/encerrad|fechad/.test(t)) return 'encerrada';
  if (/parcial|paralis|interromp|suspens|parad/.test(t)) return 'grave';
  return 'atencao'; // velocidade reduzida, maiores intervalos e qualquer aviso novo
}
const limpo = t => String(t ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/** Tira as linhas do HTML. Primeiro pelo bloco de dados; se ele mudar de lugar, procura os objetos soltos. */
function lerTrilhos(html, agora = Date.now()) {
  let achadas = [], quando = {}, geral = null;
  const bloco = html.match(/<script[^>]*id=["']dados-linhas["'][^>]*>([\s\S]*?)<\/script>/i);
  try {
    const d = JSON.parse(bloco[1]);
    geral = d.lastQuery ?? null;
    quando = d.lastQueries ?? {};
    for (const [grupo, lista] of Object.entries(d)) if (Array.isArray(lista)) achadas.push(...lista.map(l => ({ ...l, grupo })));
  } catch {
    achadas = [...html.matchAll(/\{[^{}]*"id"\s*:\s*\d+[^{}]*"status"\s*:[^{}]*\}/g)].flatMap(m => { try { return [JSON.parse(m[0])]; } catch { return []; } });
    geral = html.match(/"lastQuery"\s*:\s*"([^"]+)"/)?.[1] ?? null;
  }
  const linhas = new Map();
  for (const l of achadas) {
    const numero = Number(l.id), status = limpo(l.status);
    if (!NOMES[numero] || !status) continue;
    const atualizado = quando[l.grupo] ?? geral, hora = Date.parse(atualizado);
    linhas.set(numero, {
      numero, nome: NOMES[numero], operadora: limpo(l.company).replace(/^Metro$/, 'Metrô'), status, nivel: nivelDe(status),
      descricao: limpo(l.description), atualizado, defasado: !(agora - hora < VELHO)
    });
  }
  if (!linhas.size) throw new Error('A página da CPTM mudou de formato');
  const lista = [...linhas.values()].sort((a, b) => a.numero - b.numero);
  return { disponivel: true, atualizado: geral, consultado: new Date(agora).toISOString(), defasado: lista.every(l => l.defasado), linhas: lista };
}

async function trilhos(env) {
  try {
    const r = await fetch(env.CPTM_URL || CPTM, { headers: { accept: 'text/html' }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error(`A CPTM respondeu ${r.status}`);
    return lerTrilhos(await r.text());
  } catch (erro) {
    const nada = { disponivel: false, atualizado: null, consultado: new Date().toISOString(), defasado: true, linhas: [], mensagem: 'Situação das linhas indisponível no momento', motivo: erro.name === 'TimeoutError' ? 'A CPTM demorou para responder' : erro.message.slice(0, 80) };
    // Erro fica guardado só por 20 segundos, para tentar de novo logo sem insistir com o site
    memoria.set('trilhos', { ate: Date.now() + 20_000, valor: Promise.resolve(nada) });
    return nada;
  }
}

// Quantos aparelhos estão com o aplicativo aberto. Guarda só um número sorteado e a hora.
const AGORA = 200_000;      // o aplicativo avisa a cada 90 segundos: vale por pouco mais de dois avisos
const meiaNoiteSP = agora => { const h = 3 * 3_600_000; return Math.floor((agora - h) / VALE_LINHA) * VALE_LINHA + h; };
let tabela = null;
async function presenca(banco, id) {
  const agora = Date.now();
  const limpar = () => banco.prepare('DELETE FROM presenca WHERE visto < ?1').bind(meiaNoiteSP(agora) - VALE_LINHA).run();
  tabela ??= banco.prepare('CREATE TABLE IF NOT EXISTS presenca (id TEXT PRIMARY KEY, visto INTEGER NOT NULL) WITHOUT ROWID').run().then(limpar);
  try { await tabela; } catch (erro) { tabela = null; throw erro; }
  if (id) await banco.prepare('INSERT INTO presenca (id, visto) VALUES (?1, ?2) ON CONFLICT (id) DO UPDATE SET visto = ?2').bind(id, agora).run();
  return lembrar('presenca', 15_000, async () => {
    if (Math.random() < 0.02) await limpar();
    const r = await banco.prepare('SELECT COUNT(*) AS hoje, COALESCE(SUM(visto > ?1), 0) AS agora FROM presenca WHERE visto >= ?2').bind(agora - AGORA, meiaNoiteSP(agora)).first();
    return { agora: r.agora, hoje: r.hoje };
  });
}

export default {
  async fetch(pedido, env) {
    const origem = pedido.headers.get('origin');
    const aceitas = (env.ORIGENS || SITES).split(',').map(o => o.trim()).filter(Boolean);
    const cabecalhos = { 'content-type': 'application/json; charset=utf-8', vary: 'Origin' };
    if (origem && (aceitas.includes(origem) || aceitas.includes('*'))) cabecalhos['access-control-allow-origin'] = origem;
    const responder = (corpo, status = 200, extra) =>
      new Response(JSON.stringify(corpo), { status, headers: { ...cabecalhos, ...extra } });

    const { pathname } = new URL(pedido.url);
    if (pathname === '/presenca') {
      if (!env.DB) return responder({ erro: 'Contagem desligada' }, 503);
      const id = pedido.method === 'POST' ? (await pedido.text()).slice(0, 40) : null;
      if (id !== null && (!cabecalhos['access-control-allow-origin'] || !/^[0-9a-f-]{36}$/.test(id))) return responder({ erro: 'Pedido recusado' }, 400);
      try { return responder(await presenca(env.DB, id), 200, { 'cache-control': 'no-store' }); } catch { return responder({ erro: 'A contagem falhou' }, 502); }
    }
    if (pedido.method !== 'GET') return responder({ erro: 'Só leitura' }, 405);
    if (pathname === '/') return responder({ ok: true, chave: !!env.SPTRANS_TOKEN, contagem: !!env.DB });
    if (pathname === '/api/trilhos/status') {
      const dados = await lembrar('trilhos', VALE_TRILHOS, () => trilhos(env));
      return responder(dados, 200, { 'cache-control': dados.disponivel ? 'public, max-age=120' : 'no-store' });
    }
    if (!env.SPTRANS_TOKEN) return responder({ erro: 'Falta configurar a chave da SPTrans' }, 503);

    const p = pathname.match(/^\/ponto\/(\d{1,12})$/);
    const l = pathname.match(/^\/linha\/([0-9A-Z]{4}-\d{1,2})\/([01])$/);
    if (!p && !l) return responder({ erro: 'Endereço não encontrado' }, 404);
    try {
      const dados = await lembrar(pathname, VALE, () => p ? ponto(env, p[1]) : linha(env, l[1], Number(l[2])));
      return responder(dados, 200, { 'cache-control': 'public, max-age=8' });
    } catch (erro) {
      return responder({ erro: erro.message.startsWith('A SPTrans') ? erro.message : 'A SPTrans não respondeu' }, 502);
    }
  }
};
